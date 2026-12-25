"""
Real-World Validation — GA4 Google Merchandise Store (BigQuery Public Events)
Reads the 3 CSV aggregates exported by sql/ga4_bigquery_extract.sql:
  1. ga4_funnel_by_device.csv
  2. ga4_cohort_retention_weekly.csv
  3. ga4_daily_traffic.csv
Computes device funnel conversion gaps (Mobile vs Desktop), weekly 7d/30d retention
benchmarks, and seasonal traffic conversion dynamics for comparison with Sandbox.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[1]
DEFAULT_GA4_DIR = BASE_DIR / "data" / "ga4"
DEFAULT_REPORTS_DIR = BASE_DIR / "reports"

REQUIRED_FILES = [
    "ga4_funnel_by_device.csv",
    "ga4_cohort_retention_weekly.csv",
    "ga4_daily_traffic.csv",
]


def check_ga4_files(ga4_dir: Path) -> list[str]:
    return [f for f in REQUIRED_FILES if not (ga4_dir / f).exists()]


def run_ga4_analysis(
    ga4_dir: Path = DEFAULT_GA4_DIR,
    reports_dir: Path = DEFAULT_REPORTS_DIR,
) -> dict[str, Any]:
    missing = check_ga4_files(ga4_dir)
    if missing:
        return {
            "status": "pending_data",
            "missing_files": missing,
            "sql_file": str(BASE_DIR / "sql" / "ga4_bigquery_extract.sql"),
            "target_dir": str(ga4_dir),
        }

    funnel = pd.read_csv(ga4_dir / "ga4_funnel_by_device.csv")
    cohort = pd.read_csv(ga4_dir / "ga4_cohort_retention_weekly.csv").sort_values("cohort_week")
    daily = pd.read_csv(ga4_dir / "ga4_daily_traffic.csv").sort_values("event_date")

    # 1. Overall Funnel & Device Category Gap (Desktop vs Mobile)
    dev_df = (
        funnel.groupby("device_category")
        .agg(
            total_sessions=("total_sessions", "sum"),
            page_view_sessions=("page_view_sessions", "sum"),
            view_item_sessions=("view_item_sessions", "sum"),
            add_to_cart_sessions=("add_to_cart_sessions", "sum"),
            checkout_sessions=("checkout_sessions", "sum"),
            purchase_sessions=("purchase_sessions", "sum"),
        )
        .reset_index()
        .sort_values("total_sessions", ascending=False)
    )

    device_summary = []
    rate_by_dev = {}
    for _, r in dev_df.iterrows():
        tot = int(r["total_sessions"])
        vi = int(r["view_item_sessions"])
        atc = int(r["add_to_cart_sessions"])
        chk = int(r["checkout_sessions"])
        pur = int(r["purchase_sessions"])
        s2p = round(pur / max(1, tot) * 100.0, 2)
        c2p = round(pur / max(1, chk) * 100.0, 2)
        rate_by_dev[str(r["device_category"])] = s2p
        device_summary.append({
            "device_category": str(r["device_category"]),
            "total_sessions": tot,
            "traffic_share_pct": round(tot / max(1, int(dev_df["total_sessions"].sum())) * 100.0, 2),
            "view_item_rate_pct": round(vi / max(1, tot) * 100.0, 2),
            "add_to_cart_rate_pct": round(atc / max(1, tot) * 100.0, 2),
            "checkout_rate_pct": round(chk / max(1, tot) * 100.0, 2),
            "session_to_purchase_pct": s2p,
            "checkout_to_purchase_pct": c2p,
        })

    # Medium breakdown (top 6)
    med_df = (
        funnel.groupby("traffic_medium")
        .agg(total_sessions=("total_sessions", "sum"), purchase_sessions=("purchase_sessions", "sum"))
        .reset_index()
        .sort_values("total_sessions", ascending=False)
        .head(6)
    )
    medium_summary = [
        {
            "traffic_medium": str(r["traffic_medium"]),
            "total_sessions": int(r["total_sessions"]),
            "purchase_sessions": int(r["purchase_sessions"]),
            "session_to_purchase_pct": round(int(r["purchase_sessions"]) / max(1, int(r["total_sessions"])) * 100.0, 2),
        }
        for _, r in med_df.iterrows()
    ]

    # 2. Weekly Cohort 7d / 30d Web Return Retention
    # Exclude the most recent incomplete cohorts for unbiased 7d (drop last 1 week) and 30d (drop last 4 weeks)
    mature_7d = cohort.iloc[:-1] if len(cohort) > 2 else cohort
    mature_30d = cohort.iloc[:-4] if len(cohort) > 5 else cohort
    avg_7d_ret = round(
        float(mature_7d["retained_7d_users"].sum()) / max(1, int(mature_7d["cohort_users"].sum())) * 100.0, 2
    )
    avg_30d_ret = round(
        float(mature_30d["retained_30d_users"].sum()) / max(1, int(mature_30d["cohort_users"].sum())) * 100.0, 2
    )

    n_cohorts = len(cohort)
    weekly_retention_series = []
    for idx, (_, r) in enumerate(cohort.iterrows()):
        c_users = int(r["cohort_users"])
        r7_users = int(r["retained_7d_users"])
        r30_users = int(r["retained_30d_users"])
        is_mature_7d = bool(idx < n_cohorts - 1) if n_cohorts > 2 else True
        is_mature_30d = bool(idx < n_cohorts - 4) if n_cohorts > 5 else True
        weekly_retention_series.append({
            "cohort_week": str(r["cohort_week"]),
            "cohort_users": c_users,
            "retained_7d_users": r7_users,
            "retained_30d_users": r30_users,
            "retention_7d_pct": round(float(r["retention_7d_rate"]) * 100.0, 2),
            "retention_30d_pct": round(float(r["retention_30d_rate"]) * 100.0, 2),
            "is_mature_7d": is_mature_7d,
            "is_mature_30d": is_mature_30d,
        })

    # 3. Daily Traffic Surge vs Conversion
    total_days = int(len(daily))
    peak_day = daily.loc[daily["sessions"].idxmax()].to_dict() if total_days else {}
    total_sessions_daily = int(daily["sessions"].sum())
    total_purchases_daily = int(daily["purchase_sessions"].sum())

    daily_traffic_series = [
        {
            "event_date": str(r["event_date"]),
            "users": int(r["users"]),
            "sessions": int(r["sessions"]),
            "view_item_sessions": int(r["view_item_sessions"]),
            "checkout_sessions": int(r["checkout_sessions"]),
            "purchase_sessions": int(r["purchase_sessions"]),
            "session_to_purchase_pct": round(float(r["session_to_purchase_rate"]) * 100.0, 2),
        }
        for _, r in daily.iterrows()
    ]

    summary = {
        "status": "ok",
        "dataset": "GA4 Google Merchandise Store (BigQuery Public Events)",
        "volume": {
            "days_covered": total_days,
            "total_sessions": int(dev_df["total_sessions"].sum()),
            "total_purchases": int(dev_df["purchase_sessions"].sum()),
            "overall_session_to_purchase_pct": round(
                int(dev_df["purchase_sessions"].sum()) / max(1, int(dev_df["total_sessions"].sum())) * 100.0, 2
            ),
            "total_cohort_users": int(cohort["cohort_users"].sum()),
        },
        "device_funnel": device_summary,
        "desktop_minus_mobile_pp": round(
            rate_by_dev.get("desktop", 0.0) - rate_by_dev.get("mobile", 0.0), 2
        ),
        "mobile_minus_desktop_pp": round(
            rate_by_dev.get("mobile", 0.0) - rate_by_dev.get("desktop", 0.0), 2
        ),
        "traffic_medium_top": medium_summary,
        "web_retention": {
            "mature_7d_retention_pct": avg_7d_ret,
            "mature_30d_retention_pct": avg_30d_ret,
            "cohorts_count": int(len(cohort)),
        },
        "weekly_retention_series": weekly_retention_series,
        "daily_peak": {
            "date": str(peak_day.get("event_date", "")),
            "sessions": int(peak_day.get("sessions", 0) or 0),
            "session_to_purchase_pct": round(float(peak_day.get("session_to_purchase_rate", 0.0) or 0.0) * 100.0, 2),
            "daily_avg_sessions": round(total_sessions_daily / max(1, total_days), 1),
            "daily_total_purchases": total_purchases_daily,
        },
        "daily_traffic_series": daily_traffic_series,
    }

    reports_dir.mkdir(parents=True, exist_ok=True)
    (reports_dir / "ga4_validation_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    _write_ga4_markdown(summary, reports_dir / "ga4_validation_report.md")
    return summary


def _write_ga4_markdown(s: dict[str, Any], out_path: Path) -> None:
    v = s["volume"]
    ret = s["web_retention"]
    pk = s["daily_peak"]

    lines = [
        "# Real-World Validation Report #2 — GA4 Google Merchandise Store (BigQuery)",
        "",
        f"- **Coverage:** `{v['days_covered']}` days | `{v['total_sessions']:,}` sessions | `{v['total_purchases']:,}` purchases (`{v['overall_session_to_purchase_pct']}%` conversion)",
        f"- **Web Return Retention (Mature Cohorts):** **7d = `{ret['mature_7d_retention_pct']}%`** | **30d = `{ret['mature_30d_retention_pct']}%`** across `{ret['cohorts_count']}` weekly cohorts (`{v['total_cohort_users']:,}` users).",
        f"- **Peak Traffic Day:** `{pk['date']}` with `{pk['sessions']:,}` sessions (vs `{pk['daily_avg_sessions']}` daily avg) and `{pk['session_to_purchase_pct']}%` conversion.",
        "",
        "## Device Funnel Comparison (`desktop` vs `mobile` vs `tablet`)",
        "",
        "| Device | Sessions | Traffic Share | View Item | Add to Cart | Begin Checkout | Session → Purchase |",
        "| :--- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for d in s["device_funnel"]:
        lines.append(
            f"| `{d['device_category']}` | {d['total_sessions']:,} | {d['traffic_share_pct']}% | "
            f"{d['view_item_rate_pct']}% | {d['add_to_cart_rate_pct']}% | {d['checkout_rate_pct']}% | **{d['session_to_purchase_pct']}%** |"
        )
    desk = next((d for d in s["device_funnel"] if d["device_category"] == "desktop"), None)
    mob = next((d for d in s["device_funnel"] if d["device_category"] == "mobile"), None)
    if mob and desk and mob["session_to_purchase_pct"] >= desk["session_to_purchase_pct"]:
        mob_note = (
            f"> **Device Performance Takeaway:** Mobile accounts for **`{mob['traffic_share_pct']}%`** of sessions "
            f"(`{mob['total_sessions']:,}`) and converts slightly **higher** than Desktop "
            f"(`{mob['session_to_purchase_pct']}%` vs `{desk['session_to_purchase_pct']}%`, "
            f"**`{s['mobile_minus_desktop_pp']:+.2f} pp`**; Checkout → Purchase `{mob['checkout_to_purchase_pct']}%` vs `{desk['checkout_to_purchase_pct']}%`), "
            f"while 30-day web return retention declines sharply in peak holiday cohorts. "
            f"Because Mobile is a ~40% core high-converting channel, any LCP regression on Mobile directly hits the best-performing segment — "
            f"motivating Mobile LCP as a strict guardrail in `exp_visualizer_cta_v1`."
        )
    else:
        mob_note = (
            f"> **Device Performance Takeaway:** Desktop vs Mobile Session→Purchase difference = "
            f"**`{s['desktop_minus_mobile_pp']:+.2f} pp`** (Mobile minus Desktop = **`{s['mobile_minus_desktop_pp']:+.2f} pp`**). "
            f"Monitoring Mobile LCP as a guardrail protects mobile conversion reliability."
        )
    lines.extend([
        "",
        mob_note,
    ])
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Analyze GA4 BigQuery CSV exports.")
    parser.add_argument("--ga4-dir", type=Path, default=DEFAULT_GA4_DIR)
    parser.add_argument("--reports-dir", type=Path, default=DEFAULT_REPORTS_DIR)
    parser.add_argument("--strict", action="store_true", help="Exit 1 if CSV files are missing.")
    args = parser.parse_args()

    res = run_ga4_analysis(args.ga4_dir, args.reports_dir)
    if res["status"] == "pending_data":
        print(f"[analyze_ga4] Pending CSV exports in {args.ga4_dir}. Missing: {res['missing_files']}")
        print(f"[analyze_ga4] Run 3 queries from {res['sql_file']} in BigQuery Sandbox & save CSVs to {args.ga4_dir}")
        if args.strict:
            raise SystemExit(1)
    else:
        print(f"[analyze_ga4] Done! Report saved to {args.reports_dir / 'ga4_validation_report.md'}")


if __name__ == "__main__":
    main()
