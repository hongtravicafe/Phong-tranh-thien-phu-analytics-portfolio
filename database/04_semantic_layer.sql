-- ============================================================================
-- 04_semantic_layer.sql
-- Semantic / Metrics Layer (Single Source of Truth)
-- Mọi Dashboard, Python ETL Automation và Mini-MOAT Text-to-SQL AI Agent
-- đều đọc trực tiếp từ bộ Views chuẩn hóa này để đảm bảo 1 định nghĩa thống nhất.
-- ============================================================================

BEGIN;

-- 1. Conversion Funnel hằng ngày (hỗ trợ tách theo visualizer_mode & A/B test)
CREATE OR REPLACE VIEW analytics.sem_funnel_daily AS
WITH session_summary AS (
  SELECT
    fe.session_id,
    MIN(fe.event_date_key) AS session_date_key,
    COALESCE(MAX(fe.utm_source), 'direct') AS utm_source,
    COALESCE(MAX(fe.utm_medium), 'none') AS utm_medium,
    COALESCE(
      MAX(fe.visualizer_mode) FILTER (WHERE fe.visualizer_mode = 'user_wall_photo'),
      MAX(fe.visualizer_mode),
      'none'
    ) AS visualizer_mode,
    COALESCE(MAX(fe.experiment_id), 'none') AS experiment_id,
    COALESCE(MAX(fe.variant), 'none') AS variant,
    BOOL_OR(fe.event_name = 'product_view') AS has_product_view,
    BOOL_OR(fe.event_name = 'configurator_step') AS has_configurator_step,
    BOOL_OR(fe.event_name = 'room_visualizer_used') AS has_room_visualizer,
    BOOL_OR(fe.event_name = 'begin_checkout') AS has_begin_checkout,
    BOOL_OR(fe.event_name = 'cta_b2b_consult_click') AS has_b2b_cta_click,
    BOOL_OR(fe.event_name = 'order_placed') AS has_order_placed
  FROM analytics.fact_events fe
  GROUP BY fe.session_id
)
SELECT
  d.full_date AS event_date,
  d.vn_season_tag,
  s.utm_source,
  s.utm_medium,
  s.visualizer_mode,
  s.experiment_id,
  s.variant,
  COUNT(*)::integer AS total_sessions,
  COUNT(*) FILTER (WHERE s.has_product_view)::integer AS product_view_sessions,
  COUNT(*) FILTER (WHERE s.has_configurator_step)::integer AS configurator_sessions,
  COUNT(*) FILTER (WHERE s.has_room_visualizer)::integer AS visualizer_sessions,
  COUNT(*) FILTER (WHERE s.has_begin_checkout)::integer AS checkout_sessions,
  COUNT(*) FILTER (WHERE s.has_order_placed)::integer AS order_sessions,
  COUNT(*) FILTER (WHERE s.has_b2b_cta_click)::integer AS b2b_cta_sessions,
  ROUND(COUNT(*) FILTER (WHERE s.has_configurator_step)::numeric / NULLIF(COUNT(*) FILTER (WHERE s.has_product_view), 0), 4) AS view_to_config_rate,
  ROUND(COUNT(*) FILTER (WHERE s.has_begin_checkout)::numeric / NULLIF(COUNT(*) FILTER (WHERE s.has_configurator_step), 0), 4) AS config_to_checkout_rate,
  ROUND(COUNT(*) FILTER (WHERE s.has_order_placed)::numeric / NULLIF(COUNT(*) FILTER (WHERE s.has_begin_checkout), 0), 4) AS checkout_to_order_rate,
  ROUND(COUNT(*) FILTER (WHERE s.has_order_placed)::numeric / NULLIF(COUNT(*), 0), 4) AS session_to_order_rate,
  ROUND(COUNT(*) FILTER (WHERE s.has_b2b_cta_click)::numeric / NULLIF(COUNT(*), 0), 4) AS b2b_cta_ctr
FROM session_summary s
JOIN analytics.dim_date d ON d.date_key = s.session_date_key
GROUP BY
  d.full_date,
  d.vn_season_tag,
  s.utm_source,
  s.utm_medium,
  s.visualizer_mode,
  s.experiment_id,
  s.variant;

