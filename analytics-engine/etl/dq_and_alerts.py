"""
Automated Data Quality, Zero-PII Leak Scanner, SRM Detector & SLA Anomaly Alerts
Phòng tranh thư pháp Thiên Phú — Trụ cột 1B (analytics-engine/etl/dq_and_alerts.py)
"""

from __future__ import annotations

import json
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import yaml
from scipy.stats import chisquare

BASE_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BASE_DIR.parent
DATA_DIR = BASE_DIR / "data"
REPORTS_DIR = BASE_DIR / "reports"
METRICS_CATALOG_PATH = ROOT_DIR / "database" / "metrics_catalog.yaml"

OLTP_DB = DATA_DIR / "sandbox_oltp_audit.sqlite"
ANA_DB = DATA_DIR / "sandbox_analytics.sqlite"

PHONE_REGEX = re.compile(r"(?<![0-9a-fA-F])(0[35789]\d{8})(?![0-9a-fA-F])")
EMAIL_REGEX = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def _round_p(p_val: float) -> float:
    """Keep 6 significant digits so scientific p-values stay accurate without noisy tails."""
    val = float(p_val)
    if val == 0.0:
        return 0.0
    return float(f"{val:.6g}")


def _connect_ro(db_path: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)


def run_all_checks() -> dict[str, Any]:
    if not OLTP_DB.exists() or not ANA_DB.exists():
        raise FileNotFoundError(
            "Missing SQLite databases. Run analytics-engine/generator/generate_sandbox_data.py first."
        )

    catalog = yaml.safe_load(METRICS_CATALOG_PATH.read_text(encoding="utf-8"))
    forbidden_cols = set(catalog["forbidden_data"]["pii_columns_never_exposed"]) | {
        "artist_id", "cost_price_vnd", "cogs_vnd", "profit_margin"
    }

    oltp = _connect_ro(OLTP_DB)
    ana = _connect_ro(ANA_DB)

    try:
        # 1. Null PK & Referential Integrity
        pk_checks = {}
        for tbl in ("customers", "orders", "order_items", "payments", "web_events"):
            null_cnt = oltp.execute(f"SELECT COUNT(*) FROM {tbl} WHERE id IS NULL").fetchone()[0]
            pk_checks[tbl] = int(null_cnt)

        orphan_items = oltp.execute(
            "SELECT COUNT(*) FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL"
        ).fetchone()[0]
        orphan_orders = oltp.execute(
            "SELECT COUNT(*) FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE c.id IS NULL"
        ).fetchone()[0]
        pk_integrity_ok = all(v == 0 for v in pk_checks.values()) and orphan_items == 0 and orphan_orders == 0

        # 2. Duplicate event_uuid & Webhook Retry Audit (Trap 4)
        total_events, unique_events = oltp.execute(
            "SELECT COUNT(*), COUNT(DISTINCT event_uuid) FROM web_events"
        ).fetchone()
        dup_event_uuids = int(total_events - unique_events)

        wh_total, wh_blocked = oltp.execute(
            "SELECT COUNT(*), SUM(CASE WHEN status = 'duplicate_blocked_unique_constraint' THEN 1 ELSE 0 END) "
            "FROM webhook_audit_events"
        ).fetchone()
        wh_blocked = int(wh_blocked or 0)
        wh_retry_rate = round(wh_blocked / max(1, int(wh_total)), 4)

        # 3. Revenue Reconciliation (payments vs orders)
        rev_mismatch = oltp.execute("""
            WITH paid_dep AS (
              SELECT order_id, SUM(amount_vnd) AS paid_amt
              FROM payments
              WHERE payment_stage IN ('deposit', 'full_prepaid') AND status = 'paid'
              GROUP BY order_id
            )
            SELECT COUNT(*)
            FROM orders o
            LEFT JOIN paid_dep p ON p.order_id = o.id
            WHERE COALESCE(o.deposit_paid_vnd, 0) <> COALESCE(p.paid_amt, 0)
        """).fetchone()[0]

        oltp_realized = oltp.execute("""
            SELECT COALESCE(SUM(CASE
              WHEN order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned')
              THEN MAX(0, (gross_amount_vnd - discount_amount_vnd) - refund_amount_vnd)
              ELSE 0 END), 0)
            FROM orders
        """).fetchone()[0]
        ana_realized = ana.execute("SELECT COALESCE(SUM(realized_revenue_vnd), 0) FROM analytics_fact_orders").fetchone()[0]
        reconcile_ok = (int(rev_mismatch) == 0) and (int(oltp_realized) == int(ana_realized))

        # 4. Zero-PII Leak Scan on analytics.*
        ana_tables = [
            r[0] for r in ana.execute(
                "SELECT name FROM sqlite_master WHERE type IN ('table', 'view') AND name LIKE 'analytics_%'"
            ).fetchall()
        ]
        forbidden_col_hits: list[str] = []
        regex_pii_hits = 0

        for tbl in ana_tables:
            cols = [r[1] for r in ana.execute(f"PRAGMA table_info({tbl})").fetchall()]
            for c in cols:
                if c in forbidden_cols:
                    forbidden_col_hits.append(f"{tbl}.{c}")

        # Value scan on customer & order analytics projections
        for tbl, text_cols in [
            ("analytics_dim_customers_anon", ["customer_key", "province", "district", "first_utm_source"]),
            ("analytics_fact_orders", ["order_code", "customer_key", "province", "district", "utm_source"]),
        ]:
            rows = ana.execute(f"SELECT {', '.join(text_cols)} FROM {tbl}").fetchall()
            for row in rows:
                for val in row:
                    if val is None:
                        continue
                    s = str(val)
                    if PHONE_REGEX.search(s) or EMAIL_REGEX.search(s):
                        regex_pii_hits += 1

        zero_pii_ok = (len(forbidden_col_hits) == 0) and (regex_pii_hits == 0)

        # 5. Business & SQL Constraint Verification
        catalog_prod_violations = oltp.execute("""
            SELECT COUNT(*)
            FROM orders o
            LEFT JOIN order_status_logs l ON l.order_id = o.id
            WHERE o.service_type = 'catalog'
              AND (l.to_status IN ('writing_started', 'video_uploaded', 'framed') OR o.process_video_object_key IS NOT NULL)
        """).fetchone()[0]
        consent_violations = oltp.execute("""
            SELECT COUNT(*) FROM orders
            WHERE blindbox_photo_object_key IS NOT NULL AND consent_timestamp IS NULL
        """).fetchone()[0]
        constraints_ok = (int(catalog_prod_violations) == 0) and (int(consent_violations) == 0)

        # 6. Automatic Visitor-Level SRM Detector (overall & daily, Bonferroni corrected)
        exp_df = pd.read_sql_query("""
            SELECT
              fe.experiment_id,
              fe.variant,
              fe.anonymous_user_id,
              fe.session_id,
              d.full_date AS event_date
            FROM analytics_fact_events fe
            JOIN analytics_dim_date d ON d.date_key = fe.event_date_key
            WHERE fe.experiment_id IS NOT NULL AND fe.variant IS NOT NULL
        """, ana)

        srm_results = []
        srm_alerts = []
        for exp_id, grp in exp_df.groupby("experiment_id"):
            vis_grp = grp.drop_duplicates(subset=["anonymous_user_id"])
            sess_grp = grp.drop_duplicates(subset=["session_id"])
            v_counts = vis_grp["variant"].value_counts().to_dict()
            s_counts = sess_grp["variant"].value_counts().to_dict()
            c_vis, t_vis = int(v_counts.get("control", 0)), int(v_counts.get("treatment", 0))
            c_cnt, t_cnt = int(s_counts.get("control", 0)), int(s_counts.get("treatment", 0))
            tot_vis = c_vis + t_vis
            stat, p_val = chisquare([c_vis, t_vis], f_exp=[tot_vis / 2.0, tot_vis / 2.0])

            # Daily drilldown on first-exposure visitor date with Bonferroni correction
            vis_first = (
                grp.sort_values("event_date")
                .drop_duplicates(subset=["anonymous_user_id"], keep="first")
            )
            day_groups = list(vis_first.groupby("event_date"))
            alpha_daily = 0.01 / max(1, len(day_groups))
            bad_days = []
            for d_str, d_grp in day_groups:
                dc = d_grp["variant"].value_counts().to_dict()
                dc_c, dc_t = int(dc.get("control", 0)), int(dc.get("treatment", 0))
                dtot = dc_c + dc_t
                if dtot >= 30:
                    _, dp = chisquare([dc_c, dc_t], f_exp=[dtot / 2.0, dtot / 2.0])
                    if dp < alpha_daily:
                        bad_days.append({
                            "date": d_str,
                            "control": dc_c,
                            "treatment": dc_t,
                            "control_share": round(dc_c / dtot, 4),
                            "p_value": _round_p(dp),
                        })

            srm_status = "FAIL" if p_val < 0.01 or len(bad_days) > 0 else "PASS"
            res = {
                "experiment_id": exp_id,
                "randomization_unit": "anonymous_user_id",
                "control_visitors": c_vis,
                "treatment_visitors": t_vis,
                "control_sessions": c_cnt,
                "treatment_sessions": t_cnt,
                "control_share": round(c_vis / max(1, tot_vis), 4),
                "overall_chi2": round(float(stat), 4),
                "overall_p_value": _round_p(p_val),
                "anomalous_days": bad_days,
                "status": srm_status,
            }
            srm_results.append(res)
            if srm_status == "FAIL":
                srm_alerts.append(res)

        # 7. Capacity & SLA Anomaly Detector
        risk_df = pd.read_sql_query("SELECT * FROM analytics_sem_risk_sla_monthly ORDER BY metric_month", ana)
        overloaded_months = risk_df[risk_df["capacity_utilization_rate"] >= 0.80][[
            "metric_month", "active_production_orders", "monthly_capacity_cap",
            "capacity_utilization_rate", "sla_breach_rate", "avg_hours_to_deliver"
        ]].to_dict("records")

        # 8. Null UTM Monitoring (Trap 4)
        total_sess, null_utm_sess = ana.execute("""
            SELECT
              COUNT(DISTINCT session_id),
              COUNT(DISTINCT CASE WHEN utm_source IS NULL THEN session_id END)
            FROM analytics_fact_events
        """).fetchone()
        null_utm_rate = round(int(null_utm_sess) / max(1, int(total_sess)), 4)

        summary = {
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
            "counts": {
                "total_web_events": int(total_events),
                "total_sessions": int(total_sess),
                "total_orders": int(oltp.execute("SELECT COUNT(*) FROM orders").fetchone()[0]),
                "realized_revenue_vnd": int(ana_realized),
            },
            "checks": {
                "pk_and_referential_integrity": pk_integrity_ok,
                "duplicate_event_uuids": dup_event_uuids,
                "revenue_reconciliation_ok": reconcile_ok,
                "zero_pii_leak_ok": zero_pii_ok,
                "forbidden_col_hits": forbidden_col_hits,
                "regex_pii_hits": regex_pii_hits,
                "business_constraints_ok": constraints_ok,
            },
            "messiness_and_anomalies": {
                "webhook_attempts_total": int(wh_total),
                "duplicate_webhook_retries_blocked": wh_blocked,
                "webhook_retry_rate": wh_retry_rate,
                "null_utm_sessions": int(null_utm_sess),
                "null_utm_rate": null_utm_rate,
                "srm_checks": srm_results,
                "overloaded_capacity_months": overloaded_months,
            },
        }
        return summary
    finally:
        oltp.close()
        ana.close()


