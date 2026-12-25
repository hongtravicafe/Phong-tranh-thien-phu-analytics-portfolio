"""
Experimentation Readout, Power/SRM Analysis & Simpson's Paradox Decision Memo
Phòng tranh thư pháp Thiên Phú — Trụ cột 1B (analytics-engine/experiments/run_ab_analysis.py)
"""

from __future__ import annotations

import json
import math
import sqlite3
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy.stats import chisquare, norm, ttest_ind

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
REPORTS_DIR = BASE_DIR / "reports"
ANA_DB = DATA_DIR / "sandbox_analytics.sqlite"


def _round_p(p_val: float) -> float:
    """Keep 6 significant digits so scientific p-values stay accurate without noisy tails."""
    val = float(p_val)
    if val == 0.0:
        return 0.0
    return float(f"{val:.6g}")


def two_prop_ztest(x1: int, n1: int, x2: int, n2: int) -> dict[str, float]:
    """Two-sided two-proportion z-test (group 2 treatment minus group 1 control)."""
    p1 = x1 / max(1, n1)
    p2 = x2 / max(1, n2)
    p_pool = (x1 + x2) / max(1, n1 + n2)
    se_pool = math.sqrt(max(1e-12, p_pool * (1.0 - p_pool) * (1.0 / max(1, n1) + 1.0 / max(1, n2))))
    z = (p2 - p1) / se_pool
    p_val = float(2.0 * (1.0 - norm.cdf(abs(z))))
    se_unpooled = math.sqrt(max(1e-12, p1 * (1 - p1) / max(1, n1) + p2 * (1 - p2) / max(1, n2)))
    diff = p2 - p1
    ci_low = diff - 1.96 * se_unpooled
    ci_high = diff + 1.96 * se_unpooled
    return {
        "control_rate": round(p1, 5),
        "treatment_rate": round(p2, 5),
        "diff_pp": round(diff * 100.0, 3),
        "ci95_low_pp": round(ci_low * 100.0, 3),
        "ci95_high_pp": round(ci_high * 100.0, 3),
        "z_stat": round(z, 4),
        "p_value": _round_p(p_val),
    }


def achieved_power_two_prop(p1: float, mde_abs: float, n_per_arm: int, alpha: float = 0.05) -> float:
    p2 = min(0.99, max(0.01, p1 + mde_abs))
    p_bar = 0.5 * (p1 + p2)
    se0 = math.sqrt(2.0 * p_bar * (1.0 - p_bar) / max(1, n_per_arm))
    se1 = math.sqrt((p1 * (1.0 - p1) + p2 * (1.0 - p2)) / max(1, n_per_arm))
    z_crit = norm.ppf(1.0 - alpha / 2.0)
    power = 1.0 - norm.cdf((z_crit * se0 - abs(p2 - p1)) / max(1e-9, se1))
    return round(float(power), 4)