-- 2a. Cohort Retention Lớp 1: 7d / 30d Web Return Retention (theo tuần trên web_events)
CREATE OR REPLACE VIEW analytics.sem_cohort_retention_web AS
WITH user_weeks AS (
  SELECT
    fe.anonymous_user_id,
    date_trunc('week', MIN(fe.event_ts AT TIME ZONE 'Asia/Ho_Chi_Minh'))::date AS cohort_week,
    MIN((fe.event_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS first_visit_date
  FROM analytics.fact_events fe
  GROUP BY fe.anonymous_user_id
),
user_returns AS (
  SELECT
    uw.anonymous_user_id,
    uw.cohort_week,
    BOOL_OR(
      (fe.event_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date > uw.first_visit_date
      AND (fe.event_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= uw.first_visit_date + 7
    ) AS returned_7d,
    BOOL_OR(
      (fe.event_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date > uw.first_visit_date
      AND (fe.event_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= uw.first_visit_date + 30
    ) AS returned_30d
  FROM user_weeks uw
  JOIN analytics.fact_events fe ON fe.anonymous_user_id = uw.anonymous_user_id
  GROUP BY uw.anonymous_user_id, uw.cohort_week
)
SELECT
  cohort_week,
  COUNT(*)::integer AS cohort_users,
  COUNT(*) FILTER (WHERE returned_7d)::integer AS retained_7d_users,
  COUNT(*) FILTER (WHERE returned_30d)::integer AS retained_30d_users,
  ROUND(COUNT(*) FILTER (WHERE returned_7d)::numeric / NULLIF(COUNT(*), 0), 4) AS retention_7d_rate,
  ROUND(COUNT(*) FILTER (WHERE returned_30d)::numeric / NULLIF(COUNT(*), 0), 4) AS retention_30d_rate
FROM user_returns
GROUP BY cohort_week
ORDER BY cohort_week DESC;

-- 2b. Cohort Retention Lớp 2: 30d / 90d / 180d Repeat Purchase, QR Referral & Revenue LTV
CREATE OR REPLACE VIEW analytics.sem_cohort_retention_orders AS
WITH valid_orders AS (
  SELECT
    fo.customer_key,
    fo.order_id,
    (fo.order_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS order_date,
    date_trunc('month', fo.order_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS order_month,
    fo.realized_revenue_vnd,
    fo.referral_code,
    fo.utm_source
  FROM analytics.fact_orders fo
  WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned')
),
customer_first AS (
  SELECT
    customer_key,
    MIN(order_date) AS first_order_date,
    MIN(order_month) AS cohort_month
  FROM valid_orders
  GROUP BY customer_key
),
customer_metrics AS (
  SELECT
    cf.customer_key,
    cf.cohort_month,
    BOOL_OR(vo.order_date > cf.first_order_date AND vo.order_date <= cf.first_order_date + 30)  AS repeat_30d,
    BOOL_OR(vo.order_date > cf.first_order_date AND vo.order_date <= cf.first_order_date + 90)  AS repeat_90d,
    BOOL_OR(vo.order_date > cf.first_order_date AND vo.order_date <= cf.first_order_date + 180) AS repeat_180d,
    COUNT(*) FILTER (WHERE vo.referral_code IS NOT NULL OR vo.utm_source = 'frame_qr')::integer AS qr_referral_orders,
    SUM(vo.realized_revenue_vnd)::bigint AS cumulative_revenue_vnd
  FROM customer_first cf
  JOIN valid_orders vo ON vo.customer_key = cf.customer_key
  GROUP BY cf.customer_key, cf.cohort_month
)
SELECT
  cohort_month,
  COUNT(*)::integer AS cohort_customers,
  COUNT(*) FILTER (WHERE repeat_30d)::integer  AS repeat_30d_customers,
  COUNT(*) FILTER (WHERE repeat_90d)::integer  AS repeat_90d_customers,
  COUNT(*) FILTER (WHERE repeat_180d)::integer AS repeat_180d_customers,
  ROUND(COUNT(*) FILTER (WHERE repeat_30d)::numeric  / NULLIF(COUNT(*), 0), 4) AS repeat_30d_rate,
  ROUND(COUNT(*) FILTER (WHERE repeat_90d)::numeric  / NULLIF(COUNT(*), 0), 4) AS repeat_90d_rate,
  ROUND(COUNT(*) FILTER (WHERE repeat_180d)::numeric / NULLIF(COUNT(*), 0), 4) AS repeat_180d_rate,
  SUM(qr_referral_orders)::integer AS total_qr_referral_orders,
  SUM(cumulative_revenue_vnd)::bigint AS cohort_total_revenue_vnd,
  ROUND(AVG(cumulative_revenue_vnd), 0)::bigint AS avg_cohort_revenue_ltv_vnd
FROM customer_metrics
GROUP BY cohort_month
ORDER BY cohort_month DESC;

-- 3. Unit Economics hằng tháng (Doanh thu thuần, AOV, Blended CAC, Revenue LTV)
CREATE OR REPLACE VIEW analytics.sem_unit_economics_monthly AS
WITH valid_orders AS (
  SELECT
    fo.*,
    date_trunc('month', fo.order_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS order_month
  FROM analytics.fact_orders fo
  WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused')
),
first_order_month AS (
  SELECT
    customer_key,
    MIN(order_month) AS first_month
  FROM valid_orders
  GROUP BY customer_key
),
monthly_orders AS (
  SELECT
    vo.order_month,
    COUNT(*)::integer AS valid_orders_count,
    COUNT(DISTINCT vo.customer_key)::integer AS active_customers,
    COUNT(DISTINCT vo.customer_key) FILTER (WHERE fom.first_month = vo.order_month)::integer AS new_customers,
    SUM(vo.gross_amount_vnd)::bigint AS gross_revenue_vnd,
    SUM(vo.discount_amount_vnd)::bigint AS discount_amount_vnd,
    SUM(vo.net_revenue_vnd)::bigint AS net_revenue_vnd,
    SUM(vo.refund_amount_vnd)::bigint AS refund_amount_vnd,
    SUM(vo.realized_revenue_vnd)::bigint AS realized_revenue_vnd
  FROM valid_orders vo
  JOIN first_order_month fom ON fom.customer_key = vo.customer_key
  GROUP BY vo.order_month
),
monthly_spend AS (
  SELECT
    date_trunc('month', fms.spend_date)::date AS spend_month,
    SUM(fms.amount_vnd)::bigint AS marketing_spend_vnd
  FROM analytics.fact_marketing_spend fms
  GROUP BY date_trunc('month', fms.spend_date)::date
),
global_ltv AS (
  SELECT ROUND(AVG(cust_rev), 0)::bigint AS cumulative_avg_revenue_ltv_vnd
  FROM (
    SELECT customer_key, SUM(realized_revenue_vnd) AS cust_rev
    FROM valid_orders
    GROUP BY customer_key
  ) t
)
SELECT
  COALESCE(mo.order_month, ms.spend_month) AS metric_month,
  COALESCE(mo.valid_orders_count, 0) AS valid_orders_count,
  COALESCE(mo.active_customers, 0) AS active_customers,
  COALESCE(mo.new_customers, 0) AS new_customers,
  COALESCE(mo.gross_revenue_vnd, 0) AS gross_revenue_vnd,
  COALESCE(mo.discount_amount_vnd, 0) AS discount_amount_vnd,
  COALESCE(mo.net_revenue_vnd, 0) AS net_revenue_vnd,
  COALESCE(mo.refund_amount_vnd, 0) AS refund_amount_vnd,
  COALESCE(mo.realized_revenue_vnd, 0) AS realized_revenue_vnd,
  ROUND(COALESCE(mo.realized_revenue_vnd, 0)::numeric / NULLIF(mo.valid_orders_count, 0), 0)::bigint AS aov_vnd,
  COALESCE(ms.marketing_spend_vnd, 0) AS marketing_spend_vnd,
  ROUND(
    (COALESCE(ms.marketing_spend_vnd, 0) + COALESCE(mo.discount_amount_vnd, 0))::numeric
    / NULLIF(mo.new_customers, 0),
    0
  )::bigint AS blended_cac_vnd,
  gl.cumulative_avg_revenue_ltv_vnd,
  ROUND(
    gl.cumulative_avg_revenue_ltv_vnd::numeric / NULLIF(
      (COALESCE(ms.marketing_spend_vnd, 0) + COALESCE(mo.discount_amount_vnd, 0))::numeric / NULLIF(mo.new_customers, 0),
      0
    ),
    2
  ) AS ltv_to_cac_ratio
FROM monthly_orders mo
FULL OUTER JOIN monthly_spend ms ON ms.spend_month = mo.order_month
CROSS JOIN global_ltv gl
ORDER BY metric_month DESC;

-- 4. Risk & SLA hàng tháng (Trần công suất 25 đơn/tháng & SLA 2-4 ngày = 96h)
CREATE OR REPLACE VIEW analytics.sem_risk_sla_monthly AS
SELECT
  date_trunc('month', d.full_date)::date AS metric_month,
  COUNT(fo.order_id)::integer AS total_orders,
  COUNT(fo.order_id) FILTER (
    WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation')
      AND fo.service_type = 'catalog'
  )::integer AS catalog_ready_stock_orders,
  COUNT(fo.order_id) FILTER (
    WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation')
      AND fo.requires_production
  )::integer AS active_production_orders,
  cfg.monthly_capacity_cap,
  ROUND(
    COUNT(fo.order_id) FILTER (
      WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation')
        AND fo.requires_production
    )::numeric
    / NULLIF(cfg.monthly_capacity_cap, 0),
    4
  ) AS capacity_utilization_rate,

  -- COD & Deposit QR Risk
  COUNT(fo.order_id) FILTER (WHERE fo.payment_method IN ('cod_100', 'deposit_30_cod'))::integer AS cod_orders_count,
  COUNT(fo.order_id) FILTER (WHERE fo.is_cod_refused)::integer AS cod_refused_count,
  ROUND(
    COUNT(fo.order_id) FILTER (WHERE fo.is_cod_refused)::numeric
    / NULLIF(COUNT(fo.order_id) FILTER (WHERE fo.payment_method IN ('cod_100', 'deposit_30_cod')), 0),
    4
  ) AS cod_refusal_rate,

  COUNT(fo.order_id) FILTER (WHERE fo.payment_method IN ('prepaid_100', 'deposit_30_cod'))::integer AS qr_deposit_orders_count,
  COUNT(fo.order_id) FILTER (WHERE fo.is_qr_deposit_expired)::integer AS qr_expired_count,
  ROUND(
    COUNT(fo.order_id) FILTER (WHERE fo.is_qr_deposit_expired)::numeric
    / NULLIF(COUNT(fo.order_id) FILTER (WHERE fo.payment_method IN ('prepaid_100', 'deposit_30_cod')), 0),
    4
  ) AS deposit_qr_abandonment_rate,

  -- Hiệu quả chuyển dịch Freeship ngoại tỉnh (Prepaid 100%)
  COUNT(fo.order_id) FILTER (WHERE fo.shipping_zone = 'external_3pl')::integer AS external_orders_count,
  ROUND(
    COUNT(fo.order_id) FILTER (WHERE fo.shipping_zone = 'external_3pl' AND fo.payment_method = 'prepaid_100')::numeric
    / NULLIF(COUNT(fo.order_id) FILTER (WHERE fo.shipping_zone = 'external_3pl'), 0),
    4
  ) AS external_prepaid_100_share,

  -- Revenue at Risk (COD đang treo trên đơn chưa giao xong)
  COALESCE(
    SUM(fo.cod_amount_vnd) FILTER (
      WHERE fo.order_status IN ('confirmed_awaiting_payment', 'deposit_paid', 'writing_started', 'video_uploaded', 'framed', 'ready_to_ship', 'shipped')
    ),
    0
  )::bigint AS revenue_at_risk_vnd,

  -- Refund & Blind-box Dispute
  ROUND(
    COUNT(fo.order_id) FILTER (WHERE fo.refund_amount_vnd > 0)::numeric
    / NULLIF(COUNT(fo.order_id) FILTER (WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation')), 0),
    4
  ) AS refund_rate,
  ROUND(
    COUNT(fo.order_id) FILTER (WHERE fo.service_type = 'blindbox_reading' AND fo.dispute_flag)::numeric
    / NULLIF(COUNT(fo.order_id) FILTER (WHERE fo.service_type = 'blindbox_reading'), 0),
    4
  ) AS blindbox_dispute_rate,

  -- SLA Timing & Breach Rate (mục tiêu 2-4 ngày = <= 96 giờ)
  ROUND(AVG(fo.hours_to_deliver) FILTER (WHERE fo.order_status = 'delivered'), 2) AS avg_hours_to_deliver,
  ROUND(
    COUNT(fo.order_id) FILTER (WHERE fo.is_sla_breached)::numeric
    / NULLIF(COUNT(fo.order_id) FILTER (WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation')), 0),
    4
  ) AS sla_breach_rate
FROM analytics.fact_orders fo
JOIN analytics.dim_date d ON d.date_key = fo.order_date_key
CROSS JOIN (SELECT monthly_capacity_cap FROM public.store_settings WHERE id = 1) cfg
GROUP BY date_trunc('month', d.full_date)::date, cfg.monthly_capacity_cap
ORDER BY metric_month DESC;

-- 5. A/B Testing Readout (SRM Check + Primary & Guardrail Metrics)
CREATE OR REPLACE VIEW analytics.sem_experiment_readout AS
WITH exp_sessions AS (
  SELECT
    fe.experiment_id,
    fe.variant,
    COUNT(DISTINCT fe.session_id)::integer AS sessions,
    COUNT(DISTINCT fe.session_id) FILTER (WHERE fe.event_name = 'begin_checkout')::integer AS checkout_sessions,
    COUNT(DISTINCT fe.session_id) FILTER (WHERE fe.event_name = 'order_placed')::integer AS event_order_sessions
  FROM analytics.fact_events fe
  WHERE fe.experiment_id IS NOT NULL AND fe.variant IS NOT NULL
  GROUP BY fe.experiment_id, fe.variant
),
exp_orders AS (
  SELECT
    fo.experiment_id,
    fo.variant,
    COUNT(*)::integer AS orders_created,
    COUNT(*) FILTER (WHERE fo.order_status NOT IN ('cancelled', 'pending_consultation', 'confirmed_awaiting_payment'))::integer AS deposit_or_paid_orders,
    COUNT(*) FILTER (WHERE fo.shipping_zone = 'external_3pl')::integer AS external_orders,
    COUNT(*) FILTER (WHERE fo.shipping_zone = 'external_3pl' AND fo.payment_method = 'prepaid_100')::integer AS external_prepaid_100_orders,
    ROUND(AVG(fo.realized_revenue_vnd) FILTER (WHERE fo.realized_revenue_vnd > 0), 0)::bigint AS aov_vnd
  FROM analytics.fact_orders fo
  WHERE fo.experiment_id IS NOT NULL AND fo.variant IS NOT NULL
  GROUP BY fo.experiment_id, fo.variant
)
SELECT
  es.experiment_id,
  es.variant,
  es.sessions,
  ROUND(
    es.sessions::numeric / NULLIF(SUM(es.sessions) OVER (PARTITION BY es.experiment_id), 0),
    4
  ) AS variant_traffic_share,
  es.checkout_sessions,
  ROUND(es.checkout_sessions::numeric / NULLIF(es.sessions, 0), 4) AS session_to_checkout_rate,
  es.event_order_sessions,
  ROUND(es.event_order_sessions::numeric / NULLIF(es.sessions, 0), 4) AS session_to_order_rate,
  COALESCE(eo.orders_created, 0) AS orders_created,
  COALESCE(eo.deposit_or_paid_orders, 0) AS deposit_or_paid_orders,
  ROUND(COALESCE(eo.deposit_or_paid_orders, 0)::numeric / NULLIF(eo.orders_created, 0), 4) AS order_deposit_paid_rate,
  COALESCE(eo.external_orders, 0) AS external_orders,
  ROUND(COALESCE(eo.external_prepaid_100_orders, 0)::numeric / NULLIF(eo.external_orders, 0), 4) AS external_prepaid_100_share,
  COALESCE(eo.aov_vnd, 0) AS aov_vnd
FROM exp_sessions es
LEFT JOIN exp_orders eo
  ON eo.experiment_id = es.experiment_id
 AND eo.variant = es.variant
ORDER BY es.experiment_id, es.variant;

COMMIT;
