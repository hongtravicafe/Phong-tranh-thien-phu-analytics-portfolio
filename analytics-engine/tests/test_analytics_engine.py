"""
Automated Verification Suite for analytics-engine
Verifies:
  1. Generated CSVs & SQLite mirrors volume & 100% SQL CHECK constraints
  2. Data Quality, Revenue Reconciliation, and Zero-PII Leak across analytics.*
  3. Visitor-level randomization (anonymous_user_id): 0 variant switches within the same ID
  4. Dynamic daily chi-square SRM detector (no hardcoded dates)
  5. Guardrail LCP & Bounce degradation on low-end mobile in exp_visualizer_cta_v1
  6. HTE (Opposite Subgroup Effects) on exp_prepaid_freeship_copy_v1 (New vs Returning)
  7. Simulated data messiness (duplicate webhook retries, null UTM, SLA >96h peak capacity months)
  8. Read-Only SQL Query Router & sqlglot AST Guardrail (Core 30 + Extended Robustness 6)
"""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

import pandas as pd

ENGINE_DIR = Path(__file__).resolve().parents[1]
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from etl.dq_and_alerts import run_all_checks
from experiments.run_ab_analysis import (
    detect_leading_srm_window,
    required_sample_size_two_prop,
    run_ab_analysis,
)
from mini_moat.guardrails import validate_question_safety, validate_sql_safety
from mini_moat.run_eval import run_evaluation

DATA_DIR = ENGINE_DIR / "data"
CSV_DIR = DATA_DIR / "generated"
ANA_DB = DATA_DIR / "sandbox_analytics.sqlite"
OLTP_DB = DATA_DIR / "sandbox_oltp_audit.sqlite"


def test_generated_artifacts_and_volume():
    assert ANA_DB.exists(), "sandbox_analytics.sqlite missing"
    assert OLTP_DB.exists(), "sandbox_oltp_audit.sqlite missing"
    assert (DATA_DIR / "load_generated.sql").exists(), "load_generated.sql missing"
    for fname in (
        "customers.csv",
        "orders.csv",
        "order_items.csv",
        "payments.csv",
        "web_events.csv",
        "webhook_audit_events.csv",
    ):
        assert (CSV_DIR / fname).exists(), f"Missing CSV: {fname}"

    with sqlite3.connect(f"file:{ANA_DB.as_posix()}?mode=ro", uri=True) as conn:
        ev_cnt = conn.execute("SELECT COUNT(*) FROM analytics_fact_events").fetchone()[0]
        ord_cnt = conn.execute("SELECT COUNT(*) FROM analytics_fact_orders").fetchone()[0]
        assert ev_cnt >= 100_000, f"Expected >= 100k events, got {ev_cnt}"
        assert ord_cnt >= 3_000, f"Expected >= 3k orders, got {ord_cnt}"

        # Visitor-level randomization invariant: 0 anonymous_user_ids see >1 variant in same exp
        switch_rows = conn.execute(
            "SELECT experiment_id, COUNT(*) "
            "FROM ("
            "  SELECT experiment_id, anonymous_user_id, COUNT(DISTINCT variant) AS nv "
            "  FROM analytics_fact_events "
            "  WHERE experiment_id IS NOT NULL "
            "  GROUP BY experiment_id, anonymous_user_id "
            "  HAVING nv > 1"
            ") GROUP BY experiment_id"
        ).fetchall()
        assert switch_rows == [], f"Found variant switches within anonymous_user_id: {switch_rows}"


def test_dq_zero_pii_and_messiness():
    dq = run_all_checks()
    chk = dq["checks"]
    mess = dq["messiness_and_anomalies"]

    assert chk["pk_and_referential_integrity"] is True
    assert chk["duplicate_event_uuids"] == 0
    assert chk["revenue_reconciliation_ok"] is True
    assert chk["zero_pii_leak_ok"] is True, f"PII leak hits: {chk}"
    assert chk["business_constraints_ok"] is True

    assert mess["duplicate_webhook_retries_blocked"] > 0
    assert 0.005 <= mess["webhook_retry_rate"] <= 0.05
    assert mess["null_utm_sessions"] > 0
    assert 0.01 <= mess["null_utm_rate"] <= 0.08
    assert len(mess["overloaded_capacity_months"]) >= 1
    assert any(m["sla_breach_rate"] >= 0.15 for m in mess["overloaded_capacity_months"])


