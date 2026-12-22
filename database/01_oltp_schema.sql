-- ============================================================================
-- 01_oltp_schema.sql
-- Phòng tranh thư pháp Thiên Phú — PostgreSQL 15+ OLTP Schema & PII Vault
-- Tương thích cả Supabase PostgreSQL và PostgreSQL thuần trên VPS Việt Nam.
-- Nguyên tắc đã chốt:
--   1. Chỉ 1 nghệ nhân chính — KHÔNG có cột phân tách theo nghệ nhân.
--   2. Chế độ Doanh thu (Revenue-only) — KHÔNG lưu giá vốn hay biên lợi nhuận.
--   3. Bảo mật PII & ảnh chân dung Blind-box ngay từ Ngày 1 (consent_timestamp
--      bắt buộc + hàm hash salted cho Star Schema analytics.*).
--   4. SLA hoàn thiện chuẩn: 2 - 4 ngày (48 - 96 giờ).
-- ============================================================================

BEGIN;

-- 1. Extensions & Schemas
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS private;
CREATE SCHEMA IF NOT EXISTS analytics;

-- 2. Private Salt Vault & PII Hashing Function (đọc bởi Views trong schema analytics)
CREATE TABLE IF NOT EXISTS private.app_secrets (
  secret_key  text PRIMARY KEY,
  secret_val  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Tự sinh salt ngẫu nhiên 256-bit nếu chưa có (hoạt động trên cả Supabase & Postgres thuần)
DO $$
BEGIN
  PERFORM set_config('search_path', 'extensions, public, pg_temp', true);
  INSERT INTO private.app_secrets (secret_key, secret_val)
  VALUES ('pii_hash_salt', encode(gen_random_bytes(32), 'hex'))
  ON CONFLICT (secret_key) DO NOTHING;
END $$;

-- Hàm hash deterministic customer_id -> customer_key (dùng cho Star Schema ẩn danh)
CREATE OR REPLACE FUNCTION private.hash_customer_key(p_customer_id bigint)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = extensions, public, pg_temp
AS $$
  SELECT encode(
    digest(
      convert_to(
        p_customer_id::text || ':' || (
          SELECT secret_val
          FROM private.app_secrets
          WHERE secret_key = 'pii_hash_salt'
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

-- Trigger helper cập nhật cột updated_at tự động
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. BẢNG CẤU HÌNH & NHÂN SỰ (1 Owner + 2 Staff ngang hàng)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.store_settings (
  id                              smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand_name                      text NOT NULL DEFAULT 'Phòng tranh thư pháp Thiên Phú',
  monthly_capacity_cap            integer NOT NULL DEFAULT 25 CHECK (monthly_capacity_cap > 0),
  capacity_warning_threshold      integer NOT NULL DEFAULT 20 CHECK (capacity_warning_threshold > 0),
  hcm_freeship_threshold_vnd      bigint NOT NULL DEFAULT 200000 CHECK (hcm_freeship_threshold_vnd >= 0),
  hcm_flat_shipping_fee_vnd       bigint NOT NULL DEFAULT 30000 CHECK (hcm_flat_shipping_fee_vnd >= 0),
  deposit_rate_pct                smallint NOT NULL DEFAULT 30 CHECK (deposit_rate_pct BETWEEN 1 AND 100),
  sla_min_days                    smallint NOT NULL DEFAULT 2 CHECK (sla_min_days > 0),
  sla_max_days                    smallint NOT NULL DEFAULT 4 CHECK (sla_max_days >= sla_min_days),
  sla_target_hours                integer NOT NULL DEFAULT 96 CHECK (sla_target_hours > 0),
  blindbox_photo_retention_days   smallint NOT NULL DEFAULT 30 CHECK (blindbox_photo_retention_days BETWEEN 15 AND 60),
  r2_lifecycle_failsafe_days      smallint NOT NULL DEFAULT 60 CHECK (r2_lifecycle_failsafe_days >= 30),
  updated_at                      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  auth_user_id uuid UNIQUE,
  email        text NOT NULL UNIQUE,
  full_name    text NOT NULL,
  role         text NOT NULL CHECK (role IN ('owner', 'staff')),
  is_active    boolean NOT NULL DEFAULT true,
  mfa_enabled  boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. BẢNG KHÁCH HÀNG (Chuẩn hóa theo SĐT cho Guest Checkout)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.customers (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_normalized    text NOT NULL UNIQUE,
  full_name           text NOT NULL,
  email               text,
  province            text NOT NULL DEFAULT 'TP. Hồ Chí Minh',
  district            text NOT NULL DEFAULT '',
  address_detail      text NOT NULL DEFAULT '',
  first_seen_at       timestamptz NOT NULL DEFAULT now(),
  first_utm_source    text,
  first_utm_medium    text,
  first_utm_campaign  text,
  cancel_count        integer NOT NULL DEFAULT 0 CHECK (cancel_count >= 0),
  cod_refusal_count   integer NOT NULL DEFAULT 0 CHECK (cod_refusal_count >= 0),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. BẢNG SẢN PHẨM & BIẾN THỂ (Chỉ lưu Giá bán niêm yết)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.products (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug                text NOT NULL UNIQUE,
  product_name        text NOT NULL,
  service_type        text NOT NULL CHECK (service_type IN ('catalog', 'custom_text', 'blindbox_reading', 'b2b_bulk')),
  occasion_category   text NOT NULL CHECK (occasion_category IN ('tan_gia', 'khai_truong', 'trang_tri', 'su_kien_b2b', 'tri_an', 'khac')),
  description         text,
  primary_image_url   text,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id                        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku                       text NOT NULL UNIQUE,
  product_id                bigint NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  size_code                 text NOT NULL CHECK (size_code IN ('S', 'M', 'L', 'XL', 'LIEN_GIAY', 'TRUC_BOI', 'CUSTOM', 'ITEM')),
  width_cm                  numeric(6, 2) CHECK (width_cm IS NULL OR width_cm > 0),
  height_cm                 numeric(6, 2) CHECK (height_cm IS NULL OR height_cm > 0),
  material                  text NOT NULL CHECK (material IN ('giay_bo_thuong', 'giay_bo_nhu', 'giay_xuyen_chi', 'lien_giay', 'truc_boi_vai', 'go_chu_tieu', 'da', 'custom')),
  frame_color               text NOT NULL DEFAULT 'none' CHECK (frame_color IN ('vang', 'den', 'trang', 'none', 'custom')),
  frame_style               text NOT NULL CHECK (frame_style IN ('classic_ornate', 'modern_wood', 'double_frame', 'unframed', 'custom')),
  is_framed                 boolean NOT NULL DEFAULT true,
  allow_external_shipping   boolean NOT NULL DEFAULT true,
  selling_price_vnd         bigint NOT NULL CHECK (selling_price_vnd >= 0),
  stock_qty                 integer CHECK (stock_qty IS NULL OR stock_qty >= 0), -- NULL = viết mới (không giới hạn tồn kho); >= 0 = tồn kho Catalog có sẵn
  is_active                 boolean NOT NULL DEFAULT true,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 6. ĐƠN HÀNG, CHI TIẾT ĐƠN, LOG TRẠNG THÁI & THANH TOÁN VIETQR
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.orders (
  id                           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_code                   text NOT NULL UNIQUE,
  tracking_token               uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  customer_id                  bigint NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  service_type                 text NOT NULL CHECK (service_type IN ('catalog', 'custom_text', 'blindbox_reading', 'b2b_bulk')),
  is_custom_size               boolean NOT NULL DEFAULT false,
  order_status                 text NOT NULL CHECK (order_status IN (
    'pending_consultation',
    'confirmed_awaiting_payment',
    'deposit_paid',
    'writing_started',
    'video_uploaded',
    'framed',
    'ready_to_ship',
    'shipped',
    'delivered',
    'cancelled',
    'cod_refused',
    'returned'
  )),
  payment_method               text NOT NULL CHECK (payment_method IN ('prepaid_100', 'deposit_30_cod', 'cod_100', 'b2b_invoice_transfer')),
  checkout_mode                text NOT NULL DEFAULT 'zalo_assisted' CHECK (checkout_mode IN ('zalo_assisted', 'auto_vietqr')),
  shipping_zone                text NOT NULL CHECK (shipping_zone IN ('hcm_internal', 'external_3pl', 'store_pickup')),
  shipping_province            text NOT NULL,
  shipping_district            text NOT NULL DEFAULT '',
  shipping_address_detail      text NOT NULL DEFAULT '',

  -- Tài chính (Revenue-only VND)
  gross_amount_vnd             bigint NOT NULL DEFAULT 0 CHECK (gross_amount_vnd >= 0),
  discount_amount_vnd          bigint NOT NULL DEFAULT 0 CHECK (discount_amount_vnd >= 0),
  shipping_fee_charged_vnd     bigint NOT NULL DEFAULT 0 CHECK (shipping_fee_charged_vnd >= 0),
  net_revenue_vnd              bigint GENERATED ALWAYS AS (GREATEST(0, gross_amount_vnd - discount_amount_vnd)) STORED,
  deposit_required_vnd         bigint NOT NULL DEFAULT 0 CHECK (deposit_required_vnd >= 0),
  deposit_paid_vnd             bigint NOT NULL DEFAULT 0 CHECK (deposit_paid_vnd >= 0),
  cod_amount_vnd               bigint NOT NULL DEFAULT 0 CHECK (cod_amount_vnd >= 0),
  refund_amount_vnd            bigint NOT NULL DEFAULT 0 CHECK (refund_amount_vnd >= 0),

  -- Cá nhân hóa & Blind-box + Consent + Media (Cloudflare R2 private object keys)
  custom_text_request          text,
  blindbox_brief_json          jsonb,
  blindbox_photo_object_key    text,
  consent_timestamp            timestamptz,
  consent_policy_version       text,
  policy_accepted_at           timestamptz,
  blindbox_photo_deleted_at    timestamptz,
  process_video_object_key     text,
  delivery_proof_object_key    text,

  -- Product Analytics & Experimentation
  room_visualizer_used         boolean NOT NULL DEFAULT false,
  visualizer_mode              text NOT NULL DEFAULT 'none' CHECK (visualizer_mode IN ('user_wall_photo', 'preset_wall', 'none')),
  experiment_id                text,
  variant                      text CHECK (variant IS NULL OR variant IN ('control', 'treatment')),
  utm_source                   text,
  utm_medium                   text,
  utm_campaign                 text,
  referral_code                text,

  -- SLA (2-4 ngày = 48-96 giờ) & Risk Tracking
  confirmed_at                 timestamptz,
  confirmed_by_user_id         bigint REFERENCES public.admin_users(id) ON DELETE SET NULL,
  sla_due_at                   timestamptz,
  delivered_at                 timestamptz,
  cancel_reason                text CHECK (cancel_reason IS NULL OR cancel_reason IN (
    'qr_deposit_expired',
    'customer_cancelled_before_write',
    'customer_cancelled_after_write',
    'consultation_no_response',
    'cod_refused',
    'shipping_damaged',
    'other'
  )),
  dispute_flag                 boolean NOT NULL DEFAULT false,
  consultation_notes           text,

  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now(),

  -- Bắt buộc phải có consent_timestamp nếu khách upload ảnh chân dung Blind-box
  CONSTRAINT chk_orders_blindbox_consent
    CHECK (blindbox_photo_object_key IS NULL OR consent_timestamp IS NOT NULL),
  -- Bắt buộc đủ cặp (experiment_id, variant) nếu đơn tham gia A/B test
  CONSTRAINT chk_orders_experiment_pair
    CHECK ((experiment_id IS NULL AND variant IS NULL) OR (experiment_id IS NOT NULL AND variant IS NOT NULL)),
  -- Đơn Catalog là tranh/vật phẩm có sẵn: bỏ qua khâu viết, quay video & đóng khung
  CONSTRAINT chk_orders_catalog_no_production
    CHECK (
      service_type <> 'catalog'
      OR (
        order_status NOT IN ('writing_started', 'video_uploaded', 'framed')
        AND process_video_object_key IS NULL
      )
    )
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id             bigint NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id           bigint NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_variant_id   bigint NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity             integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_vnd       bigint NOT NULL CHECK (unit_price_vnd >= 0),
  line_total_vnd       bigint GENERATED ALWAYS AS (quantity * unit_price_vnd) STORED,

  -- Hỗ trợ giỏ hàng hỗn hợp & chuyển đơn Catalog hết hàng sang đặt viết lại (custom_text)
  item_service_type    text NOT NULL DEFAULT 'catalog' CHECK (item_service_type IN ('catalog', 'custom_text', 'blindbox_reading', 'b2b_bulk')),
  orientation          text CHECK (orientation IS NULL OR orientation IN ('vertical', 'horizontal', 'artist_choice')),
  ink_color            text NOT NULL DEFAULT 'default_red_main_black_sub' CHECK (ink_color IN ('default_red_main_black_sub', 'black', 'gold', 'red')),
  custom_text_content  text,
  dedication_note      text,

  -- Cột điền khi nhân viên/admin chốt giá đơn Tự lựa chọn kích thước hoặc B2B
  custom_width_cm      numeric(6, 2) CHECK (custom_width_cm IS NULL OR custom_width_cm > 0),
  custom_height_cm     numeric(6, 2) CHECK (custom_height_cm IS NULL OR custom_height_cm > 0),
  custom_frame_style   text,
  custom_frame_color   text,
  custom_material      text,

  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_status_logs (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id            bigint NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status         text,
  to_status           text NOT NULL,
  changed_at          timestamptz NOT NULL DEFAULT now(),
  updated_by_user_id  bigint REFERENCES public.admin_users(id) ON DELETE SET NULL,
  note                text
);

CREATE TABLE IF NOT EXISTS public.payments (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id              bigint NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider              text NOT NULL CHECK (provider IN ('sepay', 'payos', 'manual_mb_bank', 'cod_cash')),
  payment_stage         text NOT NULL CHECK (payment_stage IN ('deposit', 'final_payment', 'full_prepaid', 'cod_collected', 'refund')),
  amount_vnd            bigint NOT NULL CHECK (amount_vnd >= 0),
  status                text NOT NULL CHECK (status IN ('pending_qr', 'paid', 'expired', 'failed', 'refunded')),
  provider_tx_id        text UNIQUE,
  qr_expires_at         timestamptz,
  paid_at               timestamptz,
  raw_webhook_verified  boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 7. CHI PHÍ MARKETING (Tính Blended CAC), WEB EVENTS & AUDIT XÓA PII
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.marketing_spend (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  spend_date          date NOT NULL,
  channel_utm_source  text NOT NULL,
  channel_utm_medium  text NOT NULL DEFAULT 'organic',
  campaign_name       text NOT NULL DEFAULT 'general',
  spend_category      text NOT NULL CHECK (spend_category IN ('qr_sticker_print', 'referral_reward', 'seeding_ctv', 'paid_ads', 'packaging_promo', 'other')),
  amount_vnd          bigint NOT NULL CHECK (amount_vnd >= 0),
  note                text,
  created_by_user_id  bigint REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.web_events (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_uuid          uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  session_id          text NOT NULL,
  anonymous_user_id   text NOT NULL,
  event_ts            timestamptz NOT NULL DEFAULT now(),
  event_name          text NOT NULL CHECK (event_name IN (
    'page_view',
    'product_view',
    'configurator_step',
    'room_visualizer_used',
    'add_to_cart',
    'begin_checkout',
    'cta_b2b_consult_click',
    'order_placed'
  )),
  product_id          bigint REFERENCES public.products(id) ON DELETE SET NULL,
  service_type        text CHECK (service_type IS NULL OR service_type IN ('catalog', 'custom_text', 'blindbox_reading', 'b2b_bulk')),
  visualizer_mode     text CHECK (visualizer_mode IS NULL OR visualizer_mode IN ('user_wall_photo', 'preset_wall')),
  experiment_id       text,
  variant             text CHECK (variant IS NULL OR variant IN ('control', 'treatment')),
  device_type         text CHECK (device_type IS NULL OR device_type IN ('mobile', 'desktop', 'tablet')),
  referrer_domain     text,
  utm_source          text,
  utm_medium          text,
  utm_campaign        text,
  properties          jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.pii_cleanup_logs (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id_hash   text NOT NULL,
  cleanup_layer   text NOT NULL CHECK (cleanup_layer IN ('app_cron_15_30d', 'r2_lifecycle_60d_verified', 'manual_erasure_request')),
  retention_days  smallint NOT NULL CHECK (retention_days >= 0),
  deleted_at      timestamptz NOT NULL DEFAULT now(),
  status          text NOT NULL CHECK (status IN ('deleted', 'already_missing', 'failed')),
  error_message   text
);

-- ============================================================================
-- 8. INDEXES (Mọi Foreign Key + Truy vấn nóng Vận hành & Analytics)
-- ============================================================================

-- Foreign Key indexes (bắt buộc theo Postgres best practices)
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON public.product_variants (product_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders (customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_confirmed_by_user_id ON public.orders (confirmed_by_user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items (product_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_variant_id ON public.order_items (product_variant_id);
CREATE INDEX IF NOT EXISTS idx_order_status_logs_order_id ON public.order_status_logs (order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_logs_updated_by_user_id ON public.order_status_logs (updated_by_user_id);
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments (order_id);
CREATE INDEX IF NOT EXISTS idx_marketing_spend_created_by_user_id ON public.marketing_spend (created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_web_events_product_id ON public.web_events (product_id);

-- Operational & Analytics hot indexes
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status_zone ON public.orders (order_status, shipping_zone);
CREATE INDEX IF NOT EXISTS idx_orders_experiment ON public.orders (experiment_id, variant) WHERE experiment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_blindbox_pending_cleanup
  ON public.orders (delivered_at)
  WHERE blindbox_photo_object_key IS NOT NULL AND blindbox_photo_deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_order_status_logs_order_stage ON public.order_status_logs (order_id, to_status, changed_at);
CREATE INDEX IF NOT EXISTS idx_payments_status_expires ON public.payments (status, qr_expires_at) WHERE status = 'pending_qr';
CREATE INDEX IF NOT EXISTS idx_web_events_ts_name ON public.web_events (event_ts DESC, event_name);
CREATE INDEX IF NOT EXISTS idx_web_events_session_id ON public.web_events (session_id);
CREATE INDEX IF NOT EXISTS idx_web_events_anon_user_ts ON public.web_events (anonymous_user_id, event_ts);
CREATE INDEX IF NOT EXISTS idx_web_events_experiment ON public.web_events (experiment_id, variant) WHERE experiment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_marketing_spend_date_utm ON public.marketing_spend (spend_date, channel_utm_source);
CREATE INDEX IF NOT EXISTS idx_pii_cleanup_logs_deleted_at ON public.pii_cleanup_logs (deleted_at DESC);

-- ============================================================================
-- 9. TRIGGERS TỰ ĐỘNG CẬP NHẬT updated_at
-- ============================================================================

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'store_settings', 'admin_users', 'customers', 'products',
    'product_variants', 'orders', 'payments'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

COMMIT;
