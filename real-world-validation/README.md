# `real-world-validation/` — Chương 1: Khám Phá Điểm Đau Thị Trường Thật (GA4 + Olist)

Thư mục này là **Chương 1 trong mạch kể chuyện 4 Chương** cho **Product & Data Analytics Portfolio**: dùng **2 bộ dữ liệu E-commerce thật 100% ngoài thị trường** để làm sạch dữ liệu bẩn thực tế và rút ra các **điểm đau (pain points) thực nghiệm** làm cơ sở thiết kế cho hệ thống Thiên Phú ở Chương 2–4:

- **GA4 Google Merchandise Store (BigQuery Public Events):** Bao phủ **nửa đầu phễu (Pre-purchase / Clickstream)**: tỷ lệ xem → giỏ hàng → checkout → mua theo thiết bị (`Mobile` vs `Desktop`), nguồn traffic và `7d/30d` Web Return Retention.
- **Olist Brazilian E-Commerce (~100k đơn thật):** Bao phủ **nửa sau phễu (Post-purchase / Fulfillment / Risk)**: thời gian duyệt & giao hàng so với cam kết (**SLA Delivery Delay Cliff**), phương thức thanh toán & AOV lệch đuôi dài, hủy đơn, đánh giá 1–5⭐ và tỷ lệ mua lặp (`customer_unique_id`). *(Lưu ý kỹ thuật: Olist bắt đầu từ lúc tạo đơn nên **không có dữ liệu hàng tồn kho / HTK**.)*

---

## Phần 1: Tải Olist Brazilian E-Commerce (~100k đơn thật) từ Kaggle

1. Mở link chính thức trên Kaggle (đăng nhập bằng Google/Kaggle miễn phí):
   * **Link tải:** https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce
2. Bấm **Download** để tải file `archive.zip`, sau đó **giải nén toàn bộ các file `.csv`** vào đúng thư mục:
   ```text
   real-world-validation/data/olist/
   ```
3. Kiểm tra đảm bảo tối thiểu 7 file CSV chính đã nằm trong `data/olist/`:
   - `olist_orders_dataset.csv`
   - `olist_order_items_dataset.csv`
   - `olist_order_payments_dataset.csv`
   - `olist_order_reviews_dataset.csv`
   - `olist_customers_dataset.csv`
   - `olist_products_dataset.csv`
   - `product_category_name_translation.csv`

---

## Phần 2: Lấy 3 bảng tổng hợp GA4 từ Google BigQuery Sandbox (0đ, KHÔNG cần thẻ tín dụng)

Google lưu trữ dữ liệu clickstream thật của Google Merchandise Store (`01/11/2020 – 31/01/2021`, 92 ngày) trong **BigQuery Public Dataset**: `` `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*` ``. Bạn dùng **BigQuery Sandbox miễn phí** để chạy 3 câu SQL `UNNEST` có sẵn và tải về 3 file CSV nhỏ (<50KB):

1. Mở **BigQuery Console**: https://console.cloud.google.com/bigquery (đăng nhập bằng Gmail cá nhân; nếu chưa có Project thì bấm **Create Project** -> đặt tên bất kỳ -> dùng luôn chế độ **Sandbox 0đ** có sẵn 1 TB query miễn phí/tháng, 3 query dưới đây chỉ tốn ~1–2 GB).
2. Mở file [sql/ga4_bigquery_extract.sql](file:///c:/material%20for%20learning/Build%20sth%20crazy/real-world-validation/sql/ga4_bigquery_extract.sql) trên máy bạn.
3. Chạy lần lượt từng Query (`Query 1`, `Query 2`, `Query 3`) → sau mỗi query, bấm **Save Results → CSV (local file)** và đặt đúng 3 tên file sau vào thư mục `real-world-validation/data/ga4/`:
   1. `ga4_funnel_by_device.csv` *(từ Query 1 — Phễu theo thiết bị & kênh `UNNEST(event_params)`)*
   2. `ga4_cohort_retention_weekly.csv` *(từ Query 2 — 7d & 30d Web Return Retention theo `cohort_week`)*
   3. `ga4_daily_traffic.csv` *(từ Query 3 — Biến động lưu lượng & chuyển đổi mùa cao điểm cuối năm)*

---

## Phần 3: Chạy toàn bộ phân tích Chương 1 & Xuất bảng nối Chương 2–3 (1 lệnh)

Sau khi bỏ đủ CSV vào `data/olist/` và `data/ga4/`, mở Terminal tại thư mục gốc dự án và chạy:

```powershell
python real-world-validation/scripts/analyze_olist.py
python real-world-validation/scripts/analyze_ga4.py
python real-world-validation/scripts/build_cross_validation.py
```

Kết quả sẽ tự động xuất ra `real-world-validation/reports/`:
- `olist_validation_report.md` (*SLA Delivery Delay Cliff*, *Customer Unique Repeat Rate*, *Payment/Installments & Cancellation Risk*, *Xử lý dữ liệu bẩn thật*).
- `ga4_validation_report.md` (*Mobile vs Desktop Funnel Gap*, *7d/30d Web Return Retention*, *Holiday Peak Traffic*).
- `cross_validation_benchmark.md` (*Bảng tổng hợp nối mạch: Điểm đau thị trường thật GA4 & Olist ở Chương 1 → Thiết kế & Phòng Lab kiểm thử Thiên Phú ở Chương 2–3*).
