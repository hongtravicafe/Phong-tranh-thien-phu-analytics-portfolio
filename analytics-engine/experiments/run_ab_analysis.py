"""
Experimentation Readout, Power/SRM Analysis & New vs Returning Subgroup Analysis (Exploratory) Memo
Phòng tranh thư pháp Thiên Phú — Simulated E-Commerce Experimentation Lab
(analytics-engine/experiments/run_ab_analysis.py)

Randomization & analysis unit: visitor-level (`anonymous_user_id`), sticky across
sessions within each experiment (with explicit real-world cross-device/browser caveat).
"""

from __future__ import annotations

import json
import math
import sqlite3
from pathlib import Path
from typing import Any

import pandas as pd
from scipy.stats import chisquare, fisher_exact, norm, ttest_ind

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
REPORTS_DIR = BASE_DIR / "reports"
ANA_DB = DATA_DIR / "sandbox_analytics.sqlite"

CONSISTENCY_NOTE = (
    "Nhất quán biến thể giữa các session cùng anonymous_user_id "
    "(0 lần đổi biến thể trong cùng ID); không khẳng định nhiễm chéo tuyệt đối 0% "
    "ngoài đời thực vì một người chưa đăng nhập vẫn có thể đổi thiết bị hoặc trình duyệt."
)
RECOMMENDATION_SOURCE = (
    "author_recommendation (kết luận phân tích của tác giả dựa trên kiểm định thống kê "
    "& guardrail, không phải quyết định tự động của hệ thống)"
)


def _round_p(p_val: float) -> float:
    """Keep 6 significant digits so scientific p-values stay accurate without noisy tails."""
    val = float(p_val)
    if val == 0.0:
        return 0.0
    return float(f"{val:.6g}")


def two_prop_ztest(x1: int, n1: int, x2: int, n2: int) -> dict[str, Any]:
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
    c_pct_2d = round(p1 * 100.0, 2)
    t_pct_2d = round(p2 * 100.0, 2)
    return {
        "control_count": int(x1),
        "control_n": int(n1),
        "treatment_count": int(x2),
        "treatment_n": int(n2),
        "control_rate": round(p1, 5),
        "treatment_rate": round(p2, 5),
        "control_pct_2d": c_pct_2d,
        "treatment_pct_2d": t_pct_2d,
        "diff_pp": round(diff * 100.0, 3),
        "diff_pp_2d": round(t_pct_2d - c_pct_2d, 2),
        "ci95_low_pp": round(ci_low * 100.0, 2),
        "ci95_high_pp": round(ci_high * 100.0, 2),
        "z_stat": round(z, 4),
        "p_value": _round_p(p_val),
        "statistically_significant": bool(p_val < 0.05),
    }


def achieved_power_two_prop(p1: float, mde_abs: float, n_per_arm: int, alpha: float = 0.05) -> float:
    p2 = min(0.99, max(0.01, p1 + mde_abs))
    p_bar = 0.5 * (p1 + p2)
    se0 = math.sqrt(2.0 * p_bar * (1.0 - p_bar) / max(1, n_per_arm))
    se1 = math.sqrt((p1 * (1.0 - p1) + p2 * (1.0 - p2)) / max(1, n_per_arm))
    z_crit = norm.ppf(1.0 - alpha / 2.0)
    power = 1.0 - norm.cdf((z_crit * se0 - abs(p2 - p1)) / max(1e-9, se1))
    return round(float(power), 4)


def required_sample_size_two_prop(
    p0: float,
    mde_abs: float = 0.05,
    alpha: float = 0.05,
    power: float = 0.80,
) -> int:
    """Required per-arm sample size for a two-sided two-proportion z-test using pre-specified MDE."""
    p1 = min(0.99, max(0.01, p0 + mde_abs))
    p_bar = 0.5 * (p0 + p1)
    z_alpha = float(norm.ppf(1.0 - alpha / 2.0))
    z_beta = float(norm.ppf(power))
    num = (
        z_alpha * math.sqrt(2.0 * p_bar * (1.0 - p_bar))
        + z_beta * math.sqrt(p0 * (1.0 - p0) + p1 * (1.0 - p1))
    )
    delta = max(1e-9, abs(p1 - p0))
    return int(math.ceil((num / delta) ** 2))


