-- ============================================================================
-- load_generated.sql (PostgreSQL 16 Sandbox Bulk Loader)
-- Loads simulated e-commerce sandbox CSVs (Seed 2027) cleanly into tables created by 01..02
-- using OVERRIDING SYSTEM VALUE + Power-Scaling 5x (cap=120, warn=96).
-- ============================================================================

BEGIN;

-- Apply Sandbox Power-Scaling 5x without altering 02_seed_catalog_v1.sql
UPDATE public.store_settings
SET monthly_capacity_cap = 120,
    capacity_warning_threshold = 96
WHERE id = 1;

-- Clear any prior sandbox run
TRUNCATE TABLE
  public.pii_cleanup_logs,
  public.web_events,
  public.marketing_spend,
  public.payments,
  public.order_status_logs,
  public.order_items,
  public.orders,
  public.customers,
  public.admin_users
RESTART IDENTITY CASCADE;

CREATE TEMP TABLE stg_admin_users (LIKE public.admin_users INCLUDING ALL);
\copy stg_admin_users (id, auth_user_id, email, full_name, role, is_active, mfa_enabled) FROM '/data/generated/admin_users.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.admin_users (id, auth_user_id, email, full_name, role, is_active, mfa_enabled)
OVERRIDING SYSTEM VALUE
SELECT id, auth_user_id::uuid, email, full_name, role, is_active, mfa_enabled FROM stg_admin_users;

CREATE TEMP TABLE stg_customers (LIKE public.customers INCLUDING ALL);
\copy stg_customers (id, phone_normalized, full_name, email, province, district, address_detail, first_seen_at, first_utm_source, first_utm_medium, first_utm_campaign, cancel_count, cod_refusal_count) FROM '/data/generated/customers.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.customers (id, phone_normalized, full_name, email, province, district, address_detail, first_seen_at, first_utm_source, first_utm_medium, first_utm_campaign, cancel_count, cod_refusal_count)
OVERRIDING SYSTEM VALUE
SELECT id, phone_normalized, full_name, email, province, district, address_detail, first_seen_at, first_utm_source, first_utm_medium, first_utm_campaign, cancel_count, cod_refusal_count FROM stg_customers;

CREATE TEMP TABLE stg_orders (
  id bigint, order_code text, tracking_token uuid, customer_id bigint, service_type text,
  is_custom_size boolean, order_status text, payment_method text, checkout_mode text,
  shipping_zone text, shipping_province text, shipping_district text, shipping_address_detail text,
  gross_amount_vnd bigint, discount_amount_vnd bigint, shipping_fee_charged_vnd bigint,
  deposit_required_vnd bigint, deposit_paid_vnd bigint, cod_amount_vnd bigint, refund_amount_vnd bigint,
  custom_text_request text, blindbox_brief_json jsonb, blindbox_photo_object_key text,
  consent_timestamp timestamptz, consent_policy_version text, policy_accepted_at timestamptz,
  blindbox_photo_deleted_at timestamptz, process_video_object_key text, delivery_proof_object_key text,
  room_visualizer_used boolean, visualizer_mode text, experiment_id text, variant text,
  utm_source text, utm_medium text, utm_campaign text, referral_code text,
  confirmed_at timestamptz, confirmed_by_user_id bigint, sla_due_at timestamptz,
  delivered_at timestamptz, cancel_reason text, dispute_flag boolean, consultation_notes text,
  created_at timestamptz, updated_at timestamptz
);
\copy stg_orders FROM '/data/generated/orders.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.orders (
  id, order_code, tracking_token, customer_id, service_type,
  is_custom_size, order_status, payment_method, checkout_mode,
  shipping_zone, shipping_province, shipping_district, shipping_address_detail,
  gross_amount_vnd, discount_amount_vnd, shipping_fee_charged_vnd,
  deposit_required_vnd, deposit_paid_vnd, cod_amount_vnd, refund_amount_vnd,
  custom_text_request, blindbox_brief_json, blindbox_photo_object_key,
  consent_timestamp, consent_policy_version, policy_accepted_at,
  blindbox_photo_deleted_at, process_video_object_key, delivery_proof_object_key,
  room_visualizer_used, visualizer_mode, experiment_id, variant,
  utm_source, utm_medium, utm_campaign, referral_code,
  confirmed_at, confirmed_by_user_id, sla_due_at,
  delivered_at, cancel_reason, dispute_flag, consultation_notes,
  created_at, updated_at
) OVERRIDING SYSTEM VALUE
SELECT * FROM stg_orders;

