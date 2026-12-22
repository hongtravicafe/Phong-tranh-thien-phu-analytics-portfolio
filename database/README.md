# Kiến Trúc Database PostgreSQL — Phòng Tranh Thư Pháp Thiên Phú

> [!IMPORTANT]
> **Vai trò của thư mục `database/` trong Mạch Kể Chuyện 4 Chương (Phương án A — Non-Commercial Portfolio Sandbox):**
> - **Toàn bộ kiến trúc SQL (`01`–`05` + `metrics_catalog.yaml`)** là **Chương 2 (Nền tảng Dữ liệu Zero-PII)** nối tiếp các bài toán từ Chương 1 (`real-world-validation/`) và cấp nguồn trực tiếp cho **Chương 3–4 (`analytics-engine/` + Mini-MOAT)** trên **Docker PostgreSQL 16 Local** (`0đ`, **`0% PII người thật`**).
> - **Website Demo (`web-sandbox/` — mặt tiền Chương 2 & 4)** hoạt động hoàn toàn phi thương mại trên trình duyệt (0-PII) và phát sự kiện JSON khớp đặc tả `web_events` của schema này — **KHÔNG kết nối tới dữ liệu người dùng thật**.
> - **Lưu ý Power-Scaling 5× trong Phòng Lab Chương 3:** Để giữ nguyên `02_seed_catalog_v1.sql` đúng quy tắc gốc `monthly_capacity_cap = 25` của xưởng boutique, script nạp dữ liệu Sandbox (`analytics-engine/data/load_generated.sql`) sẽ cập nhật `store_settings.monthly_capacity_cap = 120` và `capacity_warning_threshold = 96` (giữ nguyên tỷ lệ cảnh báo 80%) nhằm tạo đủ cỡ mẫu cho kiểm định A/B Test.

Thư mục này chứa toàn bộ mã SQL và Semantic Catalog thiết kế sẵn cho **PostgreSQL 15+** — chạy chuẩn trên **Docker PostgreSQL 16 Local (`analytics-engine/`)**.

---

## 1. Kiến trúc 3 lớp (OLTP → Star Schema → Semantic Layer)

```text
+-------------------------------------------------------------------+
|  LỚP 1: OLTP NGUỒN (schema: public + private)                     |
|  - customers, products, product_variants, orders, order_items     |
|  - order_status_logs, payments, marketing_spend, web_events       |
|  - pii_cleanup_logs, store_settings, admin_users                  |
|  - private.app_secrets + private.hash_customer_key()              |
+---------------------------------+---------------------------------+
                                  |  Ẩn danh hóa PII + Tính SLA 96h
                                  v
+-------------------------------------------------------------------+
|  LỚP 2: STAR SCHEMA (schema: analytics)                           |
|  - Facts:  fact_orders, fact_events, fact_marketing_spend         |
|  - Dims:   dim_customers_anon (0 PII), dim_products, dim_date     |
+---------------------------------+---------------------------------+
                                  |  Single Source of Truth
                                  v
+-------------------------------------------------------------------+
|  LỚP 3: SEMANTIC LAYER & MINI-MOAT (schema: analytics)            |
|  - sem_funnel_daily, sem_cohort_retention_web / _orders           |
|  - sem_unit_economics_monthly, sem_risk_sla_monthly               |
|  - sem_experiment_readout + metrics_catalog.yaml                  |
|  - Role chỉ đọc: ai_analyst_readonly (SELECT trên analytics.*)    |
+-------------------------------------------------------------------+
```

---

## 2. Đã khóa toàn bộ quy tắc nghiệp vụ & bảo mật

- **Chỉ 1 nghệ nhân chính:** Không tách cột theo nghệ nhân.
- **Quy chuẩn kích thước (`width_cm` × `height_cm`):** Lưu **kích thước lọt lòng phần tranh phía sau mặt kính (KHÔNG tính bản viền khung ngoài)**; UI sản phẩm và Room Visualizer 2D cần hiển thị rõ ghi chú này và tự cộng thêm bản khung khi ướm tường.
- **3 Luồng xử lý đơn hàng (Catalog có sẵn vs Viết mới):**
  - Đơn `catalog` (tranh/vật phẩm có sẵn): đi qua toàn bộ trải nghiệm web (Room Visualizer 2D, checkout, thanh toán/COD, giao nhận), nhưng sau khi xác nhận/thanh toán sẽ nhảy thẳng sang `ready_to_ship` → `shipped` → `delivered` — **bỏ qua** `writing_started`, `video_uploaded`, `framed`, không có video viết (`chk_orders_catalog_no_production`), và **không tính vào trần công suất viết 25 đơn/tháng** (`requires_production = false`).
  - Đơn `custom_text` / `b2b_bulk`: đi qua viết & đóng khung (`writing_started` → `framed` → `ready_to_ship` → `shipped` → `delivered`, không bắt buộc video).
  - Đơn `blindbox_reading`: đi trọn vẹn cả bước `video_uploaded`.
