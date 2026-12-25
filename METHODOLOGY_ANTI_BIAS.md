# Phương Pháp Luận Chống Bias & Hiệu Ứng Hào Quang (Anti-Bias Methodology)

> **Tài liệu này dùng để công khai minh bạch trên GitHub README và trả lời trực diện khi phỏng vấn Data Analyst / Product Analyst:** Làm sao ghép **dữ liệu thị trường thật (Chương 1)** và **hệ thống tự thiết kế + dữ liệu mô phỏng (Chương 2–4)** thành một câu chuyện liền mạch mà không mắc lỗi "tự sinh dữ liệu rồi tự khen đẹp"?

---

## 1. Ranh giới tuyên bố trung thực theo 4 Chương

Phần lớn các project dùng mock data bị nhà tuyển dụng đánh giá thấp vì mắc lỗi **Circular Reasoning** (*tự viết `if treatment: conv += 0.15` rồi chạy A/B test kết luận tính năng thắng lớn*). Dự án giải quyết triệt để bằng mạch đi **Thật làm Cơ sở (Chương 1) → Thiết kế Hệ thống (Chương 2) → Phòng Lab Kiểm thử Kỹ thuật & Bẫy Thống kê (Chương 3) → AI Agent (Chương 4)**:

| Hạng mục năng lực | **Chương 1: Real Public Datasets**<br>*(GA4 BigQuery + Olist ~100k đơn thật)* | **Chương 2–4: Thiên Phú Sandbox & Mini-MOAT**<br>*(Web Demo + Postgres + Adversarial SCM Lab)* |
| :--- | :--- | :--- |
| **Vai trò trong câu chuyện** | **Điểm xuất phát (Real-World Anchor):** Khám phá các điểm đau có thật trên hành trình mua hàng (*Mobile funnel tụt hơn Desktop*, *Trễ SLA làm sập review 1⭐*, *Repeat rate thấp*, *dữ liệu bẩn thật*). | **Giải pháp & Phòng Lab Kiểm thử (Test Harness):** Tự thiết kế kiến trúc tracking, Star Schema Zero-PII, Semantic Layer (Ch.2), rồi cài **4 bẫy mô phỏng đúng các điểm đau Ch.1** để test code ETL, A/B Test (Ch.3) và AI Text-to-SQL (Ch.4). |
| **Được phép khẳng định (Claim)** | • Năng lực **khám phá Business Insight thật** từ thị trường thật 100% (*SLA Delivery Delay Cliff*, hủy đơn/thanh toán, Clickstream Funnel, 7d/30d Web Retention).<br>• Năng lực **làm sạch dữ liệu bẩn ngoài đời thực** không do mình tạo ra (duplicate reviews, missing timestamp, bẫy `customer_unique_id`, `UNNEST` GA4 `ga_session_id`). | • Năng lực **tự thiết kế hệ thống End-to-End** (`web_events` → OLTP → Star Schema Zero-PII → 14 Metrics Semantic Layer).<br>• Năng lực **Statistical Rigor & Guardrail Detection**: tự viết pipeline bắt *SRM bug*, *Guardrail LCP Mobile*, *Simpson's Paradox/HTE*, *duplicate webhooks*.<br>• Năng lực **Workflow Automation (`GitHub Actions`)** & **Mini-MOAT Text-to-SQL** (30-question Eval, 100% Safety Guardrail). |
| **TUYỆT ĐỐI KHÔNG khẳng định** | Không bị phụ thuộc vào quy mô nhỏ của một phòng tranh mới mở *(và ghi rõ Olist không có bảng tồn kho/HTK)*. | **KHÔNG** tuyên bố *"đã khám phá hành vi mua tranh thư pháp thật của thị trường Việt Nam"* hay *"Olist/GA4 kiểm chứng tính chính xác của dữ liệu mô phỏng"*. |

---

## 2. Lý do Power-Scaling 5× Trong Môi Trường Sandbox

* **Quy mô vận hành thực tế gốc của phòng tranh boutique:** Trần viết mới **`25 đơn/tháng`** (ngưỡng cảnh báo 80% = `20 đơn/tháng`). Nếu chỉ sinh đúng 25 đơn/tháng, sau 4 tháng chạy A/B test chỉ thu được ~100 đơn sản xuất — **Statistical Power gần như dưới 15%**, không đủ cỡ mẫu để phát hiện mức thay đổi thực tế `MDE = 1.5 – 2.5 điểm phần trăm` ($\alpha = 0.05$, $\text{Power} \ge 0.80$).
* **Giải pháp minh bạch:** File gốc `database/02_seed_catalog_v1.sql` vẫn giữ nguyên `monthly_capacity_cap = 25`. Riêng khi chạy **Adversarial Sandbox (`analytics-engine/`)**, script nạp dữ liệu (`load_generated.sql`) cấu hình **Power-Scaling 5×**:
  * `monthly_capacity_cap = 120` đơn viết mới/tháng (vẫn giữ nguyên tỷ lệ ngưỡng cảnh báo **80% = `96` đơn/tháng**).
  * Sinh **18 tháng (`2027-01-01` → `2028-06-30`)** với **`44,078` phiên truy cập (`118,053 web_events`)** và **`3,346` đơn hàng** (gồm cả `catalog` sẵn hàng không tính vào trần công suất viết) — khớp trực tiếp từ `analytics-engine/reports/daily_dq_summary.json`.

