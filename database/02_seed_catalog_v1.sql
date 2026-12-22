-- ============================================================================
-- 02_seed_catalog_v1.sql
-- Dữ liệu khởi tạo v1 (Idempotent):
--   1. store_settings (SLA 2-4 ngày, freeship HCM >= 200k, đồng giá 30k < 200k, trần 25 đơn/tháng)
--   2. Sản phẩm & Ma trận biến thể v1 (Catalog / Custom / Blind-box / B2B / Khác)
--   3. Bảng chiều ngày analytics.dim_date (2026-12-01 -> 2028-12-31 kèm mùa Tết VN)
-- ============================================================================

BEGIN;

-- 1. Cấu hình cửa hàng mặc định
INSERT INTO public.store_settings (
  id, brand_name, monthly_capacity_cap, capacity_warning_threshold,
  hcm_freeship_threshold_vnd, hcm_flat_shipping_fee_vnd,
  deposit_rate_pct, sla_min_days, sla_max_days, sla_target_hours,
  blindbox_photo_retention_days, r2_lifecycle_failsafe_days
) VALUES (
  1, 'Phòng tranh thư pháp Thiên Phú', 25, 20,
  200000, 30000,
  30, 2, 4, 96,
  30, 60
)
ON CONFLICT (id) DO UPDATE SET
  brand_name = EXCLUDED.brand_name,
  monthly_capacity_cap = EXCLUDED.monthly_capacity_cap,
  capacity_warning_threshold = EXCLUDED.capacity_warning_threshold,
  hcm_freeship_threshold_vnd = EXCLUDED.hcm_freeship_threshold_vnd,
  hcm_flat_shipping_fee_vnd = EXCLUDED.hcm_flat_shipping_fee_vnd,
  deposit_rate_pct = EXCLUDED.deposit_rate_pct,
  sla_min_days = EXCLUDED.sla_min_days,
  sla_max_days = EXCLUDED.sla_max_days,
  sla_target_hours = EXCLUDED.sla_target_hours,
  blindbox_photo_retention_days = EXCLUDED.blindbox_photo_retention_days,
  r2_lifecycle_failsafe_days = EXCLUDED.r2_lifecycle_failsafe_days;

-- 2. Danh mục sản phẩm cốt lõi v1 (Template đại diện từng dòng dịch vụ / dịp)
-- Bạn sẽ bổ sung thêm từng mẫu tranh cụ thể + link ảnh khi chụp xong ở Bước 3.
INSERT INTO public.products (slug, product_name, service_type, occasion_category, description)
VALUES
  ('tranh-tan-gia-phuc-an', 'Tranh Thư Pháp Tân Gia — Phúc An Gia Đạo', 'catalog', 'tan_gia', 'Mẫu tranh danh mục treo phòng khách, quà tặng tân gia.'),
  ('tranh-khai-truong-thuan-buom', 'Tranh Thư Pháp Khai Trương — Thuận Buồm Xuôi Gió', 'catalog', 'khai_truong', 'Mẫu tranh danh mục chúc mừng khai trương hồng phát.'),
  ('tranh-trang-tri-tam-an', 'Tranh Thư Pháp Trang Trí — Tâm An', 'catalog', 'trang_tri', 'Mẫu tranh danh mục trang trí bàn làm việc & không gian sống.'),
  ('tranh-tri-an-an-su', 'Tranh Thư Pháp Tri Ân — Ân Sư / Cha Mẹ', 'catalog', 'tri_an', 'Mẫu tranh danh mục quà tặng tri ân thầy cô, cha mẹ, đối tác.'),
  ('dat-chu-theo-yeu-cau', 'Đặt Viết Chữ Thư Pháp Theo Yêu Cầu', 'custom_text', 'trang_tri', 'Khách nhập chữ và lời đề tặng mong muốn; chọn size chuẩn hoặc Tự lựa chọn kích thước.'),
  ('nhin-nguoi-cho-chu-blindbox', 'Nhìn Người Cho Chữ (Blind-box Bất Ngờ + Video Viết)', 'blindbox_reading', 'tri_an', 'Nghệ nhân nhìn ảnh chân dung & mô tả tính cách để chọn chữ độc bản kèm video quá trình viết (+0đ phụ phí).'),
  ('hop-tac-b2b-khung-so-luong-lon', 'Hợp Tác B2B — Đặt Khung Tranh Số Lượng Lớn', 'b2b_bulk', 'su_kien_b2b', 'Đơn đặt tranh/khung số lượng lớn cho doanh nghiệp, sự kiện; chuyển nhân viên tư vấn báo giá.'),
  ('vat-pham-go-chu-tieu', 'Vật Phẩm Khác — Gỗ & Chú Tiểu Thư Pháp', 'catalog', 'khac', 'Vật phẩm trang trí bàn làm việc, không hỗ trợ ship ngoại tỉnh.'),
  ('vat-pham-da-viet-ve-san', 'Vật Phẩm Khác — Đá Viết / Vẽ Sẵn', 'catalog', 'khac', 'Đá thư pháp nhỏ trang trí, không hỗ trợ ship ngoại tỉnh.')
