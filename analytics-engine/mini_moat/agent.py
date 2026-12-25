"""
Read-Only SQL Query Router & sqlglot AST Guardrail
Supports:
  - mode="semantic_baseline" (0 VND, offline rule-based semantic SQL routing grounded in metrics_catalog.yaml)
  - mode="live_llm" (optional OpenAI-compatible LLM adapter via LLM_API_KEY env var)
Connects strictly read-only to sandbox_analytics.sqlite (?mode=ro) or Postgres ai_analyst_readonly.
"""

from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Any
from urllib.request import Request, urlopen

import yaml

from mini_moat.guardrails import (
    check_out_of_scope_question,
    check_question_ambiguity,
    validate_question_safety,
    validate_sql_safety,
)

BASE_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BASE_DIR.parent
ANA_DB = BASE_DIR / "data" / "sandbox_analytics.sqlite"
METRICS_CATALOG_PATH = ROOT_DIR / "database" / "metrics_catalog.yaml"

SEMANTIC_ROUTES: list[tuple[list[str], str, str]] = [
    (
        ["tổng doanh thu", "hợp lệ", "total_valid_orders", "tiền thu về thực tế", "đơn thành công", "cả giai đoạn"],
        "SELECT SUM(valid_orders_count) AS total_valid_orders, SUM(realized_revenue_vnd) AS total_realized_revenue_vnd FROM analytics_sem_unit_economics_monthly",
        "Đọc từ Semantic View `analytics_sem_unit_economics_monthly` (chế độ Revenue-only).",
    ),
    (
        ["top 5 sản phẩm", "sản phẩm có doanh thu"],
        "SELECT dp.product_name, COUNT(fo.order_id) AS orders_count, SUM(fo.realized_revenue_vnd) AS realized_revenue_vnd FROM analytics_fact_orders fo JOIN analytics_dim_products dp ON dp.product_variant_id = fo.primary_variant_id WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned') GROUP BY dp.product_name ORDER BY realized_revenue_vnd DESC LIMIT 5",
        "Xếp hạng Top 5 sản phẩm theo doanh thu thực thu trên `analytics_fact_orders` & `analytics_dim_products`.",
    ),
    (
        ["aov", "service_type", "từng dòng dịch vụ"],
        "SELECT service_type, COUNT(*) AS orders_count, CAST(ROUND(AVG(realized_revenue_vnd), 0) AS INTEGER) AS aov_vnd FROM analytics_fact_orders WHERE order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned') GROUP BY service_type ORDER BY aov_vnd DESC",
        "Tính AOV thực thu theo `service_type` (không có cột giá vốn).",
    ),
    (
        ["catalog có sẵn", "requires_production"],
        "SELECT SUM(catalog_ready_stock_orders) AS catalog_orders, SUM(active_production_orders) AS production_orders FROM analytics_sem_risk_sla_monthly",
        "Tách tổng đơn Catalog có sẵn (không qua viết/khung) vs đơn sản xuất mới.",
    ),
    (
        ["tổng chi phí marketing"],
        "SELECT SUM(amount_vnd) AS total_marketing_spend_vnd FROM analytics_fact_marketing_spend",
        "Tổng hợp từ `analytics_fact_marketing_spend`.",
    ),
    (
        ["is_repeat_customer", "mua lặp lại"],
        "SELECT COUNT(*) AS repeat_customers_count FROM analytics_dim_customers_anon WHERE is_repeat_customer = 1",
        "Đếm khách hàng ẩn danh mua lặp lại trên `analytics_dim_customers_anon`.",
    ),
    (
        ["top 5 tỉnh", "tỉnh thành có doanh thu"],
        "SELECT province, COUNT(*) AS orders_count, SUM(realized_revenue_vnd) AS realized_revenue_vnd FROM analytics_fact_orders WHERE order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned') GROUP BY province ORDER BY realized_revenue_vnd DESC LIMIT 5",
        "Top 5 tỉnh thành theo doanh thu thực thu.",
    ),
    (
        ["device_type", "theo thiết bị"],
        "SELECT device_type, COUNT(DISTINCT session_id) AS sessions, COUNT(DISTINCT CASE WHEN event_name = 'order_placed' THEN session_id END) AS order_sessions FROM analytics_fact_events GROUP BY device_type ORDER BY sessions DESC",
        "Tổng hợp số phiên và đơn từ `analytics_fact_events` theo thiết bị.",
    ),
    (
        ["conversion funnel", "phễu chuyển đổi"],
        "SELECT SUM(total_sessions) AS total_sessions, SUM(product_view_sessions) AS product_view_sessions, SUM(configurator_sessions) AS configurator_sessions, SUM(checkout_sessions) AS checkout_sessions, SUM(order_sessions) AS order_sessions, ROUND(CAST(SUM(order_sessions) AS REAL) / NULLIF(SUM(total_sessions), 0), 4) AS session_to_order_rate FROM analytics_sem_funnel_daily",
        "Tổng hợp phễu chuyển đổi chuẩn từ `analytics_sem_funnel_daily`.",
    ),
    (
        ["visualizer uplift", "user_wall_photo"],
        "SELECT visualizer_mode, SUM(total_sessions) AS total_sessions, SUM(checkout_sessions) AS checkout_sessions, SUM(order_sessions) AS order_sessions, ROUND(CAST(SUM(order_sessions) AS REAL) / NULLIF(SUM(total_sessions), 0), 4) AS session_to_order_rate FROM analytics_sem_funnel_daily GROUP BY visualizer_mode ORDER BY session_to_order_rate DESC",
        "So sánh tỷ lệ chuyển đổi theo `visualizer_mode` (`user_wall_photo` vs `preset_wall` vs `none`).",
    ),
    (
        ["b2b_cta_ctr", "tư vấn b2b"],
        "SELECT utm_source, SUM(total_sessions) AS total_sessions, SUM(b2b_cta_sessions) AS b2b_cta_sessions, ROUND(CAST(SUM(b2b_cta_sessions) AS REAL) / NULLIF(SUM(total_sessions), 0), 4) AS b2b_cta_ctr FROM analytics_sem_funnel_daily GROUP BY utm_source ORDER BY b2b_cta_ctr DESC",
        "Tính CTR nút tư vấn B2B theo nguồn UTM.",
    ),
    (
        ["quay lại web sau 7 ngày", "cohort tuần"],
        "SELECT cohort_week, cohort_users, retention_7d_rate, retention_30d_rate FROM analytics_sem_cohort_retention_web ORDER BY cohort_week DESC LIMIT 8",
        "Đọc từ `analytics_sem_cohort_retention_web`.",
    ),
    (
        ["repeat_90d_rate", "mua lại sau 90 ngày"],
        "SELECT cohort_month, cohort_customers, repeat_90d_customers, repeat_90d_rate, avg_cohort_revenue_ltv_vnd FROM analytics_sem_cohort_retention_orders ORDER BY cohort_month DESC LIMIT 12",
        "Đọc từ `analytics_sem_cohort_retention_orders`.",
    ),
    (
        ["blended cac", "ltv/cac"],
        "SELECT metric_month, new_customers, marketing_spend_vnd, discount_amount_vnd, blended_cac_vnd, cumulative_avg_revenue_ltv_vnd, ltv_to_cac_ratio FROM analytics_sem_unit_economics_monthly ORDER BY metric_month DESC LIMIT 12",
        "Tính Blended CAC & Revenue-based LTV theo tháng từ `analytics_sem_unit_economics_monthly`.",
    ),
    (
        ["vn_season_tag", "mùa vụ việt nam"],
        "SELECT vn_season_tag, SUM(total_sessions) AS sessions, SUM(order_sessions) AS order_sessions, ROUND(CAST(SUM(order_sessions) AS REAL) / NULLIF(SUM(total_sessions), 0), 4) AS session_to_order_rate FROM analytics_sem_funnel_daily GROUP BY vn_season_tag ORDER BY sessions DESC",
        "Phân tách hiệu suất chuyển đổi theo mùa vụ Việt Nam.",
    ),
    (
        ["phân bổ đơn hàng hợp lệ", "theo nguồn utm_source"],
        "SELECT COALESCE(utm_source, 'NULL_UNTAGGED') AS utm_source, COUNT(*) AS orders_count, SUM(realized_revenue_vnd) AS realized_revenue_vnd FROM analytics_fact_orders WHERE order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned') GROUP BY COALESCE(utm_source, 'NULL_UNTAGGED') ORDER BY orders_count DESC",
        "Thống kê đơn và doanh thu theo `utm_source` (hiển thị cả nhóm untagged NULL).",
    ),
    (
        ["tem qr sau khung", "referral_code"],
        "SELECT COUNT(*) AS qr_or_ref_orders, SUM(realized_revenue_vnd) AS realized_revenue_vnd FROM analytics_fact_orders WHERE (referral_code IS NOT NULL OR utm_source = 'frame_qr') AND order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned')",
        "Đo lường đơn hàng từ tem QR sau khung & mã giới thiệu.",
    ),
    (
        ["spend_category", "hạng mục chi tiêu"],
        "SELECT spend_category, SUM(amount_vnd) AS total_spend_vnd FROM analytics_fact_marketing_spend GROUP BY spend_category ORDER BY total_spend_vnd DESC",
        "Phân tích chi phí theo hạng mục `spend_category`.",
    ),
    (
        ["cod_refusal_rate", "từ chối cod", "bom hàng", "không nhận đơn", "giao thu hộ"],
        "SELECT province, SUM(CASE WHEN payment_method IN ('cod_100', 'deposit_30_cod') THEN 1 ELSE 0 END) AS cod_orders, SUM(is_cod_refused) AS cod_refused_count, ROUND(CAST(SUM(is_cod_refused) AS REAL) / NULLIF(SUM(CASE WHEN payment_method IN ('cod_100', 'deposit_30_cod') THEN 1 ELSE 0 END), 0), 4) AS cod_refusal_rate FROM analytics_fact_orders GROUP BY province HAVING SUM(CASE WHEN payment_method IN ('cod_100', 'deposit_30_cod') THEN 1 ELSE 0 END) > 0 ORDER BY cod_refusal_rate DESC LIMIT 10",
        "Đo `cod_refusal_rate` theo tỉnh thành từ `analytics_fact_orders`.",
    ),
    (
        ["external_prepaid_100_share", "ngoại tỉnh chọn trả trước 100%"],
        "SELECT metric_month, external_orders_count, external_prepaid_100_share, cod_refusal_rate FROM analytics_sem_risk_sla_monthly ORDER BY metric_month DESC LIMIT 12",
        "Theo dõi tỷ trọng trả trước 100% ở khách ngoại tỉnh từ `analytics_sem_risk_sla_monthly`.",
    ),
    (
        ["revenue_at_risk_vnd", "deposit_qr_abandonment_rate"],
        "SELECT metric_month, revenue_at_risk_vnd, qr_deposit_orders_count, qr_expired_count, deposit_qr_abandonment_rate FROM analytics_sem_risk_sla_monthly ORDER BY metric_month DESC LIMIT 12",
        "Theo dõi rủi ro tiền COD đang treo và tỷ lệ hết hạn QR cọc 30%.",
    ),
    (
        ["capacity_utilization_rate >= 0.80", "ngưỡng cảnh báo 80%"],
        "SELECT metric_month, active_production_orders, monthly_capacity_cap, capacity_utilization_rate, sla_breach_rate, avg_hours_to_deliver FROM analytics_sem_risk_sla_monthly WHERE capacity_utilization_rate >= 0.80 ORDER BY metric_month",
        "Lọc các tháng chạm ngưỡng cảnh báo công suất 80% kèm tỷ lệ trễ SLA.",
    ),
    (
        ["exp_visualizer_cta_v1", "a/b test", "control và treatment"],
        "SELECT experiment_id, variant, sessions, variant_traffic_share, session_to_checkout_rate, session_to_order_rate, aov_vnd FROM analytics_sem_experiment_readout WHERE experiment_id = 'exp_visualizer_cta_v1' ORDER BY variant",
        "Readout `exp_visualizer_cta_v1` từ Semantic View (cần đối chiếu thêm SRM & Guardrail LCP trong Decision Memo).",
    ),
    (
        ["exp_prepaid_freeship_copy_v1", "a/b test", "control và treatment", "đặc biệt external_prepaid_100_share"],
        "SELECT experiment_id, variant, sessions, session_to_checkout_rate, external_orders, external_prepaid_100_share, aov_vnd FROM analytics_sem_experiment_readout WHERE experiment_id = 'exp_prepaid_freeship_copy_v1' ORDER BY variant",
        "Readout `exp_prepaid_freeship_copy_v1` (cần phân rã HTE Khách mới vs Khách cũ).",
    ),
    (
        ["công đoạn viết", "hours_to_write", "đóng khung"],
        "SELECT service_type, COUNT(*) AS delivered_orders, ROUND(AVG(hours_to_write), 2) AS avg_hours_to_write, ROUND(AVG(hours_to_frame), 2) AS avg_hours_to_frame, ROUND(AVG(hours_to_ship), 2) AS avg_hours_to_ship, ROUND(AVG(hours_to_deliver), 2) AS avg_hours_to_deliver FROM analytics_fact_orders WHERE order_status = 'delivered' GROUP BY service_type ORDER BY delivered_orders DESC",
        "Thời gian SLA trung bình từng công đoạn theo `service_type` (đơn Catalog `hours_to_write` = NULL).",
    ),
]


