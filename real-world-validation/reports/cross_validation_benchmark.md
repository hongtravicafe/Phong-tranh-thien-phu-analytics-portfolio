# Bảng Tổng Hợp 4 Chương: Từ Thị Trường Thật (GA4 & Olist) đến Hệ Thống Thiên Phú

> **Mạch kể chuyện 4 Chương (Product & Data Analytics Portfolio):** **Chương 1 (GA4 & Olist thật)** chứng minh các điểm đau ngoài đời thực (*Mobile gap*, *SLA Delivery Delay Cliff*, *Repeat thấp*, *dữ liệu bẩn*); **Chương 2–3 (Thiên Phú & Phòng Lab)** thiết kế hệ thống Zero-PII và cài bẫy kiểm chứng năng lực phát hiện SRM, Guardrail LCP, HTE/Simpson's Paradox.

| Chiều bài toán | Chương 1A: GA4 BigQuery (Clickstream thật) | Chương 1B: Olist (~100k đơn thật) | Chương 2–3: Hệ thống Thiên Phú & Phòng Lab Kiểm thử |
| :--- | :--- | :--- | :--- |
| **Quy mô & Độ tin cậy** | `359847` sessions thật | `99441` đơn thật *(không có HTK)* | `118,053` events, `44,078` sessions, `3,346` orders *(Adversarial SCM)* |
| **Mobile UX & Hiệu năng** | Desktop − Mobile gap = `-0.07 pp` (trên `359,847` sessions thật) | *Không có clickstream web* | Low-end mobile LCP `+646ms` → Bounce `+5.43pp` |
| **SLA Giao hàng & Hậu quả** | *Không có giao nhận vật lý* | Trễ toàn kỳ `8.11%`; Điểm review rơi từ `4.294` (Đúng hạn, `6.59%` 1⭐) xuống `1.709` (Trễ >14d, `69.55%` 1⭐) | Tháng cao điểm >80% cap nhảy lên `18.3%–30.2%` đơn trễ `>96h` |
| **Thanh toán, Hủy đơn & AOV Skew** | *Focus vào phễu checkout/purchase* | AOV Mean `160` vs Median `105 BRL`; Unfulfilled rate `1.24%` | HTE trên `exp_prepaid_freeship_copy_v1`: New `-8.23pp` vs Returning `+7.10pp` |
| **Retention & Repeat Cycle** | 7d = `8.56%`, 30d = `11.82%` | `3.04%` tổng kỳ (30d `1.31%`, 90d `2.03%`) tính chuẩn qua `customer_unique_id` | Phân tách 7d/30d Web Return vs 30d/90d/180d Order Repeat |
| **Xử lý Dữ liệu bẩn & Bẫy Schema** | Phải ghép `CONCAT(user_pseudo_id, '-', ga_session_id)` qua `UNNEST(event_params)` tránh trùng ID session | Khử `551` duplicate reviews; `8` thiếu delivery timestamp | Bắt `31` duplicate webhooks, `3.52%` null UTM, SRM 3 ngày đầu |