---

## 3. Đồ Thị Nhân Quả — Structural Causal Model (SCM)

Thay vì dùng `random.choice()` sinh từng cột độc lập với thị trường, bộ sinh dữ liệu (`analytics-engine/generator/generate_sandbox_data.py`) mô hình hóa **chuỗi nhân quả liên kết chéo** giữa mùa vụ, nguồn truy cập, thiết bị, tải sản xuất và rủi ro:

```mermaid
flowchart LR
    S["Mùa vụ VN (vn_season_tag)\nCận Tết • Khai Trương • Tân Gia"] --> Traffic["Lưu lượng & Nhu cầu\n(2.2x vào Cận Tết)"]
    UTM["Kênh vào (utm_source)\nGoogle SEO • Zalo • QR • Community"] --> Device["Thiết bị (device_type)\nMobile yếu vs Desktop"]
    UTM --> Intent["Mức độ tin tưởng & Ý định\n(First-time vs Returning)"]
    Device --> Viz["Room Visualizer Mode\n(user_wall_photo vs preset vs none)"]
    Viz --> LCP["Tốc độ tải trang (lcp_ms)\n+ Bounce Guardrail"]
    Device --> LCP
    Intent --> Pay["Phương thức thanh toán\n(prepaid_100 vs deposit_30_cod vs cod_100)"]
    Zone["Khu vực giao (shipping_zone)\nHCM nội bộ vs Ngoại tỉnh 3PL"] --> Pay
    Pay --> CODRisk["COD Refusal & QR Abandonment"]
    Traffic --> Load["Tải sản xuất trong tháng\n(active_production_orders / 120)"]
    Load --> SLA["Thời gian viết & đóng khung\n(SLA > 96h domino cascade)"]
    LCP --> Conv["Tỷ lệ đặt đơn (Conversion)"]
    Intent --> Conv
    Viz --> Conv
```

---

## 4. Bốn Cơ Chế "Adversarial" Chống Hiệu Ứng Hào Quang (Halo Effect)

Dữ liệu mô phỏng được cố tình cài **4 khiếm khuyết & đánh đổi giống thực tế sản xuất** để kiểm chứng xem pipeline ETL và quy trình đọc A/B Test có thực sự phát hiện ra chúng hay không:

| # | Tên bẫy cài sẵn | Vị trí & Cơ chế trong dữ liệu | Yêu cầu bắt buộc đối với ETL & Analyst |
| :--- | :--- | :--- | :--- |
| **1** | **SRM Bug (Sample Ratio Mismatch)** | Trong **3 ngày đầu (`2027-03-01` → `2027-03-03`)** của `exp_visualizer_cta_v1`, giả lập lỗi cache trên Safari iOS đẩy tỷ lệ chia nhóm thành **~62% `control` / 38% `treatment`** ($\chi^2$ $p < 0.001$). Từ `2027-03-04` trở đi vá lỗi, chia chuẩn **50/50**. | Script `etl/dq_and_alerts.py` phải tự động chạy kiểm định $\chi^2$, phát cảnh báo đỏ **SRM FAIL** cho toàn kỳ/cửa sổ lỗi; Analyst phải khoanh vùng theo ngày và loại 3 ngày đầu trước khi tính Uplift. |
| **2** | **Guardrail Trade-off (Đánh đổi tốc độ & thoát trang)** | `exp_visualizer_cta_v1` ở nhóm `treatment` giúp tăng chuyển đổi đặt hàng rõ hơn ở phân khúc tranh khung lớn `L/XL`, **NHƯNG** thuộc tính `lcp_ms` trên thiết bị `low_end_mobile` bị chậm thêm trung bình **~`+620ms`** kéo Bounce Rate tăng ~4–6 điểm phần trăm. | **Không được kết luận "Ship toàn bộ" một cách mù quáng.** Decision Memo phải ghi nhận vi phạm Guardrail trên mobile yếu và đề xuất **Conditional Rollout** (chỉ ship khi bật lazy-loading ảnh/canvas). |
| **3** | **Simpson's Paradox & Heterogeneous Treatment Effect (HTE)** | `exp_prepaid_freeship_copy_v1` (`2027-07-01` → `2027-11-30`) tăng mạnh tỷ lệ chọn `prepaid_100` & giảm `COD Refusal Rate` ở ngoại tỉnh. **Tuy nhiên:** nhóm *Khách quen (Returning)* tăng hoàn tất đơn, còn nhóm *Khách mới lần đầu (First-time)* giảm hoàn tất checkout vì ngại chuyển khoản trước 100% — và vì khách mới chiếm ~75% lưu lượng, chỉ số gộp tổng thể bị kéo phẳng hoặc âm nhẹ! | Nếu chỉ nhìn số tổng hợp sẽ bỏ sót insight hoặc kết luận sai. Analyst bắt buộc phân rã theo **2 chiều (`New vs Returning` × `HCM vs External`)** để đề xuất bật copy có chọn lọc kèm huy hiệu bảo chứng (Trust Badges). |
| **4** | **Real-World Data Messiness (Dữ liệu bẩn & Điểm gãy SLA)** | • **`31 / 2,162 = 1.43%` duplicate payment webhook retries** ghi nhận tại `webhook_audit_events.csv` (bị ràng buộc `provider_tx_id UNIQUE` chặn ghi trùng tiền nhưng cần ETL đối soát cảnh báo).<br>• **`1,551 / 44,078 = 3.52%` null `utm_source`** (untagged traffic).<br>• **SLA Domino Cascade:** Tháng cao điểm vượt ngưỡng `96/120` đơn sản xuất (`2027-01`, `2027-03`, `2028-01`) làm `sla_breach_rate (>96h)` nhảy vọt lên `18.3%–30.2%`.<br>• **B2B Outliers:** Một số ít đơn `b2b_bulk` 10–30 khung kéo lệch Mean AOV so với Median AOV. | ETL phải phát hiện đủ webhook retries, null UTM và cảnh báo vượt trần công suất; báo cáo đơn giá phải dùng cả Median/IQR bên cạnh Mean AOV. |