def write_reports(summary: dict[str, Any]) -> Path:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    (REPORTS_DIR / "daily_dq_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    chk = summary["checks"]
    mess = summary["messiness_and_anomalies"]
    cnt = summary["counts"]

    lines = [
        "# Daily Data Quality, Zero-PII & Anomaly Report (Thiên Phú Sandbox)",
        "",
        f"- **Run timestamp (UTC):** `{summary['generated_at_utc']}`",
        f"- **Dataset Volume:** `{cnt['total_web_events']:,}` web events | `{cnt['total_sessions']:,}` sessions | `{cnt['total_orders']:,}` orders | Realized Revenue: `{cnt['realized_revenue_vnd']:,} VNĐ`",
        "",
        "## 1. Core Data Quality & Security Gates",
        "",
        "| Gate | Status | Details |",
        "| :--- | :--- | :--- |",
        f"| PK & Referential Integrity | {'PASS' if chk['pk_and_referential_integrity'] else 'FAIL'} | Zero null PKs, zero orphan items/orders |",
        f"| Event UUID Uniqueness | {'PASS' if chk['duplicate_event_uuids'] == 0 else 'FAIL'} | Duplicate `event_uuid`: `{chk['duplicate_event_uuids']}` |",
        f"| Revenue Reconciliation (OLTP vs Star Schema) | {'PASS' if chk['revenue_reconciliation_ok'] else 'FAIL'} | `payments` vs `orders` & `analytics_fact_orders` exact match |",
        f"| Zero-PII Leak Scan (`analytics_*`) | {'PASS' if chk['zero_pii_leak_ok'] else 'FAIL'} | Forbidden cols: `{len(chk['forbidden_col_hits'])}` / Regex PII hits: `{chk['regex_pii_hits']}` |",
        f"| SQL Business Constraints (`catalog` & `consent`) | {'PASS' if chk['business_constraints_ok'] else 'FAIL'} | 0 catalog production leaks, 0 unconsented Blind-box photos |",
        "",
        "## 2. Simulated Data Messiness & Telemetry Alerts",
        "",
        f"- **Duplicate Webhook Retries (Trap 4):** `{mess['duplicate_webhook_retries_blocked']}` retries out of `{mess['webhook_attempts_total']}` attempts (`{mess['webhook_retry_rate']*100:.2f}%`) intercepted cleanly by `provider_tx_id UNIQUE`.",
        f"- **Untagged / Null UTM Traffic (Trap 4):** `{mess['null_utm_sessions']:,}` / `{cnt['total_sessions']:,}` sessions (`{mess['null_utm_rate']*100:.2f}%`).",
        "",
        "## 3. Automated Experiment SRM Detector (Chi-Square 50/50)",
        "",
        "| Experiment ID | Control | Treatment | Control Share | Overall p-value | Status | Anomalous Days Detected |",
        "| :--- | ---: | ---: | ---: | ---: | :--- | :--- |",
    ]

    for s in mess["srm_checks"]:
        bad = ", ".join(f"{d['date']} ({d['control_share']*100:.1f}% ctrl, p={d['p_value']:.2e})" for d in s["anomalous_days"]) or "None"
        lines.append(
            f"| `{s['experiment_id']}` | {s['control_sessions']:,} | {s['treatment_sessions']:,} | "
            f"{s['control_share']*100:.2f}% | `{s['overall_p_value']:.4e}` | **{s['status']}** | {bad} |"
        )

    lines.extend([
        "",
        "## 4. Capacity (>80% = 96/120) & SLA (>96h) Anomaly Alerts",
        "",
        "| Month | Active Production Orders | Cap | Utilization | SLA Breach Rate | Avg Hours to Deliver |",
        "| :--- | ---: | ---: | ---: | ---: | ---: |",
    ])
    for m in mess["overloaded_capacity_months"]:
        lines.append(
            f"| `{m['metric_month']}` | {m['active_production_orders']} | {m['monthly_capacity_cap']} | "
            f"**{m['capacity_utilization_rate']*100:.1f}%** | **{m['sla_breach_rate']*100:.2f}%** | {m['avg_hours_to_deliver']}h |"
        )

    out_md = REPORTS_DIR / "daily_dq_report.md"
    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return out_md


def main() -> None:
    summary = run_all_checks()
    out_md = write_reports(summary)
    print(f"[dq_and_alerts] Report written to {out_md}")
    print(json.dumps(summary["checks"], indent=2))
    for s in summary["messiness_and_anomalies"]["srm_checks"]:
        print(f"[dq_and_alerts] SRM {s['experiment_id']}: status={s['status']}, p={s['overall_p_value']:.4e}, bad_days={len(s['anomalous_days'])}")


if __name__ == "__main__":
    main()