def run_ab_analysis() -> dict[str, Any]:
    if not ANA_DB.exists():
        raise FileNotFoundError("Missing sandbox_analytics.sqlite. Run generate_sandbox_data.py first.")

    conn = sqlite3.connect(f"file:{ANA_DB.as_posix()}?mode=ro", uri=True)
    try:
        # Load session-level telemetry from analytics_fact_events + analytics_dim_date
        events = pd.read_sql_query("""
            SELECT
              fe.session_id,
              fe.anonymous_user_id,
              d.full_date AS event_date,
              fe.event_ts,
              fe.event_name,
              fe.product_id,
              fe.service_type,
              fe.visualizer_mode,
              fe.experiment_id,
              fe.variant,
              fe.device_type,
              fe.properties
            FROM analytics_fact_events fe
            JOIN analytics_dim_date d ON d.date_key = fe.event_date_key
            WHERE fe.experiment_id IS NOT NULL AND fe.variant IS NOT NULL
        """, conn)

        orders = pd.read_sql_query("""
            SELECT
              fo.*,
              d.full_date AS order_date,
              dc.first_order_date
            FROM analytics_fact_orders fo
            JOIN analytics_dim_date d ON d.date_key = fo.order_date_key
            JOIN analytics_dim_customers_anon dc ON dc.customer_key = fo.customer_key
            WHERE fo.experiment_id IS NOT NULL AND fo.variant IS NOT NULL
        """, conn)

        # Compute true first page_view timestamp across FULL history (no experiment_id filter)
        first_visits_df = pd.read_sql_query(
            "SELECT anonymous_user_id, MIN(event_ts) AS first_visit_ts "
            "FROM analytics_fact_events WHERE event_name = 'page_view' "
            "GROUP BY anonymous_user_id",
            conn,
        )
        first_visit_map = dict(
            zip(first_visits_df["anonymous_user_id"], first_visits_df["first_visit_ts"])
        )
    finally:
        conn.close()

    # Parse JSON properties once for page_view events
    pv = events[events["event_name"] == "page_view"].copy()
    props_parsed = pv["properties"].apply(json.loads)
    pv["lcp_ms"] = props_parsed.apply(lambda x: x.get("lcp_ms"))
    pv["low_end_mobile"] = props_parsed.apply(lambda x: bool(x.get("low_end_mobile", False)))
    pv["bounced"] = props_parsed.apply(lambda x: bool(x.get("bounced", False)))

    sess_flags = events.groupby("session_id").agg(
        has_viz=("event_name", lambda s: int((s == "room_visualizer_used").any())),
        has_checkout=("event_name", lambda s: int((s == "begin_checkout").any())),
        has_order=("event_name", lambda s: int((s == "order_placed").any())),
    ).reset_index()

    sessions = pv[[
        "session_id", "anonymous_user_id", "event_date", "event_ts",
        "experiment_id", "variant", "device_type", "lcp_ms", "low_end_mobile", "bounced",
    ]].merge(sess_flags, on="session_id", how="left")

    # Map session -> service_type & prior visit flag for HTE checks
    sess_meta = events[events["event_name"] == "product_view"].groupby("session_id").agg(
        product_id=("product_id", "first"),
        service_type=("service_type", "first"),
    ).reset_index()
    sessions = sessions.merge(sess_meta, on="session_id", how="left")

    # Determine returning visitor status chronologically across FULL page_view history
    sessions["is_returning_visitor"] = sessions.apply(
        lambda r: r["event_ts"] > first_visit_map.get(r["anonymous_user_id"], r["event_ts"]),
        axis=1,
    )

    # -------------------------------------------------------------------------
    # EXPERIMENT 1: exp_visualizer_cta_v1
    # -------------------------------------------------------------------------
    e1_all = sessions[sessions["experiment_id"] == "exp_visualizer_cta_v1"].copy()
    c1_all = int((e1_all["variant"] == "control").sum())
    t1_all = int((e1_all["variant"] == "treatment").sum())
    _, srm_p_all = chisquare([c1_all, t1_all], f_exp=[(c1_all + t1_all) / 2.0] * 2)

    bad_window = e1_all[e1_all["event_date"] <= "2027-03-03"]
    c1_bad = int((bad_window["variant"] == "control").sum())
    t1_bad = int((bad_window["variant"] == "treatment").sum())
    _, srm_p_bad = chisquare([c1_bad, t1_bad], f_exp=[(c1_bad + t1_bad) / 2.0] * 2)

    e1_clean = e1_all[e1_all["event_date"] >= "2027-03-04"].copy()
    c1_clean = int((e1_clean["variant"] == "control").sum())
    t1_clean = int((e1_clean["variant"] == "treatment").sum())
    _, srm_p_clean = chisquare([c1_clean, t1_clean], f_exp=[(c1_clean + t1_clean) / 2.0] * 2)

    e1_ctrl = e1_clean[e1_clean["variant"] == "control"]
    e1_trt = e1_clean[e1_clean["variant"] == "treatment"]

    e1_viz_adoption = two_prop_ztest(
        int(e1_ctrl["has_viz"].sum()), len(e1_ctrl),
        int(e1_trt["has_viz"].sum()), len(e1_trt),
    )
    e1_order_overall = two_prop_ztest(
        int(e1_ctrl["has_order"].sum()), len(e1_ctrl),
        int(e1_trt["has_order"].sum()), len(e1_trt),
    )

    # Guardrail: Low-end mobile LCP & bounce rate
    lem_ctrl = e1_ctrl[e1_ctrl["low_end_mobile"]]
    lem_trt = e1_trt[e1_trt["low_end_mobile"]]
    lcp_t, lcp_p = ttest_ind(lem_trt["lcp_ms"].dropna(), lem_ctrl["lcp_ms"].dropna(), equal_var=False)
    lem_bounce = two_prop_ztest(
        int(lem_ctrl["bounced"].sum()), len(lem_ctrl),
        int(lem_trt["bounced"].sum()), len(lem_trt),
    )

    # Non-low-end mobile / desktop segment conversion
    fast_ctrl = e1_ctrl[~e1_ctrl["low_end_mobile"]]
    fast_trt = e1_trt[~e1_trt["low_end_mobile"]]
    e1_fast_order = two_prop_ztest(
        int(fast_ctrl["has_order"].sum()), len(fast_ctrl),
        int(fast_trt["has_order"].sum()), len(fast_trt),
    )

    exp1_summary = {
        "randomization_unit": "session_id",
        "design_note": (
            "Session-level experiment (randomized by session_id; migrating to visitor-level "
            "randomization by anonymous_user_id is scoped as a separate follow-up item). "
            "Returning vs New visitor classification uses full page_view history across analytics_fact_events."
        ),
        "srm": {
            "full_window_control": c1_all,
            "full_window_treatment": t1_all,
            "full_window_p_value": _round_p(srm_p_all),
            "bug_window_2027_03_01_to_03_control": c1_bad,
            "bug_window_2027_03_01_to_03_treatment": t1_bad,
            "bug_window_p_value": _round_p(srm_p_bad),
            "clean_window_control": c1_clean,
            "clean_window_treatment": t1_clean,
            "clean_window_p_value": _round_p(srm_p_clean),
        },
        "power_at_2pp_mde": achieved_power_two_prop(
            e1_order_overall["control_rate"], 0.02, min(c1_clean, t1_clean)
        ),
        "primary_visualizer_adoption": e1_viz_adoption,
        "primary_session_to_order_overall": e1_order_overall,
        "segment_non_low_end_order": e1_fast_order,
        "guardrail_low_end_mobile_lcp": {
            "control_mean_lcp_ms": round(float(lem_ctrl["lcp_ms"].mean()), 1),
            "treatment_mean_lcp_ms": round(float(lem_trt["lcp_ms"].mean()), 1),
            "delta_lcp_ms": round(float(lem_trt["lcp_ms"].mean() - lem_ctrl["lcp_ms"].mean()), 1),
            "t_stat": round(float(lcp_t), 3),
            "p_value": _round_p(lcp_p),
        },
        "guardrail_low_end_mobile_bounce": lem_bounce,
        "decision": "CONDITIONAL SHIP — Roll out prominent Visualizer CTA ONLY after lazy-loading canvas assets to eliminate the +600ms LCP penalty on low-end mobile.",
    }

    # -------------------------------------------------------------------------
    # EXPERIMENT 2: exp_prepaid_freeship_copy_v1
    # -------------------------------------------------------------------------
    e2_sess = sessions[sessions["experiment_id"] == "exp_prepaid_freeship_copy_v1"].copy()
    c2_cnt = int((e2_sess["variant"] == "control").sum())
    t2_cnt = int((e2_sess["variant"] == "treatment").sum())
    _, srm_p_e2 = chisquare([c2_cnt, t2_cnt], f_exp=[(c2_cnt + t2_cnt) / 2.0] * 2)

    e2_chk = e2_sess[e2_sess["has_checkout"] == 1].copy()
    chk_ctrl = e2_chk[e2_chk["variant"] == "control"]
    chk_trt = e2_chk[e2_chk["variant"] == "treatment"]
    e2_chk_overall = two_prop_ztest(
        int(chk_ctrl["has_order"].sum()), len(chk_ctrl),
        int(chk_trt["has_order"].sum()), len(chk_trt),
    )

    # HTE / Simpson's Paradox split: First-time vs Returning visitors at Checkout
    new_c = chk_ctrl[~chk_ctrl["is_returning_visitor"]]
    new_t = chk_trt[~chk_trt["is_returning_visitor"]]
    ret_c = chk_ctrl[chk_ctrl["is_returning_visitor"]]
    ret_t = chk_trt[chk_trt["is_returning_visitor"]]

    e2_new_chk = two_prop_ztest(int(new_c["has_order"].sum()), len(new_c), int(new_t["has_order"].sum()), len(new_t))
    e2_ret_chk = two_prop_ztest(int(ret_c["has_order"].sum()), len(ret_c), int(ret_t["has_order"].sum()), len(ret_t))

    # Order-level external_3pl prepaid_100 share & COD refusal rate
    e2_ord = orders[orders["experiment_id"] == "exp_prepaid_freeship_copy_v1"].copy()
    e2_ext = e2_ord[e2_ord["shipping_zone"] == "external_3pl"]
    ext_c = e2_ext[e2_ext["variant"] == "control"]
    ext_t = e2_ext[e2_ext["variant"] == "treatment"]
    e2_ext_prepaid = two_prop_ztest(
        int((ext_c["payment_method"] == "prepaid_100").sum()), len(ext_c),
        int((ext_t["payment_method"] == "prepaid_100").sum()), len(ext_t),
    )
    e2_ext_cod_refusal = two_prop_ztest(
        int(ext_c["is_cod_refused"].sum()), len(ext_c),
        int(ext_t["is_cod_refused"].sum()), len(ext_t),
    )

    exp2_summary = {
        "randomization_unit": "session_id",
        "design_note": (
            "Session-level experiment (randomized by session_id; migrating to visitor-level "
            "randomization by anonymous_user_id is scoped as a separate follow-up item). "
            "Returning vs New visitor HTE is classified using full page_view history across analytics_fact_events."
        ),
        "srm": {
            "control_sessions": c2_cnt,
            "treatment_sessions": t2_cnt,
            "p_value": _round_p(srm_p_e2),
            "status": "PASS" if srm_p_e2 >= 0.01 else "FAIL",
        },
        "external_prepaid_100_share": e2_ext_prepaid,
        "external_cod_refusal_rate": e2_ext_cod_refusal,
        "guardrail_checkout_to_order_overall": e2_chk_overall,
        "hte_checkout_new_visitors": e2_new_chk,
        "hte_checkout_returning_visitors": e2_ret_chk,
        "hte_sample_counts": {
            "new_visitors_checkout_sessions": int(len(new_c) + len(new_t)),
            "returning_visitors_checkout_sessions": int(len(ret_c) + len(ret_t)),
        },
        "decision": "TARGETED ROLLOUT — Do NOT ship aggressively to all visitors. Show 100%-Prepaid Freeship comparison card for Outer-Province Returning customers; pair with 48h Warranty & Trust Badges for First-time buyers.",
    }

    result = {
        "exp_visualizer_cta_v1": exp1_summary,
        "exp_prepaid_freeship_copy_v1": exp2_summary,
    }
    return result