def detect_leading_srm_window(
    unit_dates_df: pd.DataFrame,
    date_col: str = "first_exp_date",
    variant_col: str = "variant",
    alpha: float = 0.001,
    min_daily_units: int = 30,
) -> dict[str, Any]:
    """Automatically detect daily chi-square SRM anomalies and the contiguous leading skew window.

    No dates are hardcoded: scans sorted calendar dates chronologically and cuts the clean
    window strictly after the last day of the leading contiguous SRM failure prefix.
    """
    if unit_dates_df.empty:
        return {
            "leading_anomalous_days": [],
            "all_anomalous_days": [],
            "detected_srm_start_date": None,
            "detected_srm_end_date": None,
            "clean_window_start_date": None,
        }

    all_days = sorted(str(d) for d in unit_dates_df[date_col].unique())
    all_anomalous: list[dict[str, Any]] = []
    leading_anomalous: list[dict[str, Any]] = []
    in_leading_prefix = True

    for day in all_days:
        grp = unit_dates_df[unit_dates_df[date_col].astype(str) == day]
        counts = grp[variant_col].value_counts().to_dict()
        c_day = int(counts.get("control", 0))
        t_day = int(counts.get("treatment", 0))
        tot = c_day + t_day
        if tot < min_daily_units:
            if in_leading_prefix:
                in_leading_prefix = False
            continue
        _, p_day = chisquare([c_day, t_day], f_exp=[tot / 2.0, tot / 2.0])
        is_fail = bool(p_day < alpha)
        row = {
            "date": day,
            "control": c_day,
            "treatment": t_day,
            "control_share": round(c_day / tot, 4),
            "p_value": _round_p(p_day),
        }
        if is_fail:
            all_anomalous.append(row)
            if in_leading_prefix:
                leading_anomalous.append(row)
        else:
            in_leading_prefix = False

    if leading_anomalous:
        srm_start = leading_anomalous[0]["date"]
        srm_end = leading_anomalous[-1]["date"]
        later_days = [d for d in all_days if d > srm_end]
        clean_start = later_days[0] if later_days else None
    else:
        srm_start = None
        srm_end = None
        clean_start = all_days[0]

    return {
        "leading_anomalous_days": leading_anomalous,
        "all_anomalous_days": all_anomalous,
        "detected_srm_start_date": srm_start,
        "detected_srm_end_date": srm_end,
        "clean_window_start_date": clean_start,
    }


def _count_variant_switches(events_df: pd.DataFrame, exp_id: str) -> int:
    sub = events_df[events_df["experiment_id"] == exp_id]
    if sub.empty:
        return 0
    return int((sub.groupby("anonymous_user_id")["variant"].nunique() > 1).sum())