ON CONFLICT (slug) DO NOTHING;

-- 3. Sinh Ma trận Biến thể & Giá bán v1 cho 3 dòng chính:
--    catalog (4 mẫu danh mục), custom_text, blindbox_reading
--    3a. Các khung tiêu chuẩn S (110k), M (500k), L (750k), XL (1tr), Khung đôi +200k
--    Giấy bo thường/nhũ & xuyến chỉ đều +0đ (đã tính sẵn trong giá khung)
INSERT INTO public.product_variants (
  sku, product_id, size_code, width_cm, height_cm,
  material, frame_color, frame_style, is_framed, allow_external_shipping, selling_price_vnd, stock_qty
)
SELECT
  upper(p.slug || '-' || sz.size_code || '-' || mat.mat_code || '-' || col.col_code || '-' || fst.style_code) AS sku,
  p.id,
  sz.size_code,
  sz.w_cm,
  sz.h_cm,
  mat.mat_code,
  col.col_code,
  fst.style_code,
  true,
  true,
  sz.base_price + fst.addon_price,
  CASE WHEN p.service_type = 'catalog' THEN 1 ELSE NULL END
FROM public.products p
CROSS JOIN (VALUES
  ('S',  11.0, 15.0, 110000::bigint),
  ('M',  26.0, 54.0, 500000::bigint),
  ('L',  40.0, 54.0, 750000::bigint),
  ('XL', 40.0, 72.0, 1000000::bigint)
) AS sz(size_code, w_cm, h_cm, base_price)
CROSS JOIN (VALUES
  ('giay_bo_thuong'),
  ('giay_bo_nhu'),
  ('giay_xuyen_chi')
) AS mat(mat_code)
CROSS JOIN (VALUES
  ('vang'),
  ('den'),
  ('trang')
) AS col(col_code)
CROSS JOIN (VALUES
  ('classic_ornate', 0::bigint),
  ('modern_wood',    0::bigint),
  ('double_frame',   200000::bigint)
) AS fst(style_code, addon_price)
WHERE p.service_type IN ('catalog', 'custom_text', 'blindbox_reading')
  AND p.occasion_category <> 'khac'
ON CONFLICT (sku) DO NOTHING;

--    3b. Tùy chọn KHÔNG ĐÓNG KHUNG (có móc treo sẵn):
--        Liễn giấy 20x54 (50k, KHÔNG ship ngoại tỉnh) & Trục bồi vải 30x80 (200k)
INSERT INTO public.product_variants (
  sku, product_id, size_code, width_cm, height_cm,
  material, frame_color, frame_style, is_framed, allow_external_shipping, selling_price_vnd, stock_qty
)
SELECT
  upper(p.slug || '-' || un.size_code) AS sku,
  p.id,
  un.size_code,
  un.w_cm,
  un.h_cm,
  un.mat_code,
  'none',
  'unframed',
  false,
  un.allow_ext,
  un.price_vnd,
  CASE WHEN p.service_type = 'catalog' THEN 1 ELSE NULL END
FROM public.products p
CROSS JOIN (VALUES
  ('LIEN_GIAY', 20.0, 54.0, 'lien_giay',    false, 50000::bigint),
  ('TRUC_BOI',  30.0, 80.0, 'truc_boi_vai', true,  200000::bigint)
) AS un(size_code, w_cm, h_cm, mat_code, allow_ext, price_vnd)
WHERE p.service_type IN ('catalog', 'custom_text', 'blindbox_reading')
  AND p.occasion_category <> 'khac'
ON CONFLICT (sku) DO NOTHING;

--    3c. Tùy chọn "Tự lựa chọn kích thước" (đơn Custom Size báo giá -> pending_consultation)
INSERT INTO public.product_variants (
  sku, product_id, size_code, width_cm, height_cm,
  material, frame_color, frame_style, is_framed, allow_external_shipping, selling_price_vnd, stock_qty
)
SELECT
  'DAT-CHU-THEO-YEU-CAU-CUSTOM-SIZE',
  id, 'CUSTOM', NULL, NULL, 'custom', 'custom', 'custom', true, true, 0, NULL
FROM public.products WHERE slug = 'dat-chu-theo-yeu-cau'
ON CONFLICT (sku) DO NOTHING;

