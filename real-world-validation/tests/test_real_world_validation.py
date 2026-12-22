"""
Unit & Integration Tests for real-world-validation (Trụ cột 2)
Uses synthetic mini-fixtures in tmp_path so logic is 100% verified before user drops
full Kaggle Olist & BigQuery GA4 CSVs into real-world-validation/data/.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

RW_DIR = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = RW_DIR / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from analyze_ga4 import run_ga4_analysis
from analyze_olist import run_olist_analysis
from build_cross_validation import build_benchmark


def test_ga4_bigquery_sql_contains_expected_queries_and_unnest():
    sql_path = RW_DIR / "sql" / "ga4_bigquery_extract.sql"
    sql = sql_path.read_text(encoding="utf-8")
    assert "bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*" in sql
    assert "UNNEST(event_params)" in sql
    assert "CONCAT(" in sql and "ga_session_id" in sql
    for fname in (
        "ga4_funnel_by_device.csv",
        "ga4_cohort_retention_weekly.csv",
        "ga4_daily_traffic.csv",
    ):
        assert fname in sql


def test_analyze_olist_handles_messy_data_and_computes_sla_cliff(tmp_path: Path):
    olist_dir = tmp_path / "olist"
    reports_dir = tmp_path / "reports"
    olist_dir.mkdir(parents=True)

    # 4 orders: 1 on-time, 1 late >14d, 1 repeat buyer (customer_unique_id shared!), 1 canceled
    orders = pd.DataFrame([
        {
            "order_id": "o1", "customer_id": "c1", "order_status": "delivered",
            "order_purchase_timestamp": "2018-01-05 10:00:00",
            "order_approved_at": "2018-01-05 10:15:00",
            "order_delivered_carrier_date": "2018-01-06 10:00:00",
            "order_delivered_customer_date": "2018-01-10 10:00:00",
            "order_estimated_delivery_date": "2018-01-15 00:00:00",
        },
        {
            "order_id": "o2", "customer_id": "c2", "order_status": "delivered",
            "order_purchase_timestamp": "2018-05-01 10:00:00",
            "order_approved_at": "2018-05-01 10:15:00",
            "order_delivered_carrier_date": "2018-05-02 10:00:00",
            "order_delivered_customer_date": "2018-05-30 10:00:00",
            "order_estimated_delivery_date": "2018-05-10 00:00:00",
        },
        {
            "order_id": "o3", "customer_id": "c3", "order_status": "delivered",
            "order_purchase_timestamp": "2018-02-01 10:00:00",
            "order_approved_at": None,
            "order_delivered_carrier_date": "2018-02-02 10:00:00",
            "order_delivered_customer_date": None,
            "order_estimated_delivery_date": "2018-02-12 00:00:00",
        },
        {
            "order_id": "o4", "customer_id": "c4", "order_status": "canceled",
            "order_purchase_timestamp": "2018-03-01 10:00:00",
            "order_approved_at": "2018-03-01 11:00:00",
            "order_delivered_carrier_date": None,
            "order_delivered_customer_date": None,
            "order_estimated_delivery_date": "2018-03-10 00:00:00",
        },
    ])
    # c1 and c3 share customer_unique_id u1 (true repeat buyer!)
    customers = pd.DataFrame([
        {"customer_id": "c1", "customer_unique_id": "u1", "customer_zip_code_prefix": 1000, "customer_city": "SP", "customer_state": "SP"},
        {"customer_id": "c2", "customer_unique_id": "u2", "customer_zip_code_prefix": 2000, "customer_city": "RJ", "customer_state": "RJ"},
        {"customer_id": "c3", "customer_unique_id": "u1", "customer_zip_code_prefix": 1000, "customer_city": "SP", "customer_state": "SP"},
        {"customer_id": "c4", "customer_unique_id": "u3", "customer_zip_code_prefix": 3000, "customer_city": "MG", "customer_state": "MG"},
    ])
    items = pd.DataFrame([
        {"order_id": "o1", "order_item_id": 1, "product_id": "p1", "seller_id": "s1", "shipping_limit_date": "2018-01-08", "price": 100.0, "freight_value": 15.0},
        {"order_id": "o2", "order_item_id": 1, "product_id": "p1", "seller_id": "s1", "shipping_limit_date": "2018-05-04", "price": 300.0, "freight_value": 25.0},
        {"order_id": "o3", "order_item_id": 1, "product_id": "p1", "seller_id": "s1", "shipping_limit_date": "2018-02-04", "price": 120.0, "freight_value": 15.0},
    ])
    payments = pd.DataFrame([
        {"order_id": "o1", "payment_sequential": 1, "payment_type": "credit_card", "payment_installments": 3, "payment_value": 115.0},
        {"order_id": "o2", "payment_sequential": 1, "payment_type": "boleto", "payment_installments": 1, "payment_value": 325.0},
        {"order_id": "o3", "payment_sequential": 1, "payment_type": "credit_card", "payment_installments": 2, "payment_value": 135.0},
    ])
    # Duplicate review for o1 (older score 2 -> newer score 5)
    reviews = pd.DataFrame([
        {"review_id": "r1", "order_id": "o1", "review_score": 2, "review_answer_timestamp": "2018-01-11 08:00:00"},
        {"review_id": "r2", "order_id": "o1", "review_score": 5, "review_answer_timestamp": "2018-01-12 08:00:00"},
        {"review_id": "r3", "order_id": "o2", "review_score": 1, "review_answer_timestamp": "2018-06-01 08:00:00"},
    ])

    orders.to_csv(olist_dir / "olist_orders_dataset.csv", index=False)
    customers.to_csv(olist_dir / "olist_customers_dataset.csv", index=False)
    items.to_csv(olist_dir / "olist_order_items_dataset.csv", index=False)
    payments.to_csv(olist_dir / "olist_order_payments_dataset.csv", index=False)
    reviews.to_csv(olist_dir / "olist_order_reviews_dataset.csv", index=False)

    res = run_olist_analysis(olist_dir, reports_dir)
    assert res["status"] == "ok"
    assert res["data_hygiene"]["duplicate_order_reviews_deduped"] == 1
    assert res["data_hygiene"]["delivered_orders_missing_timestamp"] == 1
    assert res["volume"]["unique_customers_by_unique_id"] == 2  # u1 & u2 (u3 canceled)
    assert res["cohort_repeat_purchase"]["overall_repeat_customer_pct"] == 50.0  # 1 of 2 unique buyers repeated!

    buckets = {b["bucket"]: b for b in res["sla_delivery_cliff"]["buckets"]}
    assert buckets["Early / On-Time (<=0d)"]["avg_review_score"] == 5.0
    assert buckets["Late >14d"]["avg_review_score"] == 1.0
    assert buckets["Late >14d"]["pct_1_star"] == 100.0
    assert (reports_dir / "olist_validation_report.md").exists()


def test_analyze_ga4_and_cross_validation_pipeline(tmp_path: Path):
    ga4_dir = tmp_path / "ga4"
    reports_dir = tmp_path / "reports"
    ga4_dir.mkdir(parents=True)

    pd.DataFrame([
        {"device_category": "desktop", "traffic_medium": "organic", "total_sessions": 1000, "page_view_sessions": 980, "view_item_sessions": 600, "add_to_cart_sessions": 180, "checkout_sessions": 90, "purchase_sessions": 30},
        {"device_category": "mobile", "traffic_medium": "organic", "total_sessions": 1000, "page_view_sessions": 970, "view_item_sessions": 520, "add_to_cart_sessions": 110, "checkout_sessions": 50, "purchase_sessions": 12},
    ]).to_csv(ga4_dir / "ga4_funnel_by_device.csv", index=False)

    pd.DataFrame([
        {"cohort_week": "2020-11-02", "cohort_users": 1000, "retained_7d_users": 120, "retained_30d_users": 210, "retention_7d_rate": 0.12, "retention_30d_rate": 0.21},
        {"cohort_week": "2020-11-09", "cohort_users": 1000, "retained_7d_users": 140, "retained_30d_users": 230, "retention_7d_rate": 0.14, "retention_30d_rate": 0.23},
        {"cohort_week": "2020-11-16", "cohort_users": 500, "retained_7d_users": 50, "retained_30d_users": 80, "retention_7d_rate": 0.10, "retention_30d_rate": 0.16},
    ]).to_csv(ga4_dir / "ga4_cohort_retention_weekly.csv", index=False)

    pd.DataFrame([
        {"event_date": "2020-11-27", "users": 4000, "sessions": 4600, "view_item_sessions": 2200, "checkout_sessions": 400, "purchase_sessions": 120, "session_to_purchase_rate": 0.0261},
        {"event_date": "2020-11-28", "users": 2500, "sessions": 2800, "view_item_sessions": 1300, "checkout_sessions": 210, "purchase_sessions": 50, "session_to_purchase_rate": 0.0179},
    ]).to_csv(ga4_dir / "ga4_daily_traffic.csv", index=False)

    res = run_ga4_analysis(ga4_dir, reports_dir)
    assert res["status"] == "ok"
    assert res["desktop_minus_mobile_pp"] == 1.8  # 3.0% - 1.2%
    assert res["web_retention"]["mature_7d_retention_pct"] == 13.0
    assert (reports_dir / "ga4_validation_report.md").exists()

    # Cross-validation benchmark builder reads analytics-engine/reports + real reports_dir
    bench_path = build_benchmark(real_reports_dir=reports_dir)
    assert bench_path.exists()
    bench_txt = bench_path.read_text(encoding="utf-8")
    assert "Desktop − Mobile gap" in bench_txt