CREATE TEMP TABLE stg_order_items (
  id bigint, order_id bigint, product_id bigint, product_variant_id bigint, quantity integer,
  unit_price_vnd bigint, item_service_type text, orientation text, ink_color text,
  custom_text_content text, dedication_note text, custom_width_cm numeric(6,2),
  custom_height_cm numeric(6,2), custom_frame_style text, custom_frame_color text,
  custom_material text, created_at timestamptz
);
\copy stg_order_items FROM '/data/generated/order_items.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.order_items (
  id, order_id, product_id, product_variant_id, quantity,
  unit_price_vnd, item_service_type, orientation, ink_color,
  custom_text_content, dedication_note, custom_width_cm,
  custom_height_cm, custom_frame_style, custom_frame_color,
  custom_material, created_at
) OVERRIDING SYSTEM VALUE
SELECT * FROM stg_order_items;

CREATE TEMP TABLE stg_order_status_logs (
  id bigint, order_id bigint, from_status text, to_status text,
  changed_at timestamptz, updated_by_user_id bigint, note text
);
\copy stg_order_status_logs FROM '/data/generated/order_status_logs.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.order_status_logs (id, order_id, from_status, to_status, changed_at, updated_by_user_id, note)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_order_status_logs;

CREATE TEMP TABLE stg_payments (
  id bigint, order_id bigint, provider text, payment_stage text,
  amount_vnd bigint, status text, provider_tx_id text, qr_expires_at timestamptz,
  paid_at timestamptz, raw_webhook_verified boolean
);
\copy stg_payments FROM '/data/generated/payments.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.payments (id, order_id, provider, payment_stage, amount_vnd, status, provider_tx_id, qr_expires_at, paid_at, raw_webhook_verified)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_payments;

CREATE TEMP TABLE stg_marketing_spend (
  id bigint, spend_date date, channel_utm_source text, channel_utm_medium text,
  campaign_name text, spend_category text, amount_vnd bigint, note text, created_by_user_id bigint
);
\copy stg_marketing_spend FROM '/data/generated/marketing_spend.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.marketing_spend (id, spend_date, channel_utm_source, channel_utm_medium, campaign_name, spend_category, amount_vnd, note, created_by_user_id)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_marketing_spend;

CREATE TEMP TABLE stg_web_events (
  id bigint, event_uuid uuid, session_id text, anonymous_user_id text, event_ts timestamptz,
  event_name text, product_id bigint, service_type text, visualizer_mode text,
  experiment_id text, variant text, device_type text, referrer_domain text,
  utm_source text, utm_medium text, utm_campaign text, properties jsonb
);
\copy stg_web_events FROM '/data/generated/web_events.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.web_events (
  id, event_uuid, session_id, anonymous_user_id, event_ts,
  event_name, product_id, service_type, visualizer_mode,
  experiment_id, variant, device_type, referrer_domain,
  utm_source, utm_medium, utm_campaign, properties
) OVERRIDING SYSTEM VALUE
SELECT * FROM stg_web_events;

CREATE TEMP TABLE stg_pii_cleanup_logs (
  id bigint, order_id_hash text, cleanup_layer text, retention_days smallint,
  deleted_at timestamptz, status text, error_message text
);
\copy stg_pii_cleanup_logs FROM '/data/generated/pii_cleanup_logs.csv' WITH (FORMAT csv, HEADER true)
INSERT INTO public.pii_cleanup_logs (id, order_id_hash, cleanup_layer, retention_days, deleted_at, status, error_message)
OVERRIDING SYSTEM VALUE
SELECT * FROM stg_pii_cleanup_logs;

SELECT setval(pg_get_serial_sequence('public.admin_users', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.admin_users));
SELECT setval(pg_get_serial_sequence('public.customers', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.customers));
SELECT setval(pg_get_serial_sequence('public.orders', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.orders));
SELECT setval(pg_get_serial_sequence('public.order_items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.order_items));
SELECT setval(pg_get_serial_sequence('public.order_status_logs', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.order_status_logs));
SELECT setval(pg_get_serial_sequence('public.payments', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.payments));
SELECT setval(pg_get_serial_sequence('public.marketing_spend', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.marketing_spend));
SELECT setval(pg_get_serial_sequence('public.web_events', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.web_events));
SELECT setval(pg_get_serial_sequence('public.pii_cleanup_logs', 'id'), (SELECT COALESCE(MAX(id), 1) FROM public.pii_cleanup_logs));

COMMIT;