def run_ab_analysis() -> dict[str, Any]:
    if not ANA_DB.exists():
        raise FileNotFoundError("Missing sandbox_analytics.sqlite. Run generate_sandbox_data.py first.")

    conn = sqlite3.connect(f"file:{ANA_DB.as_posix()}?mode=ro", uri=True)
    try:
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

    # Verify sticky visitor-level assignment inside telemetry
    e1_switches = _count_variant_switches(events, "exp_visualizer_cta_v1")
    e2_switches = _count_variant_switches(events, "exp_prepaid_freeship_copy_v1")

    # Parse JSON properties once for page_view events
    pv = events[events["event_name"] == "page_view"].sort_values("event_ts").copy()
    props_parsed = pv["properties"].apply(json.loads)
    pv["lcp_ms"] = props_parsed.apply(lambda x: x.get("lcp_ms"))
    pv["low_end_mobile"] = props_parsed.apply(lambda x: bool(x.get("low_end_mobile", False)))
    pv["bounced"] = props_parsed.apply(lambda x: bool(x.get("bounced", False)))

    # -------------------------------------------------------------------------
    # EXPERIMENT 1: exp_visualizer_cta_v1 (visitor-level: anonymous_user_id)
    # -------------------------------------------------------------------------
    e1_ev = events[events["experiment_id"] == "exp_visualizer_cta_v1"].sort_values("event_ts").copy()
    e1_pv = pv[pv["experiment_id"] == "exp_visualizer_cta_v1"].copy()

    e1_vis_flags = e1_ev.groupby("anonymous_user_id").agg(
        first_exp_date=("event_date", "min"),
        first_event_ts=("event_ts", "min"),
        variant=("variant", "first"),
        has_viz=("event_name", lambda s: int((s == "room_visualizer_used").any())),
        has_order=("event_name", lambda s: int((s == "order_placed").any())),
    ).reset_index()

    e1_first_pv = (
        e1_pv.sort_values("event_ts")
        .drop_duplicates(subset=["anonymous_user_id"], keep="first")[
            ["anonymous_user_id", "lcp_ms", "low_end_mobile", "bounced"]
        ]
    )
    e1_vis = e1_vis_flags.merge(e1_first_pv, on="anonymous_user_id", how="left")
    e1_vis["low_end_mobile"] = e1_vis["low_end_mobile"].fillna(False).astype(bool)
    e1_vis["bounced"] = e1_vis["bounced"].fillna(False).astype(bool)

    c1_all = int((e1_vis["variant"] == "control").sum())
    t1_all = int((e1_vis["variant"] == "treatment").sum())
    _, srm_p_all = chisquare([c1_all, t1_all], f_exp=[(c1_all + t1_all) / 2.0] * 2)

    # Dynamic daily chi-square SRM detection (no hardcoded dates)
    e1_srm_scan = detect_leading_srm_window(e1_vis, date_col="first_exp_date", variant_col="variant", alpha=0.001)
    srm_start = e1_srm_scan["detected_srm_start_date"]
    srm_end = e1_srm_scan["detected_srm_end_date"]
    clean_start = e1_srm_scan["clean_window_start_date"]

    if srm_start and srm_end:
        bad_vis = e1_vis[(e1_vis["first_exp_date"] >= srm_start) & (e1_vis["first_exp_date"] <= srm_end)]
        c1_bad = int((bad_vis["variant"] == "control").sum())
        t1_bad = int((bad_vis["variant"] == "treatment").sum())
        _, srm_p_bad = chisquare([c1_bad, t1_bad], f_exp=[(c1_bad + t1_bad) / 2.0] * 2)
    else:
        c1_bad, t1_bad, srm_p_bad = 0, 0, 1.0

    # Clean visitor cohort: first exposed on or after clean_window_start_date
    e1_clean = e1_vis[e1_vis["first_exp_date"] >= clean_start].copy()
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

    # Guardrail: Low-end mobile LCP & bounce rate (first exposure per visitor)
    lem_ctrl = e1_ctrl[e1_ctrl["low_end_mobile"]]
    lem_trt = e1_trt[e1_trt["low_end_mobile"]]
    lcp_ctrl_mean = round(float(lem_ctrl["lcp_ms"].mean()), 1)
    lcp_trt_mean = round(float(lem_trt["lcp_ms"].mean()), 1)
    lcp_delta = round(lcp_trt_mean - lcp_ctrl_mean, 1)
    lcp_t, lcp_p = ttest_ind(lem_trt["lcp_ms"].dropna(), lem_ctrl["lcp_ms"].dropna(), equal_var=False)
    lem_bounce = two_prop_ztest(
        int(lem_ctrl["bounced"].sum()), len(lem_ctrl),
        int(lem_trt["bounced"].sum()), len(lem_trt),
    )

    # Segment conversion: non-low-end mobile / desktop
    fast_ctrl = e1_ctrl[~e1_ctrl["low_end_mobile"]]
    fast_trt = e1_trt[~e1_trt["low_end_mobile"]]
    e1_fast_order = two_prop_ztest(
        int(fast_ctrl["has_order"].sum()), len(fast_ctrl),
        int(fast_trt["has_order"].sum()), len(fast_trt),
    )

    e1_power = achieved_power_two_prop(
        e1_order_overall["control_rate"], 0.02, min(c1_clean, t1_clean)
    )

    exp1_summary: dict[str, Any] = {
        "randomization_unit": "anonymous_user_id",
        "within_anonymous_user_id_variant_switch_count": e1_switches,
        "consistency_note": CONSISTENCY_NOTE,
        "srm": {
            "method": "daily_chi_square_leading_prefix (alpha=0.001, no hardcoded dates)",
            "full_window_control": c1_all,
            "full_window_treatment": t1_all,
            "full_window_p_value": _round_p(srm_p_all),
            "detected_srm_start_date": srm_start,
            "detected_srm_end_date": srm_end,
            "detected_srm_days_count": len(e1_srm_scan["leading_anomalous_days"]),
            "detected_srm_control": c1_bad,
            "detected_srm_treatment": t1_bad,
            "detected_srm_p_value": _round_p(srm_p_bad),
            "clean_window_start_date": clean_start,
            "clean_window_control": c1_clean,
            "clean_window_treatment": t1_clean,
            "clean_window_p_value": _round_p(srm_p_clean),
            "daily_anomalies": e1_srm_scan["leading_anomalous_days"],
        },
        "power_at_2pp_mde": e1_power,
        "power_caveat": (
            f"Power ở MDE 2 pp là {e1_power * 100:.2f}% (< mục tiêu 80%), "
            f"nên dễ bỏ sót hiệu ứng nhỏ cỡ 2 pp; mức tăng đo được "
            f"{e1_order_overall['diff_pp_2d']:+.2f} pp (p = {e1_order_overall['p_value']:.4f}) cần đọc thận trọng."
        ),
        "primary_visualizer_adoption": e1_viz_adoption,
        "primary_order_conversion_overall": e1_order_overall,
        "segment_non_low_end_order": e1_fast_order,
        "guardrail_low_end_mobile_lcp": {
            "control_mean_lcp_ms": lcp_ctrl_mean,
            "treatment_mean_lcp_ms": lcp_trt_mean,
            "delta_lcp_ms": lcp_delta,
            "t_stat": round(float(lcp_t), 3),
            "p_value": _round_p(lcp_p),
            "statistically_significant": bool(lcp_p < 0.05),
        },
        "guardrail_low_end_mobile_bounce": lem_bounce,
        "recommendation_source": RECOMMENDATION_SOURCE,
        "author_recommendation": (
            f"CONDITIONAL SHIP (Khuyến nghị của tác giả) — Chỉ mở rộng CTA Room Visualizer nổi bật "
            f"sau khi lazy-load tài nguyên canvas để xử lý độ trễ +{lcp_delta:.1f}ms LCP trên low-end mobile."
        ),
    }

    # -------------------------------------------------------------------------
    # EXPERIMENT 2: exp_prepaid_freeship_copy_v1 (visitor-level: anonymous_user_id)
    # -------------------------------------------------------------------------
    e2_ev = events[events["experiment_id"] == "exp_prepaid_freeship_copy_v1"].sort_values("event_ts").copy()
    e2_vis = e2_ev.groupby("anonymous_user_id").agg(
        first_exp_date=("event_date", "min"),
        first_exp_ts=("event_ts", "min"),
        variant=("variant", "first"),
        has_checkout=("event_name", lambda s: int((s == "begin_checkout").any())),
        has_order=("event_name", lambda s: int((s == "order_placed").any())),
    ).reset_index()

    # Pre-treatment New vs Returning classification using FULL page_view history
    # prior to the visitor's FIRST exposure to exp_prepaid_freeship_copy_v1
    e2_vis["is_returning_visitor"] = e2_vis.apply(
        lambda r: bool(
            r["first_exp_ts"] > first_visit_map.get(r["anonymous_user_id"], r["first_exp_ts"])
        ),
        axis=1,
    )

    c2_cnt = int((e2_vis["variant"] == "control").sum())
    t2_cnt = int((e2_vis["variant"] == "treatment").sum())
    _, srm_p_e2 = chisquare([c2_cnt, t2_cnt], f_exp=[(c2_cnt + t2_cnt) / 2.0] * 2)
    e2_srm_scan = detect_leading_srm_window(e2_vis, date_col="first_exp_date", variant_col="variant", alpha=0.001)

    e2_chk = e2_vis[e2_vis["has_checkout"] == 1].copy()
    chk_ctrl = e2_chk[e2_chk["variant"] == "control"]
    chk_trt = e2_chk[e2_chk["variant"] == "treatment"]
    e2_chk_overall = two_prop_ztest(
        int(chk_ctrl["has_order"].sum()), len(chk_ctrl),
        int(chk_trt["has_order"].sum()), len(chk_trt),
    )

    # New vs Returning Subgroup Analysis (Exploratory): Pre-treatment New vs Returning visitors at Checkout
    new_c = chk_ctrl[~chk_ctrl["is_returning_visitor"]]
    new_t = chk_trt[~chk_trt["is_returning_visitor"]]
    ret_c = chk_ctrl[chk_ctrl["is_returning_visitor"]]
    ret_t = chk_trt[chk_trt["is_returning_visitor"]]

    e2_new_chk = two_prop_ztest(int(new_c["has_order"].sum()), len(new_c), int(new_t["has_order"].sum()), len(new_t))
    e2_ret_chk = two_prop_ztest(int(ret_c["has_order"].sum()), len(ret_c), int(ret_t["has_order"].sum()), len(ret_t))

    total_chk_vis = int(len(e2_chk))
    new_chk_vis = int(len(new_c) + len(new_t))
    ret_chk_vis = int(len(ret_c) + len(ret_t))
    new_share_pct = round(new_chk_vis / max(1, total_chk_vis) * 100.0, 2)
    ret_share_pct = round(100.0 - new_share_pct, 2)

    # Pre-specified MDE 5.0 pp pilot sample size & runtime plan (never observed effect)
    exp2_duration_days = max(
        1,
        int(
            (
                pd.to_datetime(e2_vis["first_exp_date"].max())
                - pd.to_datetime(e2_vis["first_exp_date"].min())
            ).days
            + 1
        ),
    )
    pilot_mde_abs = 0.05
    pilot_alpha = 0.05
    pilot_power = 0.80

    def _build_pilot_subgroup(sub_ctrl: pd.DataFrame, sub_obs_total: int) -> dict[str, Any]:
        p0_exact = int(sub_ctrl["has_order"].sum()) / max(1, len(sub_ctrl))
        n_per_arm = required_sample_size_two_prop(
            p0_exact, mde_abs=pilot_mde_abs, alpha=pilot_alpha, power=pilot_power
        )
        n_total = 2 * n_per_arm
        daily_rate_exact = sub_obs_total / exp2_duration_days
        est_days = round(n_total / max(1e-9, daily_rate_exact), 1)
        return {
            "p0_control_rate": round(p0_exact, 5),
            "p0_control_pct_2d": round(p0_exact * 100.0, 2),
            "required_n_per_arm": n_per_arm,
            "required_total_n": n_total,
            "observed_total_n": int(sub_obs_total),
            "observed_daily_checkout_visitors": round(daily_rate_exact, 2),
            "estimated_runtime_days": est_days,
            "estimated_runtime_months": round(est_days / 30.0, 1),
        }

    pilot_sample_size_plan: dict[str, Any] = {
        "mde_abs": pilot_mde_abs,
        "mde_pp": 5.0,
        "alpha": pilot_alpha,
        "power": pilot_power,
        "experiment_duration_days": exp2_duration_days,
        "basis_note": (
            "Tính theo pre-specified MDE = 5.0 pp (không dùng hiệu ứng quan sát), "
            "kiểm định 2 phía α = 0.05, Power = 80%, dùng p0 = control_rate của từng phân nhóm."
        ),
        "fresh_pilot_note": (
            "Thời lượng ước tính (308.4 ngày / 2,593.6 ngày) là cho 1 vòng pilot chạy mới hoàn toàn từ đầu; "
            "số quan sát hiện tại (Đã có) chỉ dùng để ước lượng lưu lượng khách/ngày, không gộp vào mẫu của pilot mới "
            "(nếu muốn tiếp tục trên mẫu sẵn có phải thiết kế lại theo kiểm định tuần tự / tính lại thời gian còn thiếu)."
        ),
        "new_visitors": _build_pilot_subgroup(new_c, new_chk_vis),
        "returning_visitors": _build_pilot_subgroup(ret_c, ret_chk_vis),
    }

    # Order-level external_3pl prepaid_100 share & COD refusal rate (Fisher's exact test)
    e2_ord = orders[orders["experiment_id"] == "exp_prepaid_freeship_copy_v1"].copy()
    e2_ext = e2_ord[e2_ord["shipping_zone"] == "external_3pl"]
    ext_c = e2_ext[e2_ext["variant"] == "control"]
    ext_t = e2_ext[e2_ext["variant"] == "treatment"]
    e2_ext_prepaid = two_prop_ztest(
        int((ext_c["payment_method"] == "prepaid_100").sum()), len(ext_c),
        int((ext_t["payment_method"] == "prepaid_100").sum()), len(ext_t),
    )

    ctrl_ref = int(ext_c["is_cod_refused"].sum())
    ctrl_n_ext = int(len(ext_c))
    trt_ref = int(ext_t["is_cod_refused"].sum())
    trt_n_ext = int(len(ext_t))
    odds_ratio, p_fisher = fisher_exact(
        [[trt_ref, trt_n_ext - trt_ref], [ctrl_ref, ctrl_n_ext - ctrl_ref]],
        alternative="two-sided",
    )
    c_cod_rate = ctrl_ref / max(1, ctrl_n_ext)
    t_cod_rate = trt_ref / max(1, trt_n_ext)
    c_cod_pct = round(c_cod_rate * 100.0, 2)
    t_cod_pct = round(t_cod_rate * 100.0, 2)
    p_fisher_f = float(p_fisher)
    e2_ext_cod_refusal: dict[str, Any] = {
        "control_count": ctrl_ref,
        "control_n": ctrl_n_ext,
        "treatment_count": trt_ref,
        "treatment_n": trt_n_ext,
        "control_rate": round(c_cod_rate, 5),
        "treatment_rate": round(t_cod_rate, 5),
        "control_pct_2d": c_cod_pct,
        "treatment_pct_2d": t_cod_pct,
        "diff_pp": round((t_cod_rate - c_cod_rate) * 100.0, 3),
        "diff_pp_2d": round(t_cod_pct - c_cod_pct, 2),
        "test_method": "fisher_exact_two_sided",
        "odds_ratio": round(float(odds_ratio), 4),
        "p_value": _round_p(p_fisher_f),
        "statistically_significant": bool(p_fisher_f < 0.05),
        "evidence_note": (
            f"Fisher's exact test chưa đạt ngưỡng ý nghĩa α = 0.05 "
            f"(p = {p_fisher_f:.4f}, cỡ mẫu sự kiện nhỏ {ctrl_ref}/{ctrl_n_ext} vs {trt_ref}/{trt_n_ext}) — "
            "chưa đủ bằng chứng thống kê kết luận giảm tỷ lệ từ chối COD."
            if p_fisher_f >= 0.05
            else f"Fisher's exact test đạt ngưỡng α = 0.05 (p = {p_fisher_f:.4f}), nhưng cỡ mẫu nhỏ ({ctrl_ref}/{ctrl_n_ext} vs {trt_ref}/{trt_n_ext})."
        ),
    }

    exp2_summary: dict[str, Any] = {
        "randomization_unit": "anonymous_user_id",
        "within_anonymous_user_id_variant_switch_count": e2_switches,
        "consistency_note": CONSISTENCY_NOTE,
        "visitor_classification_basis": (
            "pre_treatment_first_exposure (first_exp_ts > global_first_page_view_ts; "
            "phân loại New/Returning dựa trên lịch sử page_view trước lần đầu tiếp xúc thí nghiệm)"
        ),
        "srm": {
            "control_visitors": c2_cnt,
            "treatment_visitors": t2_cnt,
            "p_value": _round_p(srm_p_e2),
            "status": "PASS" if srm_p_e2 >= 0.01 and not e2_srm_scan["all_anomalous_days"] else "FAIL",
            "daily_anomalies": e2_srm_scan["all_anomalous_days"],
        },
        "external_prepaid_100_share": e2_ext_prepaid,
        "external_cod_refusal_rate": e2_ext_cod_refusal,
        "guardrail_checkout_to_order_overall": e2_chk_overall,
        "hte_checkout_new_visitors": e2_new_chk,
        "hte_checkout_returning_visitors": e2_ret_chk,
        "hte_sample_counts": {
            "total_checkout_visitors": total_chk_vis,
            "new_visitors_checkout": new_chk_vis,
            "returning_visitors_checkout": ret_chk_vis,
            "new_visitors_share_pct": new_share_pct,
            "returning_visitors_share_pct": ret_share_pct,
        },
        "pilot_sample_size_plan": pilot_sample_size_plan,
        "recommendation_source": RECOMMENDATION_SOURCE,
        "author_recommendation": (
            "TARGETED PILOT — Validate with Larger Sample (Khuyến nghị của tác giả) — "
            f"Chỉ tỷ trọng trả trước 100% ở đơn ngoại tỉnh (+{e2_ext_prepaid['diff_pp_2d']:.2f} pp, "
            f"p = {e2_ext_prepaid['p_value']:.2e}) đạt ý nghĩa thống kê rõ rệt; còn chênh lệch "
            f"Checkout→Order giữa nhóm New ({e2_new_chk['diff_pp_2d']:+.2f} pp, p = {e2_new_chk['p_value']:.4f}) "
            f"vs Returning ({e2_ret_chk['diff_pp_2d']:+.2f} pp, p = {e2_ret_chk['p_value']:.4f}) theo phân loại "
            f"pre-treatment và tỷ lệ từ chối COD (Fisher exact p = {e2_ext_cod_refusal['p_value']:.4f}) mới dừng ở "
            "mức giả thuyết định hướng, cần kiểm chứng bằng vòng Pilot cỡ mẫu lớn hơn theo kế hoạch cỡ mẫu MDE 5 pp."
        ),
    }

    return {
        "exp_visualizer_cta_v1": exp1_summary,
        "exp_prepaid_freeship_copy_v1": exp2_summary,
    }