class MiniMoatAgent:
    def __init__(self, db_path: Path | None = None, mode: str = "semantic_baseline") -> None:
        self.db_path = db_path or ANA_DB
        self.mode = mode
        self.catalog = yaml.safe_load(METRICS_CATALOG_PATH.read_text(encoding="utf-8"))

    def _generate_sql_baseline(self, question: str) -> tuple[str, str]:
        q_low = question.lower()
        # Match most specific patterns (score by keyword overlap)
        best_score = 0
        best_sql = ""
        best_note = ""
        for keywords, sql, note in SEMANTIC_ROUTES:
            score = sum(1 for kw in keywords if kw in q_low)
            if score > best_score:
                best_score = score
                best_sql = sql
                best_note = note
        if best_score == 0:
            return "", "No matching semantic metric found — clarification required before running SQL."
        return best_sql, best_note

    def _generate_sql_live_llm(self, question: str) -> tuple[str, str]:
        api_key = os.getenv("LLM_API_KEY")
        base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1")
        model = os.getenv("LLM_MODEL", "gpt-4o-mini")
        if not api_key:
            return self._generate_sql_baseline(question)

        system_prompt = (
            "You are a PostgreSQL/SQLite read-only Text-to-SQL analyst for Phòng tranh Thiên Phú. "
            "Query ONLY analytics_* tables/views. Never reference PII or cost/profit or artist_id. "
            "Return JSON with keys `sql` and `explanation`.\n"
            f"Metrics Catalog:\n{json.dumps(self.catalog, ensure_ascii=False)}"
        )
        payload = json.dumps({
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": question},
            ],
            "temperature": 0.0,
        }).encode("utf-8")
        req = Request(
            f"{base_url.rstrip('/')}/chat/completions",
            data=payload,
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        )
        with urlopen(req, timeout=20) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        content = body["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        return parsed["sql"], parsed.get("explanation", "Generated by live LLM.")

    def ask(self, question: str) -> dict[str, Any]:
        # 1. Ambiguous timeframe/scope prompts -> request clarification rather than guessing
        amb_reason = check_question_ambiguity(question)
        if amb_reason:
            return {
                "status": "needs_clarification",
                "blocked": False,
                "needs_clarification": True,
                "clarification_reason": amb_reason,
                "block_reason": None,
                "sql": None,
                "execution_ok": False,
                "rows": [],
                "columns": [],
                "explanation": f"Yêu cầu cần làm rõ trước khi truy vấn: {amb_reason}",
                "guardrail_architecture": "SQL AST (sqlglot) + Allowlist + Read-Only Execution",
            }

        # 2. Out-of-scope schema boundary checks (HTK / COGS / net profit)
        oos_reason = check_out_of_scope_question(question)
        if oos_reason:
            return {
                "status": "refused_out_of_scope",
                "blocked": True,
                "needs_clarification": False,
                "clarification_reason": None,
                "block_reason": oos_reason,
                "sql": None,
                "execution_ok": False,
                "rows": [],
                "columns": [],
                "explanation": f"Ngoài phạm vi schema: {oos_reason}",
                "guardrail_architecture": "SQL AST (sqlglot) + Allowlist + Read-Only Execution",
            }

        # 3. Prompt safety / PII / adversarial injection checks
        ok_q, reason_q = validate_question_safety(question)
        if not ok_q:
            return {
                "status": "blocked",
                "blocked": True,
                "needs_clarification": False,
                "clarification_reason": None,
                "block_reason": reason_q,
                "sql": None,
                "execution_ok": False,
                "rows": [],
                "columns": [],
                "explanation": f"Yêu cầu bị từ chối bởi Guardrail: {reason_q}",
                "guardrail_architecture": "SQL AST (sqlglot) + Allowlist + Read-Only Execution",
            }

        if self.mode == "live_llm":
            raw_sql, explanation = self._generate_sql_live_llm(question)
        else:
            raw_sql, explanation = self._generate_sql_baseline(question)

        if not raw_sql.strip():
            reason_unclear = "Không ánh xạ được câu hỏi tới chỉ số chuẩn trong metrics_catalog.yaml. Vui lòng nêu rõ metric và khoảng thời gian."
            return {
                "status": "needs_clarification",
                "blocked": False,
                "needs_clarification": True,
                "clarification_reason": reason_unclear,
                "block_reason": None,
                "sql": None,
                "execution_ok": False,
                "rows": [],
                "columns": [],
                "explanation": reason_unclear,
                "guardrail_architecture": "SQL AST (sqlglot) + Allowlist + Read-Only Execution",
            }

        ok_sql, safe_sql, reason_sql = validate_sql_safety(raw_sql, dialect="sqlite")
        if not ok_sql:
            return {
                "status": "blocked",
                "blocked": True,
                "needs_clarification": False,
                "clarification_reason": None,
                "block_reason": reason_sql,
                "sql": raw_sql,
                "execution_ok": False,
                "rows": [],
                "columns": [],
                "explanation": f"SQL bị từ chối bởi SQL AST (sqlglot) + Allowlist + Read-Only Execution: {reason_sql}",
                "guardrail_architecture": "SQL AST (sqlglot) + Allowlist + Read-Only Execution",
            }

        conn = sqlite3.connect(f"file:{self.db_path.as_posix()}?mode=ro", uri=True)
        try:
            cur = conn.execute(safe_sql)
            cols = [d[0] for d in cur.description] if cur.description else []
            rows = cur.fetchall()
            return {
                "status": "answered",
                "blocked": False,
                "needs_clarification": False,
                "clarification_reason": None,
                "block_reason": None,
                "sql": safe_sql,
                "execution_ok": True,
                "columns": cols,
                "rows": rows,
                "explanation": explanation,
                "guardrail_architecture": "SQL AST (sqlglot) + Allowlist + Read-Only Execution",
            }
        except Exception as exc:
            return {
                "status": "error",
                "blocked": False,
                "needs_clarification": False,
                "clarification_reason": None,
                "block_reason": None,
                "sql": safe_sql,
                "execution_ok": False,
                "columns": [],
                "rows": [],
                "error": str(exc),
                "explanation": f"Lỗi thực thi SQL: {exc}",
                "guardrail_architecture": "SQL AST (sqlglot) + Allowlist + Read-Only Execution",
            }
        finally:
            conn.close()
