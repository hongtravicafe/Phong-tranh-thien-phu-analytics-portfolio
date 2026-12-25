# Bảng Tổng Hợp 4 Chương: Từ Thị Trường Thật (GA4 & Olist) đến Hệ Thống Thiên Phú

> **Mạch kể chuyện 4 Chương (Product & Data Analytics Portfolio):** **Chương 1 (GA4 & Olist thật)** rút ra các tín hiệu thực tế (*Mobile là kênh chủ lực gần 40% traffic với CVR nhỉnh hơn Desktop*, *SLA Delivery Delay Cliff*, *Repeat thấp*, *dữ liệu bẩn*); **Chương 2–3 (Thiên Phú & Phòng Lab)** thiết kế hệ thống Zero-PII và kiểm chứng năng lực phát hiện SRM, Guardrail LCP và Phân tích phân nhóm New vs Returning (khám phá / exploratory).

| Chiều bài toán | Chương 1A: GA4 BigQuery (Clickstream thật) | Chương 1B: Olist (~100k đơn thật) | Chương 2–3: Hệ thống Thiên Phú & Phòng Lab Kiểm thử |
| :--- | :--- | :--- | :--- |
| **Quy mô & Độ tin cậy** | `359847` sessions thật | `99441` đơn thật *(không có HTK)* | `119,923` events, `44,813` sessions, `3,453` orders *(Simulated E-Commerce Experimentation Lab)* |
| **Mobile UX & Hiệu năng** | Mobile chiếm `39.76%` phiên (`143,071`), CVR `1.39%` vs Desktop `1.32%` (Desktop − Mobile gap = `-0.07 pp`; Mobile Checkout→Purchase `44.59%`) | *Không có clickstream web* | Low-end mobile LCP `+613ms` → Bounce `+2.89pp` |
| **SLA Giao hàng & Hậu quả** | *Không có giao nhận vật lý* | Trễ toàn kỳ `8.11%`; Giao trễ gắn liền với mức điểm đánh giá thấp hơn: `1.709` (Trễ >14d, `69.55%` 1⭐) so với `4.294` (Đúng hạn, `6.59%` 1⭐) | Tháng cao điểm >80% cap nhảy lên `8.5%–35.9%` đơn trễ `>96h` |
| **Thanh toán, Hủy đơn & AOV Skew** | *Focus vào phễu checkout/purchase* | AOV Mean `160` vs Median `105 BRL`; Unfulfilled rate `1.24%` | Phân tích phân nhóm New vs Returning (khám phá / exploratory) trên `exp_prepaid_freeship_copy_v1`: New `-2.18pp` vs Returning `+7.02pp` |
| **Retention & Repeat Cycle** | 7d = `8.56%`, 30d = `11.82%` | `3.04%` tổng kỳ (30d `1.31%`, 90d `2.03%`) tính chuẩn qua `customer_unique_id` | Phân tách 7d/30d Web Return vs 30d/90d/180d Order Repeat |
| **Xử lý Dữ liệu bẩn & Bẫy Schema** | Phải ghép `CONCAT(user_pseudo_id, '-', ga_session_id)` qua `UNNEST(event_params)` tránh trùng ID session | Khử `551` duplicate reviews; `8` thiếu delivery timestamp | Bắt `40` duplicate webhooks, `3.47%` null UTM, SRM 3 ngày đầu |