---

## 5. Bảo mật, Pseudonymization & Randomization Scope

* **Deterministic Demo Pseudonymization:** Hằng số salt trong `analytics-engine/generator/generate_sandbox_data.py` chỉ dùng để tạo dữ liệu giả lập có thể tái lập (*Seed 2027*). Trong môi trường production thật, salt bắt buộc đọc từ khóa bí mật ngoài repo qua `private.app_secrets` / biến môi trường được quản lý quyền truy cập chặt chẽ.
* **Định nghĩa Zero-PII chính xác trên Web Sandbox:** Không thu tên, số điện thoại, email, địa chỉ hay ảnh chân dung. Demo chỉ lưu mã ẩn danh (`anonymous_user_id`, `session_id`) trong `localStorage`/`sessionStorage` của trình duyệt để minh họa telemetry.
* **Đơn vị ngẫu nhiên hóa A/B Test:** Cả hai thí nghiệm trong `run_ab_analysis.py` đều là **session-level experiment (`randomization_unit = session_id`)**; việc nâng cấp lên *visitor-level randomization* theo `anonymous_user_id` là hạng mục tách riêng. Phân loại `New` vs `Returning` được tính trên **toàn bộ lịch sử `page_view` của `analytics_fact_events`** (không lọc trước `experiment_id`).

---

## 6. Cách Chương 1 (GA4 & Olist) Nối Mạch Với Chương 2–4

Thay vì hiểu nhầm rằng "dùng Olist/GA4 để kiểm tra xem dữ liệu giả lập có giống thật không", vai trò chính xác của **Chương 1 (`real-world-validation/`)** là **Cơ sở Thực nghiệm Đầu vào (Real-World Anchor)** trước khi bắt tay thiết kế hệ thống cho Thiên Phú:
* **GA4 BigQuery (nửa đầu phễu — Pre-purchase):** Cho thấy khoảng cách tỷ lệ chuyển đổi thật giữa Desktop và Mobile cùng mức `7d/30d` Web Return Retention thực tế → lý do **Chương 2–3** thiết kế Room Visualizer 2D nhẹ trên trình duyệt và đặt **Guardrail `lcp_ms` trên Mobile** (Trap 2).
* **Olist Kaggle (nửa sau phễu — Fulfillment & Post-purchase):** Cho thấy điểm gãy thật khi giao trễ hạn (sụt review 1⭐), độ lệch AOV Mean vs Median, tỷ lệ hủy đơn và mức repeat mua lặp thấp → lý do **Chương 2–3** theo dõi **SLA `>96h` theo tải công suất**, cảnh báo quá tải 80%, và bóc tách rủi ro thanh toán / **Simpson's Paradox** (Trap 3 & Trap 4).
* **Nguyên tắc trả lời phỏng vấn:** Mọi con số **Business Insight** về hành vi khách hàng thật đều trích dẫn từ **Chương 1 (GA4 & Olist)**; mọi năng lực **Data Engineering, Schema Zero-PII, Statistical Rigor (SRM/HTE) và Mini-MOAT Text-to-SQL** đều chứng minh trực tiếp trên **Chương 2–4 (Thiên Phú Sandbox)**.