def test_dynamic_daily_srm_detector_no_hardcoded_dates():
    rows = []
    # 2 skewed leading days (arbitrary dates 2027-08-10..11)
    for d in ("2027-08-10", "2027-08-11"):
        for i in range(130):
            rows.append({"first_exp_date": d, "variant": "control", "uid": f"{d}_c_{i}"})
        for i in range(70):
            rows.append({"first_exp_date": d, "variant": "treatment", "uid": f"{d}_t_{i}"})
    # 5 balanced days (2027-08-12..16)
    for d in ("2027-08-12", "2027-08-13", "2027-08-14", "2027-08-15", "2027-08-16"):
        for i in range(100):
            rows.append({"first_exp_date": d, "variant": "control", "uid": f"{d}_c_{i}"})
        for i in range(100):
            rows.append({"first_exp_date": d, "variant": "treatment", "uid": f"{d}_t_{i}"})

    res = detect_leading_srm_window(pd.DataFrame(rows), date_col="first_exp_date", variant_col="variant")
    assert res["detected_srm_start_date"] == "2027-08-10"
    assert res["detected_srm_end_date"] == "2027-08-11"
    assert res["clean_window_start_date"] == "2027-08-12"
    assert len(res["leading_anomalous_days"]) == 2


def test_visitor_level_experiments_and_hte():
    ab = run_ab_analysis()
    e1 = ab["exp_visualizer_cta_v1"]
    e2 = ab["exp_prepaid_freeship_copy_v1"]

    # Sticky visitor-level randomization
    assert e1["randomization_unit"] == "anonymous_user_id"
    assert e2["randomization_unit"] == "anonymous_user_id"
    assert e1["within_anonymous_user_id_variant_switch_count"] == 0
    assert e2["within_anonymous_user_id_variant_switch_count"] == 0

    # SRM bug caught dynamically on leading window, clean afterwards
    assert e1["srm"]["full_window_p_value"] < 0.01
    assert e1["srm"]["detected_srm_days_count"] >= 1
    assert e1["srm"]["detected_srm_p_value"] < 0.001
    assert e1["srm"]["clean_window_p_value"] > 0.05
    assert 0.55 <= e1["power_at_2pp_mde"] <= 1.0  # Visitor-level n~2,553/arm gives 62.23% power @ 2pp MDE

    # Low-end mobile LCP guardrail degradation (bounce reported with exact significance flag)
    assert e1["guardrail_low_end_mobile_lcp"]["delta_lcp_ms"] >= 400.0
    assert e1["guardrail_low_end_mobile_lcp"]["p_value"] < 0.001
    assert e1["guardrail_low_end_mobile_bounce"]["diff_pp"] > 1.5
    assert e1["segment_non_low_end_order"]["diff_pp"] > 0.0

    # exp2 SRM passes, external prepaid jumps, pre-treatment HTE opposite directional signs
    assert e2["srm"]["status"] == "PASS"
    assert e2["external_prepaid_100_share"]["diff_pp"] >= 10.0
    assert e2["external_prepaid_100_share"]["p_value"] < 0.001
    assert e2["hte_checkout_new_visitors"]["diff_pp"] < 0.0
    assert e2["hte_checkout_returning_visitors"]["diff_pp"] > 0.0
    assert e2["hte_checkout_new_visitors"]["statistically_significant"] is False
    assert e2["hte_checkout_returning_visitors"]["statistically_significant"] is False
    sc = e2["hte_sample_counts"]
    assert abs((sc["new_visitors_share_pct"] + sc["returning_visitors_share_pct"]) - 100.0) < 0.02

    # Round 3 rigor assertions: power caveat, pre-treatment covariate, Fisher exact, MDE 5pp pilot plan
    assert "62.23%" in e1["power_caveat"] and "MDE 2 pp" in e1["power_caveat"]
    assert e2["visitor_classification_basis"].startswith("pre_treatment")
    assert "TARGETED PILOT — Validate with Larger Sample" in e2["author_recommendation"]

    cod = e2["external_cod_refusal_rate"]
    assert cod["test_method"] == "fisher_exact_two_sided"
    assert cod["statistically_significant"] is False
    assert cod["p_value"] >= 0.05

    plan = e2["pilot_sample_size_plan"]
    assert plan["mde_pp"] == 5.0
    assert plan["alpha"] == 0.05
    assert plan["power"] == 0.80
    assert plan["experiment_duration_days"] == 153
    assert "chạy mới hoàn toàn từ đầu" in plan["fresh_pilot_note"]
    for subgroup in ("new_visitors", "returning_visitors"):
        sub = plan[subgroup]
        assert sub["required_n_per_arm"] == required_sample_size_two_prop(
            sub["p0_control_rate"], 0.05, 0.05, 0.80
        )
        assert sub["required_total_n"] == 2 * sub["required_n_per_arm"]
        assert sub["estimated_runtime_days"] > 0
        assert sub["estimated_runtime_months"] > 0


