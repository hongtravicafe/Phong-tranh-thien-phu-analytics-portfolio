-- ============================================================================
-- 03_analytics_star_schema.sql
-- Star Schema ẩn danh hóa PII trong schema analytics (Single Source of Truth)
-- Quy tắc tuyệt đối:
--   - KHÔNG chứa Họ tên, SĐT, Email, Địa chỉ chi tiết, Link ảnh chân dung.
--   - customer_key = SHA-256 salted (không thể suy ngược ra SĐT).
--   - KHÔNG có cột phân tách nghệ nhân và KHÔNG có giá vốn.
--   - Quy đổi ngày theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
-- ============================================================================

BEGIN;

-- 1. Dimension: Khách hàng ẩn danh (0 PII)
CREATE OR REPLACE VIEW analytics.dim_customers_anon AS
SELECT
  private.hash_customer_key(c.id) AS customer_key,
  (c.first_seen_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS first_seen_date,
  MIN((o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)
    FILTER (WHERE o.order_status NOT IN ('cancelled', 'pending_consultation')) AS first_order_date,
  c.first_utm_source,
  c.first_utm_medium,
  c.first_utm_campaign,
  c.province,
  c.district,
  COUNT(o.id) FILTER (WHERE o.order_status NOT IN ('cancelled', 'pending_consultation'))::integer AS total_valid_orders,
  (COUNT(o.id) FILTER (WHERE o.order_status NOT IN ('cancelled', 'pending_consultation')) > 1) AS is_repeat_customer,
  c.cancel_count,
  c.cod_refusal_count
FROM public.customers c
LEFT JOIN public.orders o ON o.customer_id = c.id
GROUP BY
  c.id,
  c.first_seen_at,
  c.first_utm_source,
  c.first_utm_medium,
  c.first_utm_campaign,
  c.province,
  c.district,
  c.cancel_count,
  c.cod_refusal_count;

-- 2. Dimension: Sản phẩm & Biến thể (Chỉ lưu Giá bán)
CREATE OR REPLACE VIEW analytics.dim_products AS
SELECT
  pv.id AS product_variant_id,
  pv.sku,
  p.id AS product_id,
  p.slug AS product_slug,
  p.product_name,
  p.service_type,
  p.occasion_category,
  pv.size_code,
  pv.width_cm,
  pv.height_cm,
  pv.material,
  pv.frame_color,
  pv.frame_style,
  pv.is_framed,
  pv.allow_external_shipping,
  pv.selling_price_vnd,
  pv.stock_qty,
  (p.is_active AND pv.is_active) AS is_active
FROM public.product_variants pv
JOIN public.products p ON p.id = pv.product_id;

-- 3. Fact: Đơn hàng, Doanh thu, Rủi ro & SLA từng khâu (SLA chuẩn 2-4 ngày = 48-96h)
CREATE OR REPLACE VIEW analytics.fact_orders AS
WITH stage_times AS (
  SELECT
    l.order_id,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'confirmed_awaiting_payment') AS t_confirmed,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'deposit_paid')               AS t_deposit_paid,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'writing_started')            AS t_writing_started,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'video_uploaded')             AS t_video_uploaded,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'framed')                     AS t_framed,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'ready_to_ship')              AS t_ready_to_ship,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'shipped')                    AS t_shipped,
    MIN(l.changed_at) FILTER (WHERE l.to_status = 'delivered')                  AS t_delivered
  FROM public.order_status_logs l
  GROUP BY l.order_id
),
item_summary AS (
  SELECT
    oi.order_id,
    SUM(oi.quantity)::integer AS total_items_qty,
    MIN(oi.product_id) AS primary_product_id,
    MIN(oi.product_variant_id) AS primary_variant_id
  FROM public.order_items oi
  GROUP BY oi.order_id
)
SELECT
  o.id AS order_id,
  o.order_code,
  private.hash_customer_key(o.customer_id) AS customer_key,
  to_char(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD')::integer AS order_date_key,
  o.created_at AS order_ts,
  o.service_type,
  o.is_custom_size,
  (o.service_type <> 'catalog') AS requires_production,
  its.primary_product_id,
  its.primary_variant_id,
  COALESCE(its.total_items_qty, 0) AS total_items_qty,
  o.payment_method,
  o.checkout_mode,
  o.shipping_zone,
  o.shipping_province AS province,
  o.shipping_district AS district,
  o.room_visualizer_used,
  o.visualizer_mode,
  (o.consent_timestamp IS NOT NULL) AS has_pii_consent,
  (o.blindbox_photo_object_key IS NULL AND o.blindbox_photo_deleted_at IS NOT NULL) AS is_blindbox_photo_purged,
  o.experiment_id,
  o.variant,
  o.utm_source,
  o.utm_medium,
  o.utm_campaign,
  o.referral_code,

  -- Doanh thu (Revenue-only VND)
  o.gross_amount_vnd,
  o.discount_amount_vnd,
  o.shipping_fee_charged_vnd,
  o.net_revenue_vnd,
  CASE
    WHEN o.order_status NOT IN ('cancelled', 'pending_consultation', 'cod_refused', 'returned')
      THEN GREATEST(0::bigint, o.net_revenue_vnd - o.refund_amount_vnd)
    ELSE 0::bigint
  END AS realized_revenue_vnd,
  o.deposit_required_vnd,
  o.deposit_paid_vnd,
  o.cod_amount_vnd,
  o.refund_amount_vnd,

  -- Trạng thái & Rủi ro
  o.order_status,
  o.cancel_reason,
  o.dispute_flag,
  (o.order_status = 'cod_refused' OR o.cancel_reason = 'cod_refused') AS is_cod_refused,
  (o.cancel_reason = 'qr_deposit_expired') AS is_qr_deposit_expired,

  -- SLA chi tiết từng công đoạn (tính bằng giờ; đơn Catalog có sẵn bỏ qua viết & đóng khung)
  ROUND(EXTRACT(EPOCH FROM (COALESCE(o.confirmed_at, st.t_confirmed) - o.created_at)) / 3600.0, 2) AS hours_to_confirm,
  ROUND(EXTRACT(EPOCH FROM (st.t_deposit_paid - COALESCE(o.confirmed_at, st.t_confirmed, o.created_at))) / 3600.0, 2) AS hours_to_deposit,
  CASE
    WHEN o.service_type = 'catalog' THEN NULL
    ELSE ROUND(EXTRACT(EPOCH FROM (COALESCE(st.t_video_uploaded, st.t_framed) - st.t_writing_started)) / 3600.0, 2)
  END AS hours_to_write,
  CASE
    WHEN o.service_type = 'catalog' OR st.t_video_uploaded IS NULL THEN NULL
    ELSE ROUND(EXTRACT(EPOCH FROM (st.t_framed - st.t_video_uploaded)) / 3600.0, 2)
  END AS hours_to_frame,
  ROUND(EXTRACT(EPOCH FROM (
    st.t_shipped - COALESCE(st.t_ready_to_ship, st.t_framed, st.t_deposit_paid, o.confirmed_at, st.t_confirmed, o.created_at)
  )) / 3600.0, 2) AS hours_to_ship,
  ROUND(EXTRACT(EPOCH FROM (
    COALESCE(o.delivered_at, st.t_delivered) - COALESCE(st.t_deposit_paid, o.confirmed_at, st.t_confirmed, o.created_at)
  )) / 3600.0, 2) AS hours_to_deliver,

  cfg.sla_target_hours,
  CASE
    WHEN o.order_status IN ('cancelled', 'pending_consultation') THEN false
    WHEN o.sla_due_at IS NOT NULL AND COALESCE(o.delivered_at, st.t_delivered, now()) > o.sla_due_at THEN true
    WHEN o.sla_due_at IS NULL AND COALESCE(o.delivered_at, st.t_delivered, now()) >
      (COALESCE(st.t_deposit_paid, o.confirmed_at, o.created_at) + make_interval(hours => cfg.sla_target_hours))
      THEN true
    ELSE false
  END AS is_sla_breached
FROM public.orders o
CROSS JOIN (SELECT sla_target_hours FROM public.store_settings WHERE id = 1) cfg
LEFT JOIN stage_times st ON st.order_id = o.id
LEFT JOIN item_summary its ON its.order_id = o.id;

-- 4. Fact: Sự kiện hành vi Web & Experimentation
CREATE OR REPLACE VIEW analytics.fact_events AS
SELECT
  e.id AS event_id,
  e.event_uuid,
  e.session_id,
  e.anonymous_user_id,
  to_char(e.event_ts AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD')::integer AS event_date_key,
  e.event_ts,
  e.event_name,
  e.product_id,
  e.service_type,
  e.visualizer_mode,
  e.experiment_id,
  e.variant,
  e.device_type,
  e.referrer_domain,
  e.utm_source,
  e.utm_medium,
  e.utm_campaign
FROM public.web_events e;

-- 5. Fact: Chi phí Marketing (phục vụ tính Blended CAC)
CREATE OR REPLACE VIEW analytics.fact_marketing_spend AS
SELECT
  m.id AS spend_id,
  to_char(m.spend_date, 'YYYYMMDD')::integer AS spend_date_key,
  m.spend_date,
  m.channel_utm_source,
  m.channel_utm_medium,
  m.campaign_name,
  m.spend_category,
  m.amount_vnd
FROM public.marketing_spend m;

COMMIT;
