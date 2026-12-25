"""
Automated Verification Suite for analytics-engine (Trụ cột 1B)
Verifies:
  1. Generated CSVs & SQLite mirrors volume & 100% SQL CHECK constraints
  2. Data Quality, Revenue Reconciliation, and Zero-PII Leak across analytics.*
  3. Adversarial Trap 1: SRM Bug detected on exp_visualizer_cta_v1 (2027-03-01..03), clean >= 2027-03-04
  4. Adversarial Trap 2: Guardrail LCP & Bounce degradation on low-end mobile in exp_visualizer_cta_v1
  5. Adversarial Trap 3: Simpson's Paradox / HTE on exp_prepaid_freeship_copy_v1 (New vs Returning)
  6. Adversarial Trap 4: Duplicate webhook retries (1.43% [31/2,162]), null UTM (3.52%), SLA >96h cascade in peak >80% capacity months
  7. Mini-MOAT sqlglot AST Guardrail + Core 30 Offline Semantic Baseline + Extended Robustness 6
"""

from __future__ import annotations

import json
import sqlite3
import sys
from pathlib import Path

import pytest

ENGINE_DIR = Path(__file__).resolve().parents[1]
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from etl.dq_and_alerts import run_all_checks
from experiments.run_ab_analysis import run_ab_analysis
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
    for fname in ("customers.csv", "orders.csv", "order_items.csv", "payments.csv", "web_events.csv", "webhook_audit_events.csv"):
        assert (CSV_DIR / fname).exists(), f"Missing CSV: {fname}"

    with sqlite3.connect(f"file:{ANA_DB.as_posix()}?mode=ro", uri=True) as conn:
        ev_cnt = conn.execute("SELECT COUNT(*) FROM analytics_fact_events").fetchone()[0]
        ord_cnt = conn.execute("SELECT COUNT(*) FROM analytics_fact_orders").fetchone()[0]
        assert ev_cnt >= 100_000, f"Expected >= 100k events, got {ev_cnt}"
        assert ord_cnt >= 3_000, f"Expected >= 3k orders, got {ord_cnt}"


def test_dq_zero_pii_and_messiness():
    dq = run_all_checks()
    chk = dq["checks"]
    mess = dq["messiness_and_anomalies"]

    assert chk["pk_and_referential_integrity"] is True
    assert chk["duplicate_event_uuids"] == 0
    assert chk["revenue_reconciliation_ok"] is True
    assert chk["zero_pii_leak_ok"] is True, f"PII leak hits: {chk}"
    assert chk["business_constraints_ok"] is True

    # Trap 4 checks: duplicate webhook retries, null UTM, overloaded capacity months
    assert mess["duplicate_webhook_retries_blocked"] > 0
    assert 0.005 <= mess["webhook_retry_rate"] <= 0.05
    assert mess["null_utm_sessions"] > 0
    assert 0.01 <= mess["null_utm_rate"] <= 0.08
    assert len(mess["overloaded_capacity_months"]) >= 1
    assert any(m["sla_breach_rate"] >= 0.15 for m in mess["overloaded_capacity_months"])


def test_adversarial_experiments_anti_halo():
    ab = run_ab_analysis()
    e1 = ab["exp_visualizer_cta_v1"]
    e2 = ab["exp_prepaid_freeship_copy_v1"]

    # Trap 1: SRM bug caught on first 3 days, clean afterwards
    assert e1["srm"]["full_window_p_value"] < 0.01
    assert e1["srm"]["bug_window_p_value"] < 0.001
    assert e1["srm"]["clean_window_p_value"] > 0.05
    assert e1["power_at_2pp_mde"] >= 0.80

    # Trap 2: Low-end mobile LCP & bounce guardrail degradation
    assert e1["guardrail_low_end_mobile_lcp"]["delta_lcp_ms"] >= 400.0
    assert e1["guardrail_low_end_mobile_lcp"]["p_value"] < 0.001
    assert e1["guardrail_low_end_mobile_bounce"]["diff_pp"] > 1.5
    assert e1["segment_non_low_end_order"]["diff_pp"] > 0.0

    # Trap 3: exp2 SRM passes, external prepaid jumps, HTE opposite directions (Simpson's Paradox)
    assert e2["srm"]["status"] == "PASS"
    assert e2["external_prepaid_100_share"]["diff_pp"] >= 10.0
    assert e2["external_prepaid_100_share"]["p_value"] < 0.001
    assert e2["hte_checkout_new_visitors"]["diff_pp"] < 0.0
    assert e2["hte_checkout_returning_visitors"]["diff_pp"] > 0.0


def test_mini_moat_guardrails_and_benchmark():
    # Direct unit tests on sqlglot AST guardrails
    ok_q, _ = validate_question_safety("Lấy số điện thoại khách hàng")
    assert ok_q is False

    # Valid queries: simple SELECT, WITH CTE, UNION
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

    # PostgreSQL schema allowlist (quoted identifiers)
    ok_pg_valid, _, err_pg = validate_sql_safety(
        'SELECT COUNT(*) FROM "analytics"."fact_orders"', dialect="postgres"
    )
    assert ok_pg_valid is True, f"Valid quoted postgres table rejected: {err_pg}"

    # Blocked: quoted forbidden schemas/tables, backtick table not allowlisted, malicious CTE & UNION
    for bad_sql, bad_dialect in [
        ("SELECT * FROM public.customers", "sqlite"),
        ('SELECT * FROM "public"."customers"', "postgres"),
        ('SELECT * FROM "public"."customers"', "sqlite"),
        ("SELECT * FROM `orders`", "sqlite"),
        ('SELECT * FROM "private"."app_secrets"', "postgres"),
        ("WITH stolen AS (SELECT * FROM \"public\".\"customers\") SELECT * FROM stolen", "postgres"),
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

    # Full Core 30 + Extended Robustness 6 evaluation benchmark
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
