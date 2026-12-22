"""
Real-World Validation — Olist Brazilian E-Commerce Analysis (~100k Real Orders)
Handles messy real-world data:
  - Duplicate order_id rows in reviews (keeps latest review_answer_timestamp)
  - Missing delivery/approval timestamps
  - Uses customer_unique_id (NOT per-order customer_id) for true Repeat Purchase Rate
Analyses:
  1. SLA Delivery Delay Cliff vs Customer Review Score & 1-Star Rate
  2. Payment Method Mix, Credit Installments & Mean vs Median Order Value
  3. Order Cancellation / Unfulfilled Risk & Category Concentration
  4. Customer Unique Repeat Purchase Rate (overall + 30d/90d/180d windows)
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[1]
DEFAULT_OLIST_DIR = BASE_DIR / "data" / "olist"
DEFAULT_REPORTS_DIR = BASE_DIR / "reports"

REQUIRED_FILES = [
    "olist_orders_dataset.csv",
    "olist_customers_dataset.csv",
    "olist_order_items_dataset.csv",
    "olist_order_payments_dataset.csv",
    "olist_order_reviews_dataset.csv",
]


def check_olist_files(olist_dir: Path) -> list[str]:
    return [f for f in REQUIRED_FILES if not (olist_dir / f).exists()]


def _delay_bucket(days: float) -> str:
    if days <= 0.0:
        return "Early / On-Time (<=0d)"
    if days <= 3.0:
        return "Late 1-3d"
    if days <= 7.0:
        return "Late 4-7d"
    if days <= 14.0:
        return "Late 8-14d"
    return "Late >14d"


def run_olist_analysis(
    olist_dir: Path = DEFAULT_OLIST_DIR,
    reports_dir: Path = DEFAULT_REPORTS_DIR,
) -> dict[str, Any]:
    missing = check_olist_files(olist_dir)
    if missing:
        return {
            "status": "pending_data",
            "missing_files": missing,
            "download_url": "https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce",
            "target_dir": str(olist_dir),
        }

    orders = pd.read_csv(
        olist_dir / "olist_orders_dataset.csv",
        parse_dates=[
            "order_purchase_timestamp",
            "order_approved_at",
            "order_delivered_carrier_date",
            "order_delivered_customer_date",
            "order_estimated_delivery_date",
        ],
    )
    customers = pd.read_csv(olist_dir / "olist_customers_dataset.csv")
    items = pd.read_csv(olist_dir / "olist_order_items_dataset.csv")
    payments = pd.read_csv(olist_dir / "olist_order_payments_dataset.csv")
    reviews_raw = pd.read_csv(olist_dir / "olist_order_reviews_dataset.csv")

    # 1. Data Hygiene & Messiness Stats
    raw_review_count = len(reviews_raw)
    if "review_answer_timestamp" in reviews_raw.columns:
        reviews_sorted = reviews_raw.sort_values("review_answer_timestamp")
    else:
        reviews_sorted = reviews_raw
    reviews = reviews_sorted.drop_duplicates(subset=["order_id"], keep="last").copy()
    duplicate_reviews_removed = int(raw_review_count - len(reviews))

    missing_delivered_ts = int(
        orders.loc[orders["order_status"] == "delivered", "order_delivered_customer_date"].isna().sum()
    )
    missing_approved_ts = int(orders["order_approved_at"].isna().sum())

    # 2. Order Status Breakdown & Cancellation Rate
    status_counts = orders["order_status"].value_counts().to_dict()
    total_orders = int(len(orders))
    canceled_unavail = int(status_counts.get("canceled", 0) + status_counts.get("unavailable", 0))
    unfulfilled_rate = round(canceled_unavail / max(1, total_orders), 4)

    # 3. SLA Delivery Delay Cliff vs Review Score
    delivered = orders[
        (orders["order_status"] == "delivered")
        & orders["order_delivered_customer_date"].notna()
        & orders["order_estimated_delivery_date"].notna()
    ].copy()
    delivered["delay_days"] = (
        (delivered["order_delivered_customer_date"] - delivered["order_estimated_delivery_date"])
        .dt.total_seconds() / 86400.0
    )
    delivered["delay_bucket"] = delivered["delay_days"].apply(_delay_bucket)
    deliv_rev = delivered.merge(reviews[["order_id", "review_score"]], on="order_id", how="inner")

    bucket_order = [
        "Early / On-Time (<=0d)",
        "Late 1-3d",
        "Late 4-7d",
        "Late 8-14d",
        "Late >14d",
    ]
    sla_cliff = []
    for b in bucket_order:
        sub = deliv_rev[deliv_rev["delay_bucket"] == b]
        cnt = int(len(sub))
        if cnt == 0:
            sla_cliff.append({"bucket": b, "orders": 0, "avg_review_score": None, "pct_1_star": None})
        else:
            sla_cliff.append({
                "bucket": b,
                "orders": cnt,
                "share_pct": round(cnt / max(1, len(deliv_rev)) * 100.0, 2),
                "avg_review_score": round(float(sub["review_score"].mean()), 3),
                "pct_1_star": round(float((sub["review_score"] == 1).mean() * 100.0), 2),
            })

    overall_late_share = round(float((delivered["delay_days"] > 0).mean() * 100.0), 2) if len(delivered) else 0.0

    # 4. Payment Method Risk, Installments & Order Value Distribution (Mean vs Median)
    order_pay_total = payments.groupby("order_id")["payment_value"].sum()
    valid_ord_ids = set(orders[~orders["order_status"].isin(["canceled", "unavailable"])]["order_id"])
    valid_pay_vals = order_pay_total[order_pay_total.index.isin(valid_ord_ids)]
    aov_mean = round(float(valid_pay_vals.mean()), 2) if len(valid_pay_vals) else 0.0
    aov_median = round(float(valid_pay_vals.median()), 2) if len(valid_pay_vals) else 0.0
    aov_p95 = round(float(valid_pay_vals.quantile(0.95)), 2) if len(valid_pay_vals) else 0.0

    pay_mix_df = (
        payments.groupby("payment_type")
        .agg(
            tx_count=("order_id", "count"),
            total_value=("payment_value", "sum"),
            avg_installments=("payment_installments", "mean"),
        )
        .reset_index()
        .sort_values("tx_count", ascending=False)
    )
    total_tx = int(pay_mix_df["tx_count"].sum())
    payment_mix = [
        {
            "payment_type": str(r["payment_type"]),
            "tx_count": int(r["tx_count"]),
            "tx_share_pct": round(int(r["tx_count"]) / max(1, total_tx) * 100.0, 2),
            "total_value_brl": round(float(r["total_value"]), 2),
            "avg_installments": round(float(r["avg_installments"]), 2),
        }
        for _, r in pay_mix_df.iterrows()
    ]

    # 5. Customer Unique Repeat Purchase Analysis (True customer_unique_id!)
    ord_cust = orders[~orders["order_status"].isin(["canceled", "unavailable"])].merge(
        customers[["customer_id", "customer_unique_id"]], on="customer_id", how="inner"
    )
    cust_agg = ord_cust.groupby("customer_unique_id").agg(
        first_ts=("order_purchase_timestamp", "min"),
        order_cnt=("order_id", "nunique"),
    ).reset_index()

    ord_with_first = ord_cust.merge(cust_agg[["customer_unique_id", "first_ts"]], on="customer_unique_id", how="left")
    ord_with_first["days_from_first"] = (
        (ord_with_first["order_purchase_timestamp"] - ord_with_first["first_ts"]).dt.total_seconds() / 86400.0
    )
    # Exclude cohort too close to dataset end (max_ts - 90d) for mature 90d repeat rate
    max_ts = ord_cust["order_purchase_timestamp"].max()
    mature_90_ids = set(cust_agg[cust_agg["first_ts"] <= max_ts - pd.Timedelta(days=90)]["customer_unique_id"])
    rep_90_ids = set(
        ord_with_first[
            (ord_with_first["days_from_first"] > 0) & (ord_with_first["days_from_first"] <= 90)
        ]["customer_unique_id"]
    )
    rep_30_ids = set(
        ord_with_first[
            (ord_with_first["days_from_first"] > 0) & (ord_with_first["days_from_first"] <= 30)
        ]["customer_unique_id"]
    )

    unique_customers = int(len(cust_agg))
    overall_repeat_rate = round(float((cust_agg["order_cnt"] > 1).mean() * 100.0), 2) if unique_customers else 0.0
    mature_90_repeat_rate = round(len(rep_90_ids & mature_90_ids) / max(1, len(mature_90_ids)) * 100.0, 2)
    mature_30_ids = set(cust_agg[cust_agg["first_ts"] <= max_ts - pd.Timedelta(days=30)]["customer_unique_id"])
    mature_30_repeat_rate = round(len(rep_30_ids & mature_30_ids) / max(1, len(mature_30_ids)) * 100.0, 2)

    # 6. Optional Category Breakdown if products + translation exist
    top_categories = []
    prod_file = olist_dir / "olist_products_dataset.csv"
    if prod_file.exists():
        prods = pd.read_csv(prod_file)
        trans_file = olist_dir / "product_category_name_translation.csv"
        if trans_file.exists():
            trans = pd.read_csv(trans_file)
            prods = prods.merge(trans, on="product_category_name", how="left")
            prods["category"] = prods["product_category_name_english"].fillna(prods["product_category_name"]).fillna("unknown")
        else:
            prods["category"] = prods["product_category_name"].fillna("unknown")
        cat_df = (
            items.merge(prods[["product_id", "category"]], on="product_id", how="left")
            .groupby("category")
            .agg(items_sold=("order_item_id", "count"), gmv_brl=("price", "sum"))
            .reset_index()
            .sort_values("gmv_brl", ascending=False)
            .head(5)
        )
        top_categories = [
            {"category": str(r["category"]), "items_sold": int(r["items_sold"]), "gmv_brl": round(float(r["gmv_brl"]), 2)}
            for _, r in cat_df.iterrows()
        ]

    summary = {
        "status": "ok",
        "dataset": "Olist Brazilian E-Commerce (Real Public Dataset)",
        "volume": {
            "total_orders": total_orders,
            "delivered_orders": int(len(delivered)),
            "unique_customers_by_unique_id": unique_customers,
            "customer_id_rows": int(len(customers)),
            "unfulfilled_canceled_or_unavailable": canceled_unavail,
            "unfulfilled_rate_pct": round(unfulfilled_rate * 100.0, 2),
        },
        "data_hygiene": {
            "duplicate_order_reviews_deduped": duplicate_reviews_removed,
            "delivered_orders_missing_timestamp": missing_delivered_ts,
            "orders_missing_approved_at": missing_approved_ts,
        },
        "sla_delivery_cliff": {
            "overall_late_delivery_share_pct": overall_late_share,
            "buckets": sla_cliff,
        },
        "unit_economics_brl": {
            "aov_mean_brl": aov_mean,
            "aov_median_brl": aov_median,
            "aov_p95_brl": aov_p95,
            "payment_mix": payment_mix,
        },
        "cohort_repeat_purchase": {
            "overall_repeat_customer_pct": overall_repeat_rate,
            "mature_30d_repeat_pct": mature_30_repeat_rate,
            "mature_90d_repeat_pct": mature_90_repeat_rate,
        },
        "top_categories": top_categories,
    }

    reports_dir.mkdir(parents=True, exist_ok=True)
    (reports_dir / "olist_validation_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    _write_olist_markdown(summary, reports_dir / "olist_validation_report.md")
    return summary


def _write_olist_markdown(s: dict[str, Any], out_path: Path) -> None:
    v = s["volume"]
    h = s["data_hygiene"]
    ue = s["unit_economics_brl"]
    rep = s["cohort_repeat_purchase"]

    lines = [
        "# Real-World Validation Report #1 — Olist Brazilian E-Commerce",
        "",
        f"- **Dataset Volume:** `{v['total_orders']:,}` orders | `{v['delivered_orders']:,}` delivered | `{v['unique_customers_by_unique_id']:,}` unique customers (`customer_unique_id`, distinct from `{v['customer_id_rows']:,}` per-order `customer_id` rows)",
        f"- **Unfulfilled Risk (`canceled` + `unavailable`):** `{v['unfulfilled_canceled_or_unavailable']:,}` orders (`{v['unfulfilled_rate_pct']}%`)",
        f"- **Real-World Data Hygiene Cleaned:** Deduped `{h['duplicate_order_reviews_deduped']:,}` duplicate `order_id` reviews; handled `{h['delivered_orders_missing_timestamp']:,}` missing delivery timestamps & `{h['orders_missing_approved_at']:,}` missing approval timestamps.",
        "",
        "## 1. SLA Delivery Delay Cliff vs Customer Satisfaction",
        "",
        f"Overall late deliveries (`> estimated date`): **`{s['sla_delivery_cliff']['overall_late_delivery_share_pct']}%`**.",
        "",
        "| Delivery Bucket vs Estimate | Orders | Share | Avg Review Score | 1-Star Rate |",
        "| :--- | ---: | ---: | ---: | ---: |",
    ]
    for b in s["sla_delivery_cliff"]["buckets"]:
        if b["orders"] == 0:
            lines.append(f"| {b['bucket']} | 0 | 0% | N/A | N/A |")
        else:
            lines.append(
                f"| {b['bucket']} | {b['orders']:,} | {b['share_pct']}% | **{b['avg_review_score']}** | **{b['pct_1_star']}%** |"
            )

    lines.extend([
        "",
        "## 2. Payment Risk, Order Value Skew & Repeat Purchase Reality",
        "",
        f"- **Order Value Skew:** Mean AOV = `{ue['aov_mean_brl']:.2f} BRL` vs Median = `{ue['aov_median_brl']:.2f} BRL` (P95 = `{ue['aov_p95_brl']:.2f} BRL` — heavy right tail).",
        f"- **True Repeat Purchase (`customer_unique_id`):** Overall = **`{rep['overall_repeat_customer_pct']}%`** | Mature 30d = `{rep['mature_30d_repeat_pct']}%` | Mature 90d = `{rep['mature_90d_repeat_pct']}%`.",
        "",
        "| Payment Type | Transactions | Share | Avg Installments |",
        "| :--- | ---: | ---: | ---: |",
    ])
    for p in ue["payment_mix"]:
        lines.append(f"| `{p['payment_type']}` | {p['tx_count']:,} | {p['tx_share_pct']}% | {p['avg_installments']} |")

    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Analyze Kaggle Olist real-world dataset.")
    parser.add_argument("--olist-dir", type=Path, default=DEFAULT_OLIST_DIR)
    parser.add_argument("--reports-dir", type=Path, default=DEFAULT_REPORTS_DIR)
    parser.add_argument("--strict", action="store_true", help="Exit 1 if CSV files are missing.")
    args = parser.parse_args()

    res = run_olist_analysis(args.olist_dir, args.reports_dir)
    if res["status"] == "pending_data":
        print(f"[analyze_olist] Pending data in {args.olist_dir}. Missing: {res['missing_files']}")
        print(f"[analyze_olist] Download from: {res['download_url']} and unzip CSVs into {args.olist_dir}")
        if args.strict:
            raise SystemExit(1)
    else:
        print(f"[analyze_olist] Done! Report saved to {args.reports_dir / 'olist_validation_report.md'}")


if __name__ == "__main__":
    main()
