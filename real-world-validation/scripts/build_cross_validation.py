"""
Unified 4-Chapter Benchmark Generator
(Chương 1: Thị Trường Thật GA4 & Olist -> Chương 2-3: Hệ Thống Thiên Phú & Phòng Lab Kiểm Thử)
Reads real-world-validation/reports/*.json + analytics-engine/reports/*.json
and produces real-world-validation/reports/cross_validation_benchmark.md.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BASE_DIR.parent
DEFAULT_ENGINE_REPORTS = ROOT_DIR / "analytics-engine" / "reports"
DEFAULT_REAL_REPORTS = BASE_DIR / "reports"


def _load_json(path: Path) -> dict[str, Any] | None:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return None


def build_benchmark(
    engine_reports_dir: Path = DEFAULT_ENGINE_REPORTS,
    real_reports_dir: Path = DEFAULT_REAL_REPORTS,
) -> Path:
    dq = _load_json(engine_reports_dir / "daily_dq_summary.json")
    ab = _load_json(engine_reports_dir / "ab_test_summary.json")
    olist = _load_json(real_reports_dir / "olist_validation_summary.json")
    ga4 = _load_json(real_reports_dir / "ga4_validation_summary.json")

    sb_vol = (
        f"`{dq['counts']['total_web_events']:,}` events, `{dq['counts']['total_sessions']:,}` sessions, `{dq['counts']['total_orders']:,}` orders"
        if dq else "*Run analytics-engine first*"
    )
    sb_lcp = (
        f"Low-end mobile LCP `+{ab['exp_visualizer_cta_v1']['guardrail_low_end_mobile_lcp']['delta_lcp_ms']:.0f}ms` → Bounce `+{ab['exp_visualizer_cta_v1']['guardrail_low_end_mobile_bounce']['diff_pp']:.2f}pp`"
        if ab else "*Run ab_test_summary*"
    )
    if dq and dq["messiness_and_anomalies"]["overloaded_capacity_months"]:
        rates = [m["sla_breach_rate"] * 100.0 for m in dq["messiness_and_anomalies"]["overloaded_capacity_months"]]
        sb_sla = f"Tháng cao điểm >80% cap nhảy lên `{min(rates):.1f}%–{max(rates):.1f}%` đơn trễ `>96h`"
    else:
        sb_sla = "*Run dq_and_alerts*"
    sb_mess = (
        f"Bắt `{dq['messiness_and_anomalies']['duplicate_webhook_retries_blocked']}` duplicate webhooks, "
        f"`{dq['messiness_and_anomalies']['null_utm_rate']*100:.2f}%` null UTM, SRM 3 ngày đầu"
        if dq else "*Run dq_and_alerts*"
    )
    sb_pay = (
        f"Phân tích phân nhóm New vs Returning (khám phá / exploratory) trên `exp_prepaid_freeship_copy_v1`: "
        f"New `{ab['exp_prepaid_freeship_copy_v1']['hte_checkout_new_visitors'].get('diff_pp_2d', ab['exp_prepaid_freeship_copy_v1']['hte_checkout_new_visitors']['diff_pp']):+.2f}pp` "
        f"vs Returning `{ab['exp_prepaid_freeship_copy_v1']['hte_checkout_returning_visitors'].get('diff_pp_2d', ab['exp_prepaid_freeship_copy_v1']['hte_checkout_returning_visitors']['diff_pp']):+.2f}pp`"
        if ab else "*Run ab_test_summary*"
    )

    if olist and olist.get("status") == "ok":
        buckets = {b["bucket"]: b for b in olist["sla_delivery_cliff"]["buckets"]}
        on_time = buckets.get("Early / On-Time (<=0d)", {})
        late_gt14 = buckets.get("Late >14d", {})
        ol_sla = (
            f"Trễ toàn kỳ `{olist['sla_delivery_cliff']['overall_late_delivery_share_pct']}%`; "
            f"Giao trễ gắn liền với mức điểm đánh giá thấp hơn: `{late_gt14.get('avg_review_score')}` (Trễ >14d, `{late_gt14.get('pct_1_star')}%` 1⭐) so với `{on_time.get('avg_review_score')}` (Đúng hạn, `{on_time.get('pct_1_star')}%` 1⭐)"
        )
        ol_rep = (
            f"`{olist['cohort_repeat_purchase']['overall_repeat_customer_pct']}%` tổng kỳ "
            f"(30d `{olist['cohort_repeat_purchase']['mature_30d_repeat_pct']}%`, 90d `{olist['cohort_repeat_purchase']['mature_90d_repeat_pct']}%`) "
            f"tính chuẩn qua `customer_unique_id`"
        )
        ol_pay = (
            f"AOV Mean `{olist['unit_economics_brl']['aov_mean_brl']:.0f}` vs Median `{olist['unit_economics_brl']['aov_median_brl']:.0f} BRL`; "
            f"Unfulfilled rate `{olist['volume']['unfulfilled_rate_pct']}%`"
        )
        ol_mess = (
            f"Khử `{olist['data_hygiene']['duplicate_order_reviews_deduped']:,}` duplicate reviews; "
            f"`{olist['data_hygiene']['delivered_orders_missing_timestamp']:,}` thiếu delivery timestamp"
        )
    else:
        ol_sla = "⏳ *Awaiting Olist CSV drop in `real-world-validation/data/olist/`*"
        ol_rep = "⏳ *Awaiting Olist CSV drop in `real-world-validation/data/olist/`*"
        ol_pay = "⏳ *Awaiting Olist CSV drop in `real-world-validation/data/olist/`*"
        ol_mess = "⏳ *Awaiting Olist CSV drop in `real-world-validation/data/olist/`*"

    if ga4 and ga4.get("status") == "ok":
        devs = {d["device_category"]: d for d in ga4.get("device_funnel", [])}
        mob_d = devs.get("mobile", {})
        desk_d = devs.get("desktop", {})
        if mob_d and desk_d:
            g_dev = (
                f"Mobile chiếm `{mob_d.get('traffic_share_pct')}%` phiên (`{mob_d.get('total_sessions', 0):,}`), "
                f"CVR `{mob_d.get('session_to_purchase_pct')}%` vs Desktop `{desk_d.get('session_to_purchase_pct')}%` "
                f"(Desktop − Mobile gap = `{ga4['desktop_minus_mobile_pp']:+.2f} pp`; Mobile Checkout→Purchase `{mob_d.get('checkout_to_purchase_pct')}%`)"
            )
        else:
            g_dev = f"Desktop − Mobile gap = `{ga4['desktop_minus_mobile_pp']:+.2f} pp` (trên `{ga4['volume']['total_sessions']:,}` sessions thật)"
        g_ret = f"7d = `{ga4['web_retention']['mature_7d_retention_pct']}%`, 30d = `{ga4['web_retention']['mature_30d_retention_pct']}%`"
        g_mess = f"Phải ghép `CONCAT(user_pseudo_id, '-', ga_session_id)` qua `UNNEST(event_params)` tránh trùng ID session"
    else:
        g_dev = "⏳ *Awaiting GA4 CSV drop in `real-world-validation/data/ga4/`*"
        g_ret = "⏳ *Awaiting GA4 CSV drop in `real-world-validation/data/ga4/`*"
        g_mess = "⏳ *Awaiting GA4 CSV drop in `real-world-validation/data/ga4/`*"

    lines = [
        "# Bảng Tổng Hợp 4 Chương: Từ Thị Trường Thật (GA4 & Olist) đến Hệ Thống Thiên Phú",
        "",
        "> **Mạch kể chuyện 4 Chương (Product & Data Analytics Portfolio):** **Chương 1 (GA4 & Olist thật)** rút ra các tín hiệu thực tế (*Mobile là kênh chủ lực gần 40% traffic với CVR nhỉnh hơn Desktop*, *SLA Delivery Delay Cliff*, *Repeat thấp*, *dữ liệu bẩn*); **Chương 2–3 (Thiên Phú & Phòng Lab)** thiết kế hệ thống Zero-PII và kiểm chứng năng lực phát hiện SRM, Guardrail LCP và Phân tích phân nhóm New vs Returning (khám phá / exploratory).",
        "",
        "| Chiều bài toán | Chương 1A: GA4 BigQuery (Clickstream thật) | Chương 1B: Olist (~100k đơn thật) | Chương 2–3: Hệ thống Thiên Phú & Phòng Lab Kiểm thử |",
        "| :--- | :--- | :--- | :--- |",
        f"| **Quy mô & Độ tin cậy** | {('`' + str(ga4['volume']['total_sessions']) + '` sessions thật') if (ga4 and ga4.get('status')=='ok') else '⏳ *Awaiting CSV*'} | {('`' + str(olist['volume']['total_orders']) + '` đơn thật') if (olist and olist.get('status')=='ok') else '⏳ *Awaiting CSV*'} *(không có HTK)* | {sb_vol} *(Simulated E-Commerce Experimentation Lab)* |",
        f"| **Mobile UX & Hiệu năng** | {g_dev} | *Không có clickstream web* | {sb_lcp} |",
        f"| **SLA Giao hàng & Hậu quả** | *Không có giao nhận vật lý* | {ol_sla} | {sb_sla} |",
        f"| **Thanh toán, Hủy đơn & AOV Skew** | *Focus vào phễu checkout/purchase* | {ol_pay} | {sb_pay} |",
        f"| **Retention & Repeat Cycle** | {g_ret} | {ol_rep} | Phân tách 7d/30d Web Return vs 30d/90d/180d Order Repeat |",
        f"| **Xử lý Dữ liệu bẩn & Bẫy Schema** | {g_mess} | {ol_mess} | {sb_mess} |",
        "",
    ]

    real_reports_dir.mkdir(parents=True, exist_ok=True)
    out_path = real_reports_dir / "cross_validation_benchmark.md"
    out_path.write_text("\n".join(lines), encoding="utf-8")
    return out_path


def main() -> None:
    out_path = build_benchmark()
    print(f"[build_cross_validation] Written to {out_path}")


if __name__ == "__main__":
    main()