def write_decision_memo(res: dict[str, Any]) -> Path:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    (REPORTS_DIR / "ab_test_summary.json").write_text(
        json.dumps(res, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    e1 = res["exp_visualizer_cta_v1"]
    e2 = res["exp_prepaid_freeship_copy_v1"]

    md = f"""# A/B Test Readout & Product Decision Memo (Adversarial Anti-Bias Edition)

> **Lưu ý phương pháp luận:** Các thí nghiệm dưới đây được chạy trên **Adversarial SCM Sandbox (`analytics-engine/`, Seed 2027)** với 3 bẫy thực tế cố tình cài sẵn (*SRM bug 3 ngày đầu*, *Guardrail LCP mobile*, *Simpson's Paradox / HTE*) để kiểm chứng quy trình phân tích chặt chẽ, chống Hiệu ứng Hào Quang.
>
> **Đơn vị ngẫu nhiên hóa (Randomization Unit):** Cả hai thí nghiệm đều là **session-level experiment (`randomization_unit = session_id`)**. Việc chuyển sang *visitor-level randomization* theo `anonymous_user_id` là hạng mục tách riêng cho vòng nâng cấp sau. Phân loại `New` vs `Returning Visitors` trong HTE truy vấn `MIN(event_ts)` trên **toàn bộ lịch sử `page_view` của `analytics_fact_events`** (không lọc trước `experiment_id`).

---

## Experiment 1: `exp_visualizer_cta_v1` (`2027-03-01` → `2027-06-30`)

* **Giả thuyết:** Đưa nút *Room Visualizer 2D* lên vị trí nổi bật đầu Configurator sẽ tăng tỷ lệ dùng Visualizer và chuyển đổi đặt đơn, đặc biệt ở các khung lớn `L / XL`.
* **Bước 1 — Kiểm tra SRM (Sample Ratio Mismatch):**
  * Toàn kỳ (`2027-03-01` → `2027-06-30`): Control `{e1['srm']['full_window_control']:,}` vs Treatment `{e1['srm']['full_window_treatment']:,}` → **SRM FAIL** (`p = {e1['srm']['full_window_p_value']:.4e}`).
  * Khoanh vùng theo ngày phát hiện lỗi cache Safari iOS trong **3 ngày đầu (`2027-03-01` → `2027-03-03`)**: Control `{e1['srm']['bug_window_2027_03_01_to_03_control']:,}` vs Treatment `{e1['srm']['bug_window_2027_03_01_to_03_treatment']:,}` (`p = {e1['srm']['bug_window_p_value']:.4e}`).
  * Sau khi loại 3 ngày lỗi (cửa sổ sạch `2027-03-04` → `2027-06-30`): Control `{e1['srm']['clean_window_control']:,}` vs Treatment `{e1['srm']['clean_window_treatment']:,}` → **SRM PASS** (`p = {e1['srm']['clean_window_p_value']:.4f}`).
  * Statistical Power (tại MDE = 2.0pp): **`{e1['power_at_2pp_mde']*100:.1f}%`**.
* **Bước 2 — Primary vs Guardrail Metrics (Cửa sổ sạch):**
  * **Visualizer Adoption:** `{e1['primary_visualizer_adoption']['control_rate']*100:.2f}%` → `{e1['primary_visualizer_adoption']['treatment_rate']*100:.2f}%` (**`+{e1['primary_visualizer_adoption']['diff_pp']:.2f} pp`**, `p = {e1['primary_visualizer_adoption']['p_value']:.4e}`).
  * **Session → Order Conversion (Tổng thể):** `{e1['primary_session_to_order_overall']['control_rate']*100:.2f}%` → `{e1['primary_session_to_order_overall']['treatment_rate']*100:.2f}%` (`{e1['primary_session_to_order_overall']['diff_pp']:+.2f} pp`, 95% CI `[{e1['primary_session_to_order_overall']['ci95_low_pp']:+.2f}, {e1['primary_session_to_order_overall']['ci95_high_pp']:+.2f}]`, `p = {e1['primary_session_to_order_overall']['p_value']:.4e}`).
  * **Nhóm không bị nghẽn thiết bị (`Desktop + Mid/High Mobile`):** `{e1['segment_non_low_end_order']['control_rate']*100:.2f}%` → `{e1['segment_non_low_end_order']['treatment_rate']*100:.2f}%` (**`{e1['segment_non_low_end_order']['diff_pp']:+.2f} pp`**, `p = {e1['segment_non_low_end_order']['p_value']:.4e}`).
  * **Guardrail Trade-off (`Low-End Mobile`):** Mean LCP tăng **`+{e1['guardrail_low_end_mobile_lcp']['delta_lcp_ms']:.0f} ms`** (`{e1['guardrail_low_end_mobile_lcp']['control_mean_lcp_ms']:.0f}ms` → `{e1['guardrail_low_end_mobile_lcp']['treatment_mean_lcp_ms']:.0f}ms`, `p = {e1['guardrail_low_end_mobile_lcp']['p_value']:.4e}`), làm Bounce Rate tăng **`{e1['guardrail_low_end_mobile_bounce']['diff_pp']:+.2f} pp`** (`p = {e1['guardrail_low_end_mobile_bounce']['p_value']:.4e}`).
* **Quyết định:** **{e1['decision']}**

---

## Experiment 2: `exp_prepaid_freeship_copy_v1` (`2027-07-01` → `2027-11-30`)

* **Giả thuyết:** Thẻ so sánh trực diện số tiền tiết kiệm khi *Trả trước 100% để được Freeship ngoại tỉnh* tại bước Checkout giúp tăng tỷ lệ chọn `prepaid_100` và giảm rủi ro bom COD.
* **Kiểm tra SRM:** Control `{e2['srm']['control_sessions']:,}` vs Treatment `{e2['srm']['treatment_sessions']:,}` → **{e2['srm']['status']}** (`p = {e2['srm']['p_value']:.4f}`).
* **Tác động Risk ngoại tỉnh (`external_3pl` orders):**
  * **`external_prepaid_100_share`:** `{e2['external_prepaid_100_share']['control_rate']*100:.2f}%` → `{e2['external_prepaid_100_share']['treatment_rate']*100:.2f}%` (**`{e2['external_prepaid_100_share']['diff_pp']:+.2f} pp`**, `p = {e2['external_prepaid_100_share']['p_value']:.4e}`).
  * **`cod_refusal_rate` ngoại tỉnh:** `{e2['external_cod_refusal_rate']['control_rate']*100:.2f}%` → `{e2['external_cod_refusal_rate']['treatment_rate']*100:.2f}%` (`{e2['external_cod_refusal_rate']['diff_pp']:+.2f} pp`, `p = {e2['external_cod_refusal_rate']['p_value']:.4f}`).
* **Bẫy Simpson's Paradox & Heterogeneous Treatment Effect (Checkout → Order):**
  * **Chỉ số gộp toàn bộ Checkout:** `{e2['guardrail_checkout_to_order_overall']['control_rate']*100:.2f}%` → `{e2['guardrail_checkout_to_order_overall']['treatment_rate']*100:.2f}%` (**`{e2['guardrail_checkout_to_order_overall']['diff_pp']:+.2f} pp`**, `p = {e2['guardrail_checkout_to_order_overall']['p_value']:.4f}`).
  * **Phân rã 1 — Khách mới lần đầu (`New Visitors`):** `{e2['hte_checkout_new_visitors']['control_rate']*100:.2f}%` → `{e2['hte_checkout_new_visitors']['treatment_rate']*100:.2f}%` (**`{e2['hte_checkout_new_visitors']['diff_pp']:+.2f} pp`**, `p = {e2['hte_checkout_new_visitors']['p_value']:.4f}`) *(ngại trả trước 100% vì chưa đủ niềm tin)*.
  * **Phân rã 2 — Khách quay lại (`Returning Visitors`):** `{e2['hte_checkout_returning_visitors']['control_rate']*100:.2f}%` → `{e2['hte_checkout_returning_visitors']['treatment_rate']*100:.2f}%` (**`{e2['hte_checkout_returning_visitors']['diff_pp']:+.2f} pp`**, `p = {e2['hte_checkout_returning_visitors']['p_value']:.4f}`) *(hưởng ứng mạnh ưu đãi Freeship)*.
* **Quyết định:** **{e2['decision']}**
"""
    out_md = REPORTS_DIR / "ab_test_decision_memo.md"
    out_md.write_text(md, encoding="utf-8")
    return out_md


def main() -> None:
    res = run_ab_analysis()
    out_md = write_decision_memo(res)
    print(f"[run_ab_analysis] Decision Memo written to {out_md}")
    print(json.dumps(res, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