--    3d. Hợp tác B2B đặt khung số lượng lớn (pending_consultation)
INSERT INTO public.product_variants (
  sku, product_id, size_code, width_cm, height_cm,
  material, frame_color, frame_style, is_framed, allow_external_shipping, selling_price_vnd, stock_qty
)
SELECT
  'HOP-TAC-B2B-CUSTOM-QUOTE',
  id, 'CUSTOM', NULL, NULL, 'custom', 'custom', 'custom', true, true, 0, NULL
FROM public.products WHERE slug = 'hop-tac-b2b-khung-so-luong-lon'
ON CONFLICT (sku) DO NOTHING;

--    3e. Danh mục Khác (Gỗ & chú tiểu 120k, Đá viết/vẽ sẵn 20k — KHÔNG ship ngoại tỉnh)
INSERT INTO public.product_variants (
  sku, product_id, size_code, width_cm, height_cm,
  material, frame_color, frame_style, is_framed, allow_external_shipping, selling_price_vnd, stock_qty
)
SELECT
  'KHAC-GO-CHU-TIEU-120K', id, 'ITEM', NULL, NULL, 'go_chu_tieu', 'none', 'unframed', false, false, 120000, 10
FROM public.products WHERE slug = 'vat-pham-go-chu-tieu'
ON CONFLICT (sku) DO NOTHING;

INSERT INTO public.product_variants (
  sku, product_id, size_code, width_cm, height_cm,
  material, frame_color, frame_style, is_framed, allow_external_shipping, selling_price_vnd, stock_qty
)
SELECT
  'KHAC-DA-VIET-SAN-20K', id, 'ITEM', NULL, NULL, 'da', 'none', 'unframed', false, false, 20000, 10
FROM public.products WHERE slug = 'vat-pham-da-viet-ve-san'
ON CONFLICT (sku) DO NOTHING;

-- ============================================================================
-- 4. BẢNG CHIỀU THỜI GIAN analytics.dim_date (2026-12-01 -> 2028-12-31)
-- Mùng 1 Tết 2027 = 2027-02-06 | Mùng 1 Tết 2028 = 2028-01-26
-- ============================================================================

CREATE TABLE IF NOT EXISTS analytics.dim_date (
  date_key       integer PRIMARY KEY,
  full_date      date NOT NULL UNIQUE,
  day_of_month   smallint NOT NULL,
  day_of_week    smallint NOT NULL, -- 1=Mon .. 7=Sun (ISO)
  week_start     date NOT NULL,
  week_of_year   smallint NOT NULL,
  month          smallint NOT NULL,
  month_start    date NOT NULL,
  quarter        smallint NOT NULL,
  year           smallint NOT NULL,
  is_weekend     boolean NOT NULL,
  vn_season_tag  text NOT NULL
);

INSERT INTO analytics.dim_date (
  date_key, full_date, day_of_month, day_of_week, week_start,
  week_of_year, month, month_start, quarter, year, is_weekend, vn_season_tag
)
SELECT
  to_char(d, 'YYYYMMDD')::integer AS date_key,
  d::date AS full_date,
  EXTRACT(DAY FROM d)::smallint AS day_of_month,
  EXTRACT(ISODOW FROM d)::smallint AS day_of_week,
  date_trunc('week', d)::date AS week_start,
  EXTRACT(WEEK FROM d)::smallint AS week_of_year,
  EXTRACT(MONTH FROM d)::smallint AS month,
  date_trunc('month', d)::date AS month_start,
  EXTRACT(QUARTER FROM d)::smallint AS quarter,
  EXTRACT(YEAR FROM d)::smallint AS year,
  (EXTRACT(ISODOW FROM d) IN (6, 7)) AS is_weekend,
  CASE
    WHEN (d BETWEEN DATE '2027-01-15' AND DATE '2027-02-05')
      OR (d BETWEEN DATE '2028-01-05' AND DATE '2028-01-25')
      THEN 'Cận Tết (Cao điểm Quà tặng)'
    WHEN (d BETWEEN DATE '2027-02-06' AND DATE '2027-02-21')
      OR (d BETWEEN DATE '2028-01-26' AND DATE '2028-02-10')
      THEN 'Tết & Khai Xuân'
    WHEN EXTRACT(MONTH FROM d) IN (3, 9, 10)
      THEN 'Mùa Khai Trương / Sự Kiện'
    WHEN EXTRACT(MONTH FROM d) IN (11, 12)
      THEN 'Mùa Tân Gia Cuối Năm'
    ELSE 'Thường'
  END AS vn_season_tag
FROM generate_series(DATE '2026-12-01', DATE '2028-12-31', INTERVAL '1 day') AS d
ON CONFLICT (date_key) DO UPDATE SET
  vn_season_tag = EXCLUDED.vn_season_tag;

COMMIT;