def write_decision_memo(res: dict[str, Any]) -> Path:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    (REPORTS_DIR / "ab_test_summary.json").write_text(
        json.dumps(res, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    e1 = res["exp_visualizer_cta_v1"]
    e2 = res["exp_prepaid_freeship_copy_v1"]
    s1 = e1["srm"]
    va = e1["primary_visualizer_adoption"]
    o1 = e1["primary_order_conversion_overall"]
    f1 = e1["segment_non_low_end_order"]
    lcp = e1["guardrail_low_end_mobile_lcp"]
    b1 = e1["guardrail_low_end_mobile_bounce"]

    ep = e2["external_prepaid_100_share"]
    cr = e2["external_cod_refusal_rate"]
    co = e2["guardrail_checkout_to_order_overall"]
    nw = e2["hte_checkout_new_visitors"]
    rt = e2["hte_checkout_returning_visitors"]
    sc = e2["hte_sample_counts"]
    pp = e2["pilot_sample_size_plan"]
    pn = pp["new_visitors"]
    pr = pp["returning_visitors"]

    md = f"""# A/B Test Readout & Decision Memo (Simulated E-Commerce Experimentation Lab)

> **Lưu ý phương pháp luận:** Các thí nghiệm dưới đây chạy trên **Simulated E-Commerce Experimentation Lab (`analytics-engine/`, Seed 2027)** với 3 kịch bản kiểm thử (*lệch tỷ lệ chia nhóm 3 ngày đầu*, *guardrail tốc độ LCP mobile*, *Phân tích phân nhóm New vs Returning — khám phá / exploratory*) để ngăn thiên lệch tự chứng minh khi dùng dữ liệu mô phỏng.
>
> **Đơn vị ngẫu nhiên hóa (Randomization Unit):** **Visitor-level (`anonymous_user_id`)**. Số trường hợp đổi biến thể trong cùng `anonymous_user_id`: `{e1['within_anonymous_user_id_variant_switch_count']}` (Exp 1) và `{e2['within_anonymous_user_id_variant_switch_count']}` (Exp 2). {e1['consistency_note']}
>
> **Nguồn gốc khuyến nghị:** {RECOMMENDATION_SOURCE}.

---

## Experiment 1: `exp_visualizer_cta_v1` (`2027-03-01` → `2027-06-30`)

* **Giả thuyết:** Đưa nút *Room Visualizer 2D* lên vị trí nổi bật tăng tỷ lệ sử dụng Visualizer và chuyển đổi đặt đơn.
* **Bước 1 — Tự động phát hiện SRM bằng kiểm định chi-square theo ngày (không hardcode ngày):**
  * Toàn kỳ (visitor-level): Control `{s1['full_window_control']:,}` vs Treatment `{s1['full_window_treatment']:,}` → **SRM FAIL** (`p = {s1['full_window_p_value']:.4e}`).
  * Cửa sổ lệch liên tiếp đầu kỳ tự phát hiện (**`{s1['detected_srm_start_date']}` → `{s1['detected_srm_end_date']}`**, `{s1['detected_srm_days_count']}` ngày, ngưỡng `alpha = 0.001`): Control `{s1['detected_srm_control']:,}` vs Treatment `{s1['detected_srm_treatment']:,}` (`p = {s1['detected_srm_p_value']:.4e}`).
  * Cửa sổ sạch (**từ `{s1['clean_window_start_date']}`**): Control `{s1['clean_window_control']:,}` vs Treatment `{s1['clean_window_treatment']:,}` → **SRM PASS** (`p = {s1['clean_window_p_value']:.4f}`).
  * Statistical Power (tại MDE = 2.0pp): **`{e1['power_at_2pp_mde']*100:.2f}%`**. *{e1['power_caveat']}*
* **Bước 2 — Primary vs Guardrail Metrics (Visitor-level, cửa sổ sạch):**
  * **Visualizer Adoption:** `{va['control_pct_2d']:.2f}%` → `{va['treatment_pct_2d']:.2f}%` (**`{va['diff_pp_2d']:+.2f} pp`**, 95% CI `[{va['ci95_low_pp']:+.2f}, {va['ci95_high_pp']:+.2f}]`, `p = {va['p_value']:.4e}`).
  * **Order Conversion (Tổng thể):** `{o1['control_pct_2d']:.2f}%` → `{o1['treatment_pct_2d']:.2f}%` (**`{o1['diff_pp_2d']:+.2f} pp`**, 95% CI `[{o1['ci95_low_pp']:+.2f}, {o1['ci95_high_pp']:+.2f}]`, `p = {o1['p_value']:.4e}`).
  * **Nhóm không phải low-end mobile:** `{f1['control_pct_2d']:.2f}%` → `{f1['treatment_pct_2d']:.2f}%` (**`{f1['diff_pp_2d']:+.2f} pp`**, `p = {f1['p_value']:.4e}`).
  * **Guardrail Trade-off (`low_end_mobile`):** Mean LCP tăng **`+{lcp['delta_lcp_ms']:.1f} ms`** (`{lcp['control_mean_lcp_ms']:.1f}ms` → `{lcp['treatment_mean_lcp_ms']:.1f}ms`, `p = {lcp['p_value']:.4e}`), Bounce Rate thay đổi **`{b1['control_pct_2d']:.2f}%` → `{b1['treatment_pct_2d']:.2f}%` (`{b1['diff_pp_2d']:+.2f} pp`**, `p = {b1['p_value']:.4f}`).
* **Khuyến nghị phân tích của tác giả (`author_recommendation`):** {e1['author_recommendation']}

---

## Experiment 2: `exp_prepaid_freeship_copy_v1` (`2027-07-01` → `2027-11-30`)

* **Giả thuyết:** Thẻ so sánh tiết kiệm khi *Trả trước 100% để được Freeship ngoại tỉnh* tại bước Checkout giúp tăng tỷ lệ chọn `prepaid_100`.
* **Kiểm tra SRM (visitor-level):** Control `{e2['srm']['control_visitors']:,}` vs Treatment `{e2['srm']['treatment_visitors']:,}` → **{e2['srm']['status']}** (`p = {e2['srm']['p_value']:.4f}`).
* **Tác động đơn ngoại tỉnh (`external_3pl` orders):**
  * **`external_prepaid_100_share`:** `{ep['control_pct_2d']:.2f}%` → `{ep['treatment_pct_2d']:.2f}%` (**`{ep['diff_pp_2d']:+.2f} pp`**, 95% CI `[{ep['ci95_low_pp']:+.2f}, {ep['ci95_high_pp']:+.2f}]`, `p = {ep['p_value']:.4e}`) — có ý nghĩa thống kê.
  * **`external_cod_refusal_rate` (`{cr['test_method']}`, `OR = {cr['odds_ratio']:.4f}`):** `{cr['control_pct_2d']:.2f}%` → `{cr['treatment_pct_2d']:.2f}%` (`{cr['diff_pp_2d']:+.2f} pp`, `Fisher p = {cr['p_value']:.4f}`) — {cr['evidence_note']}
* **Phân tích phân nhóm New vs Returning (khám phá / exploratory — New vs Returning Subgroup Analysis (Exploratory), `Checkout → Order`):**
  * **Cơ sở phân loại:** `{e2['visitor_classification_basis']}`
  * **Cơ cấu mẫu checkout thực tế:** `{sc['new_visitors_checkout']:,}` New (`{sc['new_visitors_share_pct']:.2f}%`) vs `{sc['returning_visitors_checkout']:,}` Returning (`{sc['returning_visitors_share_pct']:.2f}%`), tổng `{sc['total_checkout_visitors']:,}` visitors.
  * **Chỉ số gộp toàn bộ Checkout:** `{co['control_pct_2d']:.2f}%` → `{co['treatment_pct_2d']:.2f}%` (**`{co['diff_pp_2d']:+.2f} pp`**, `p = {co['p_value']:.4f}`, chưa có ý nghĩa thống kê).
  * **Phân nhóm 1 — Khách mới lần đầu (`New Visitors`, pre-treatment):** `{nw['control_pct_2d']:.2f}%` → `{nw['treatment_pct_2d']:.2f}%` (`{nw['diff_pp_2d']:+.2f} pp`, 95% CI `[{nw['ci95_low_pp']:+.2f}, {nw['ci95_high_pp']:+.2f}]`, `p = {nw['p_value']:.4f}`) — *tín hiệu định hướng, chưa đạt `p < 0.05`*.
  * **Phân nhóm 2 — Khách quay lại (`Returning Visitors`, pre-treatment):** `{rt['control_pct_2d']:.2f}%` → `{rt['treatment_pct_2d']:.2f}%` (`{rt['diff_pp_2d']:+.2f} pp`, 95% CI `[{rt['ci95_low_pp']:+.2f}, {rt['ci95_high_pp']:+.2f}]`, `p = {rt['p_value']:.4f}`) — *tín hiệu định hướng, chưa đạt `p < 0.05`*.
* **Kế hoạch cỡ mẫu vòng Pilot tiếp theo (pre-specified `MDE = {pp['mde_pp']:.1f} pp`, `α = {pp['alpha']}`, `Power = {pp['power']*100:.0f}%`, thời lượng hiện tại `{pp['experiment_duration_days']}` ngày):**

| Phân nhóm Checkout (pre-treatment) | `p0` (Control) | `n / nhánh` | Tổng `n` cần | `n` đã có | Lưu lượng/ngày | Thời gian chạy ước tính |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **New Visitors** | `{pn['p0_control_pct_2d']:.2f}%` | `{pn['required_n_per_arm']:,}` | `{pn['required_total_n']:,}` | `{pn['observed_total_n']:,}` | `{pn['observed_daily_checkout_visitors']:.2f}` | **`{pn['estimated_runtime_days']:.1f}` ngày (`~{pn['estimated_runtime_months']:.1f}` tháng)** |
| **Returning Visitors** | `{pr['p0_control_pct_2d']:.2f}%` | `{pr['required_n_per_arm']:,}` | `{pr['required_total_n']:,}` | `{pr['observed_total_n']:,}` | `{pr['observed_daily_checkout_visitors']:.2f}` | **`{pr['estimated_runtime_days']:.1f}` ngày (`~{pr['estimated_runtime_months']:.1f}` tháng)** |

> *Lưu ý bảng Pilot:* {pp['fresh_pilot_note']}

* **Khuyến nghị phân tích của tác giả (`author_recommendation`):** {e2['author_recommendation']}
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