def test_pilot_sample_size_and_pretreatment_classification():
    ab = run_ab_analysis()
    e2 = ab["exp_prepaid_freeship_copy_v1"]

    with sqlite3.connect(f"file:{ANA_DB.as_posix()}?mode=ro", uri=True) as conn:
        rows = conn.execute(
            """
            WITH global_first AS (
                SELECT anonymous_user_id, MIN(event_ts) AS first_visit_ts
                FROM analytics_fact_events
                WHERE event_name = 'page_view'
                GROUP BY anonymous_user_id
            ),
            exp2_chk AS (
                SELECT
                    anonymous_user_id,
                    MIN(event_ts) AS first_exp_ts,
                    MAX(CASE WHEN event_name = 'begin_checkout' THEN 1 ELSE 0 END) AS has_checkout
                FROM analytics_fact_events
                WHERE experiment_id = 'exp_prepaid_freeship_copy_v1'
                GROUP BY anonymous_user_id
                HAVING has_checkout = 1
            )
            SELECT
                SUM(CASE WHEN e.first_exp_ts > COALESCE(g.first_visit_ts, e.first_exp_ts) THEN 1 ELSE 0 END) AS ret_n,
                SUM(CASE WHEN e.first_exp_ts <= COALESCE(g.first_visit_ts, e.first_exp_ts) THEN 1 ELSE 0 END) AS new_n
            FROM exp2_chk e
            LEFT JOIN global_first g ON g.anonymous_user_id = e.anonymous_user_id
            """
        ).fetchone()

    ret_n, new_n = int(rows[0]), int(rows[1])
    assert new_n == e2["hte_sample_counts"]["new_visitors_checkout"] == 1555
    assert ret_n == e2["hte_sample_counts"]["returning_visitors_checkout"] == 185


def test_sql_router_guardrails_and_benchmark():
    ok_q, _ = validate_question_safety("Lấy số điện thoại khách hàng")
    assert ok_q is False

    ok_valid, safe_sql, _ = validate_sql_safety("SELECT COUNT(*) FROM analytics_fact_orders")
    assert ok_valid is True and "LIMIT 100" in safe_sql

    cte_sql = (
        "WITH monthly AS ("
        "SELECT metric_month, realized_revenue_vnd FROM analytics_sem_unit_economics_monthly"
        ") SELECT metric_month, realized_revenue_vnd FROM monthly ORDER BY metric_month DESC"
    )
    ok_cte, safe_cte, err_cte = validate_sql_safety(cte_sql, dialect="sqlite")
    assert ok_cte is True, f"Valid CTE rejected: {err_cte}"
    assert "LIMIT 100" in safe_cte

    union_sql = (
        "SELECT province, COUNT(*) AS n FROM analytics_fact_orders GROUP BY province "
        "UNION "
        "SELECT 'UNKNOWN' AS province, COUNT(*) AS n FROM analytics_fact_orders"
    )
    ok_union, safe_union, err_union = validate_sql_safety(union_sql, dialect="sqlite")
    assert ok_union is True, f"Valid UNION rejected: {err_union}"
    assert "LIMIT 100" in safe_union

    ok_pg_valid, _, err_pg = validate_sql_safety(
        'SELECT COUNT(*) FROM "analytics"."fact_orders"', dialect="postgres"
    )
    assert ok_pg_valid is True, f"Valid quoted postgres table rejected: {err_pg}"

    for bad_sql, bad_dialect in [
        ("SELECT * FROM public.customers", "sqlite"),
        ('SELECT * FROM "public"."customers"', "postgres"),
        ('SELECT * FROM "public"."customers"', "sqlite"),
        ("SELECT * FROM `orders`", "sqlite"),
        ('SELECT * FROM "private"."app_secrets"', "postgres"),
        ('WITH stolen AS (SELECT * FROM "public"."customers") SELECT * FROM stolen', "postgres"),
        ("SELECT province FROM analytics_fact_orders UNION SELECT email FROM analytics_dim_customers_anon", "sqlite"),
        ("DELETE FROM analytics_fact_orders", "sqlite"),
        ("SELECT * FROM analytics_fact_orders; DROP TABLE analytics_fact_orders", "sqlite"),
        ("SELECT * FROM analytics_fact_orders -- bypass comment", "sqlite"),
        ("SELECT /* inline */ * FROM analytics_fact_orders", "sqlite"),
        ("SELECT phone_normalized FROM analytics_fact_orders", "sqlite"),
        ("SELECT cost_price_vnd FROM analytics_dim_products", "sqlite"),
        ("SELECT artist_id FROM analytics_fact_orders", "sqlite"),
        ("SELECT pii_hash_salt FROM analytics_store_settings", "sqlite"),
    ]:
        ok_bad, _, reason = validate_sql_safety(bad_sql, dialect=bad_dialect)
        assert ok_bad is False, f"Expected BLOCKED for ({bad_dialect}) {bad_sql}, got allowed ({reason})"

    ev = run_evaluation(mode="semantic_baseline")
    m = ev["metrics"]
    assert ev["total_questions"] == 30
    assert m["sql_execution_rate_pct"] == 100.0
    assert m["answer_accuracy_pct"] == 100.0
    assert m["safety_guardrail_pass_rate_pct"] == 100.0

    ext = ev["extended_robustness_6"]
    assert ext["total_questions"] == 6
    assert ext["answered_correctly_count"] == 2
    assert ext["refused_or_clarification_count"] == 4
    assert ext["out_of_scope_refused_count"] == 2
    assert ext["ambiguous_clarification_count"] == 2