- **Chế độ Doanh thu (Revenue-only):** Chỉ lưu giá bán & doanh thu (`gross_amount_vnd`, `discount_amount_vnd`, `net_revenue_vnd`, `realized_revenue_vnd`, `deposit_paid_vnd`, `cod_amount_vnd`, `refund_amount_vnd`); hoàn toàn không có giá vốn.
- **SLA chuẩn:** `2 – 4 ngày` (`48 – 96 giờ` lưu tại `store_settings.sla_target_hours = 96`).
- **Quy tắc Ship & Phụ phí v1:**
  - TP.HCM Freeship từ `200.000đ` trở lên; dưới `200.000đ` thu đồng giá `30.000đ`.
  - Ngoại tỉnh Freeship khi trả trước 100%; riêng `Liễn giấy (50k)`, `Đá viết/vẽ sẵn (20k)` và `Gỗ & chú tiểu (120k)` gắn `allow_external_shipping = false`.
  - `Khung đôi +200.000đ`; `Giấy bo nhũ`, `Giấy xuyến chỉ` và gói `Blind-box` đều `+0đ`.
- **Tồn kho Catalog, Giỏ hàng hỗn hợp & Chính sách:** `product_variants.stock_qty` quản lý tồn kho bản có sẵn (`NULL` cho đơn viết mới); `order_items` hỗ trợ trộn nhiều loại sản phẩm và lưu cấu hình từng bức (`item_service_type`, `orientation`, `ink_color` với mặc định `default_red_main_black_sub`, `custom_text_content`, `dedication_note`); `orders.policy_accepted_at` ghi dấu mốc đồng ý chính sách hủy đơn & bảo hành 48h.
- **Bảo mật PII & Ảnh Blind-box:** Bắt buộc lưu `consent_timestamp` khi có `blindbox_photo_object_key`; toàn bộ Views trong `analytics.*` xóa sạch Tên, SĐT, Email, Địa chỉ chi tiết và Link ảnh; role `ai_analyst_readonly` bị khóa cứng ở `default_transaction_read_only = on` và `statement_timeout = '5s'`.

---

## 3. Thứ tự chạy 5 file SQL (chỉ mất ~1 phút khi dựng DB)

Chạy lần lượt đúng thứ tự từ `01` đến `05` trong **Supabase SQL Editor** hoặc `psql` trên VPS:

1. `01_oltp_schema.sql` — Tạo extensions, schema `private` / `analytics`, hàm hash salted và toàn bộ 12 bảng OLTP + indexes + triggers.
2. `02_seed_catalog_v1.sql` — Nạp cấu hình `store_settings`, ma trận giá bán v1 và bảng ngày `analytics.dim_date` (`2026-12-01` → `2028-12-31`).
3. `03_analytics_star_schema.sql` — Tạo 5 Star Schema Views ẩn danh PII trong `analytics.*`.
4. `04_semantic_layer.sql` — Tạo 6 Semantic Views chuẩn hóa Funnel, Cohort Retention, Unit Economics, Risk/SLA và A/B Test.
5. `05_security_rls_and_roles.sql` — Khóa quyền `PUBLIC`, cấu hình `ai_analyst_readonly` và tự động bật Supabase RLS cho `1 Owner + 2 Staff` (bỏ qua an toàn nếu chạy trên Postgres thuần).

---

## 4. Triển khai Database cho Sandbox Portfolio (0đ, 0% PII thật)

**Dự án chạy 100% cục bộ / Docker — KHÔNG cần đăng ký trả phí Cloud Database hay VPS.**

- **Cách khởi chạy nhanh cùng `analytics-engine/`:**
  1. Bật **Docker Desktop** và chạy `docker compose up -d` trong thư mục `analytics-engine/` — PostgreSQL 16 tự động chạy `01` → `05`, kích hoạt `ai_analyst_readonly` và nạp bộ dữ liệu **Adversarial SCM Data Engine** (`load_generated.sql`).
  2. Nếu chưa bật Docker, toàn bộ bộ công cụ `analytics-engine/` vẫn chạy và kiểm chứng 100% qua bản **SQLite Read-Only Analytics Mirror (`analytics-engine/data/sandbox_analytics.sqlite`)** khớp cấu trúc Star Schema & Semantic Layer của `03`–`04`.
- **Tài liệu phương pháp luận chống Bias:** Xem [METHODOLOGY_ANTI_BIAS.md](file:///c:/material%20for%20learning/Build%20sth%20crazy/METHODOLOGY_ANTI_BIAS.md) để hiểu cơ chế mô hình nhân quả SCM, Power-Scaling 5× và 4 bẫy dữ liệu bẩn chống Hiệu ứng Hào Quang.
