# Phương Pháp Luận Ngăn Thiên Lệch Tự Chứng Minh (Anti-Bias Methodology)

> **Tài liệu này công khai minh bạch cách kết hợp dữ liệu thị trường thật (Chương 1) và hệ thống tự thiết kế + dữ liệu mô phỏng (Chương 2–4) mà không rơi vào bẫy tự sinh dữ liệu rồi tự kết luận đẹp.**

---

## 1. Ranh giới tuyên bố trung thực theo 4 Chương

Nhiều dự án dùng mock data bị đánh giá thấp vì mắc lỗi **Circular Reasoning** (*tự gán uplift cố định rồi kết luận tính năng thắng*). Dự án giải quyết bằng mạch đi **Dữ liệu thật làm cơ sở (Chương 1) → Thiết kế hệ thống (Chương 2) → Simulated E-Commerce Experimentation Lab (Chương 3) → Read-Only SQL Query Router & `sqlglot` AST Guardrail (Chương 4)**:

| Hạng mục năng lực | **Chương 1: Real Public Datasets**<br>*(GA4 BigQuery + Olist 99,441 đơn thật)* | **Chương 2–4: Thiên Phú Sandbox**<br>*(Web Demo + Postgres + Simulated E-Commerce Experimentation Lab)* |
| :--- | :--- | :--- |
| **Vai trò** | **Cơ sở thực nghiệm đầu vào:** Khám phá tín hiệu thật trên hành trình mua hàng (*Mobile chiếm gần 40% traffic và CVR nhỉnh hơn Desktop*, *trễ SLA gắn liền với mức điểm đánh giá thấp hơn và tỷ lệ 1⭐ cao hơn*, *Repeat rate thấp*, *dữ liệu bẩn ngoài đời thực*). | **Thiết kế hệ thống & Phòng lab kiểm thử:** Xây dựng tracking, Star Schema Zero-PII, Semantic Layer (Ch.2); chạy **4 kịch bản kiểm thử** trong môi trường mô phỏng (Ch.3); đánh giá **Read-Only SQL Query Router & `sqlglot` AST Guardrail** (Ch.4). |
| **Được phép khẳng định** | • Phân tích Insight thật từ GA4 BigQuery & Olist (*SLA Delivery Delay Cliff*, hủy đơn/thanh toán, Clickstream Funnel, 7d/30d Web Retention).<br>• Làm sạch dữ liệu bẩn thật (duplicate reviews, missing timestamp, `customer_unique_id`, `UNNEST` GA4 `ga_session_id`). | • Tự thiết kế hệ thống End-to-End (`web_events` → OLTP → Star Schema Zero-PII → 14 Metrics Semantic Layer).<br>• Tự viết pipeline bắt *SRM*, *Guardrail LCP Mobile*, *Phân tích phân nhóm New vs Returning (khám phá / exploratory)*, *duplicate webhooks*.<br>• Đánh giá `Rule-Based Semantic SQL Router + sqlglot AST Guardrail + Read-Only SQLite` (Core 30 + Extended 6). |
| **KHÔNG được phép khẳng định** | Không bị giới hạn bởi quy mô nhỏ của một phòng tranh mới mở *(ghi rõ Olist không có bảng tồn kho/HTK)*. | **KHÔNG** tuyên bố đã khám phá hành vi mua tranh thư pháp thật ở Việt Nam, và **KHÔNG** gọi router offline là *"AI Agent đúng 100%"*. |

---

## 2. Lý do Power-Scaling 5× Trong Môi Trường Sandbox

* **Quy mô gốc của xưởng boutique:** Trần viết mới **`25 đơn/tháng`** (ngưỡng cảnh báo 80% = `20 đơn/tháng`). Nếu chỉ sinh 25 đơn/tháng thì cỡ mẫu quá nhỏ để kiểm định các thay đổi nhỏ.
* **Giải pháp minh bạch:** File gốc `database/02_seed_catalog_v1.sql` giữ nguyên `monthly_capacity_cap = 25`. Riêng trong môi trường sandbox (`analytics-engine/`), script `load_generated.sql` cấu hình **Power-Scaling 5×**:
  * `monthly_capacity_cap = 120` đơn viết mới/tháng (giữ nguyên tỷ lệ ngưỡng cảnh báo **80% = `96` đơn/tháng**).
  * Sinh **18 tháng (`2027-01-01` → `2028-06-30`, Seed 2027)** với **`44,813` phiên truy cập (`119,923 web_events`)**, **`3,453` đơn hàng**, doanh thu thực thu **`2,896,130,000 VNĐ`** — khớp trực tiếp từ `analytics-engine/reports/daily_dq_summary.json`.

---

## 3. Đồ Thị Nhân Quả (Structural Causal Model)

Bộ sinh dữ liệu (`analytics-engine/generator/generate_sandbox_data.py`) mô hình hóa chuỗi phụ thuộc giữa mùa vụ, nguồn truy cập, thiết bị, tải sản xuất và rủi ro thanh toán:

```mermaid
flowchart LR
    S["Mùa vụ VN (vn_season_tag)\nCận Tết • Khai Trương • Tân Gia"] --> Traffic["Lưu lượng & Nhu cầu\n(2.45x vào Cận Tết)"]
    UTM["Kênh vào (utm_source)\nGoogle • Zalo • QR • Community"] --> Device["Thiết bị (device_type)\nLow-end Mobile vs Non-low-end"]
    UTM --> Intent["Trạng thái khách\n(New vs Returning)"]
    Device --> Viz["Room Visualizer Mode\n(user_wall_photo vs preset vs none)"]
    Viz --> LCP["Tốc độ tải trang (lcp_ms)\n+ Bounce Guardrail"]
    Device --> LCP
    Intent --> Pay["Phương thức thanh toán\n(prepaid_100 vs deposit_30_cod vs cod_100)"]
    Zone["Khu vực giao (shipping_zone)\nHCM nội bộ vs Ngoại tỉnh 3PL"] --> Pay
    Pay --> CODRisk["COD Refusal & QR Abandonment"]
    Traffic --> Load["Tải sản xuất trong tháng\n(active_production_orders / 120)"]
    Load --> SLA["Thời gian viết & đóng khung\n(SLA > 96h khi quá tải)"]
    LCP --> Conv["Tỷ lệ đặt đơn (Conversion)"]
    Intent --> Conv
    Viz --> Conv
```

---

## 4. Bốn Kịch Bản Kiểm Thử Trong Simulated E-Commerce Experimentation Lab

> **Đơn vị ngẫu nhiên hóa & phân tích:** Cả hai thí nghiệm đều chạy **visitor-level randomization (`randomization_unit = anonymous_user_id`)**. Kết quả kiểm chứng trực tiếp trên SQLite cho thấy **`0` trường hợp đổi biến thể trong cùng `anonymous_user_id`**. Ghi chú giới hạn: *nhất quán biến thể giữa các session cùng `anonymous_user_id` (không khẳng định nhiễm chéo tuyệt đối 0% ngoài đời thực vì một người vẫn có thể đổi thiết bị hoặc trình duyệt khi chưa đăng nhập)*.
>
> **Nguồn gốc khuyến nghị phân tích:** Mọi khuyến nghị (`CONDITIONAL SHIP`, `TARGETED PILOT — Validate with Larger Sample`) đều là **`author_recommendation` (kết luận phân tích của tác giả dựa trên kiểm định thống kê & guardrail, không phải quyết định tự động của hệ thống)**.

| # | Kịch bản kiểm thử | Cơ chế & số liệu thực tế từ JSON (`Seed 2027`) | Yêu cầu đối với ETL & Analyst |
| :--- | :--- | :--- | :--- |
| **1** | **SRM — Lệch tỷ lệ chia nhóm 3 ngày đầu** | Trong `exp_visualizer_cta_v1`, toàn kỳ bị **SRM FAIL** (`3,360` Control vs `2,982` Treatment visitors, `p = 2.07e-06`). Kiểm định $\chi^2$ theo ngày **không hardcode ngày** tự động phát hiện 3 ngày lệch liên tiếp đầu kỳ (**`2027-03-01` → `2027-03-03`**: `736` vs `429`, `p = 2.37e-19`, tỷ trọng Control `62.59%–63.77%`). Cắt cửa sổ sạch từ **`2027-03-04`** đạt **SRM PASS** (`2,624` vs `2,553` visitors, `p = 0.3238`). *(Lưu ý Power: ở cỡ mẫu visitor-level `n ≈ 2,553/nhóm`, Statistical Power cho `MDE = 2.0 pp` là **`62.23%` (< mục tiêu 80%)**, nên dễ bỏ sót hiệu ứng nhỏ cỡ `2 pp`; mức tăng đo được `+2.98 pp (p = 0.0008)` cần đọc thận trọng.)* | Pipeline tự động quét $\chi^2$ theo từng ngày (`alpha = 0.001`), cô lập cửa sổ lỗi trước khi tính uplift. |
| **2** | **Guardrail Trade-off (LCP trên `low_end_mobile`)** | Trên cửa sổ sạch (visitor-level): Visualizer Adoption tăng `18.14% → 29.34%` (**`+11.20 pp`**, `p < 1e-12`); Order Conversion tổng thể tăng `10.14% → 13.12%` (**`+2.98 pp`**, `p = 0.0008`); nhóm **`non-low-end mobile`** tăng `11.00% → 13.93%` (**`+2.93 pp`**, `p = 0.0057`). **Tuy nhiên**, trên `low_end_mobile`, Mean LCP tăng **`+612.9 ms`** (`2124.5ms → 2737.4ms`, `p = 4.47e-298`, có ý nghĩa thống kê); Bounce Rate thay đổi `30.34% → 33.23%` (`+2.89 pp`, `p = 0.2615`, **chưa có ý nghĩa thống kê** ở `alpha = 0.05`). | Không bật toàn bộ một cách mù quáng. `author_recommendation`: **Conditional Ship** sau khi lazy-load canvas để xử lý `+612.9 ms` LCP. |
| **3** | **Phân tích phân nhóm New vs Returning (khám phá / exploratory)** | `exp_prepaid_freeship_copy_v1` (`SRM PASS`: `3,733` vs `3,683` visitors, `p = 0.5615`): tỷ trọng trả trước ngoại tỉnh (`external_prepaid_100_share`) tăng `34.62% → 57.24%` (**`+22.62 pp`**, `p = 6.78e-05`, có ý nghĩa thống kê). **`external_cod_refusal_rate`** (`4.49% → 0.66%`, `-3.83 pp`): kiểm định **two-sided Fisher's Exact Test** (`OR = 0.1410`, **`p = 0.0670 >= 0.05`**) **chưa đạt ngưỡng ý nghĩa thống kê** do số sự kiện nhỏ (`7/156` vs `1/152`) — chưa đủ bằng chứng kết luận giảm tỷ lệ từ chối COD. Ở `Checkout → Order` (`1,740` visitors phân loại **pre-treatment** theo mốc trước lần đầu tiếp xúc thí nghiệm `first_exp_ts > first_visit_ts`: **`89.37%` New [`1,555`]** và **`10.63%` Returning [`185`]**): tổng thể `48.87% → 47.67%` (`-1.20 pp`, `p = 0.6173`); **New Visitors** `49.18% → 47.00%` (`-2.18 pp`, `p = 0.3900`, **tín hiệu định hướng — chưa đạt `p < 0.05`**); **Returning Visitors** `46.24% → 53.26%` (`+7.02 pp`, `p = 0.3394`, **tín hiệu định hướng — chưa đạt `p < 0.05`**). **Kế hoạch cỡ mẫu vòng Pilot tiếp theo (pre-specified `MDE = 5.0 pp`, `α = 0.05` hai phía, `Power = 80%`, `153` ngày quan sát):** **New Visitors** cần `1,567/nhánh` (`3,134` tổng; `10.16 visitors/ngày` → **`~308.4 ngày` / `~10.3 tháng`**); **Returning Visitors** cần `1,568/nhánh` (`3,136` tổng; `1.21 visitors/ngày` → **`~2,593.6 ngày` / `~86.5 tháng`**). *Lưu ý: thời lượng ước tính (`308.4 ngày` / `2,593.6 ngày`) là cho 1 vòng pilot chạy mới hoàn toàn từ đầu; số quan sát hiện tại (`Đã có`: `1,555` và `185`) chỉ dùng để ước lượng lưu lượng khách/ngày, không gộp vào mẫu của pilot mới (nếu muốn tiếp tục trên mẫu sẵn có phải thiết kế lại theo kiểm định tuần tự / tính lại thời gian còn thiếu).* | Phân loại New/Returning Strictly **pre-treatment** (tránh rò rỉ biến sau tiếp xúc), dùng **Fisher's Exact Test** khi tần số kỳ vọng `< 5`, và tính cỡ mẫu Pilot bằng MDE định trước thay vì hiệu ứng quan sát. `author_recommendation`: **TARGETED PILOT — Validate with Larger Sample**. |
| **4** | **Simulated Data Messiness & Điểm gãy SLA (`>96h`)** | • **`40 / 2,261 = 1.77%` duplicate payment webhook retries** ghi nhận tại `webhook_audit_events.csv` (bị `provider_tx_id UNIQUE` chặn ghi trùng).<br>• **`1,553 / 44,813 = 3.47%` null `utm_source`** (untagged traffic).<br>• **5 tháng đạt/vượt ngưỡng 80% công suất (`>= 96/120` đơn sản xuất):** `2027-01` (`133`, trễ `28.74%`), `2027-03` (`141`, trễ `21.45%`), `2027-12` (`98`, trễ `8.52%`), `2028-01` (`163`, trễ `35.88%`), `2028-03` (`111`, trễ `16.92%`).<br>• Đơn `catalog` sẵn hàng không tính vào trần công suất viết. | ETL phát hiện đủ webhook retries, null UTM và cảnh báo vượt ngưỡng 80% công suất / SLA `>96h`. |

---

## 5. Bảo mật, Pseudonymization & Phạm vi Zero-PII

* **Deterministic Demo Pseudonymization:** Hằng số salt trong `analytics-engine/generator/generate_sandbox_data.py` chỉ phục vụ tái lập dữ liệu giả lập *Seed 2027*. Bản production bắt buộc đọc khóa bí mật ngoài repo qua `private.app_secrets` / biến môi trường.
* **Định nghĩa Zero-PII chính xác trên Web Sandbox:** Không thu tên, SĐT, email, địa chỉ hay ảnh chân dung. Demo chỉ lưu mã ẩn danh (`anonymous_user_id`, `session_id`) trong `localStorage`/`sessionStorage` để minh họa telemetry. Tính năng ướm tường **chọn ảnh tường cục bộ; ảnh không rời trình duyệt** (giữ trên bộ nhớ RAM qua `URL.createObjectURL()`).

---

## 6. Mạch nối Chương 1 (GA4 & Olist) → Chương 2–4

* **GA4 BigQuery (Pre-purchase, `359,847` phiên thật):** Mobile chiếm **`39.76%` traffic (`143,071` phiên)** và có tỷ lệ chuyển đổi nhỉnh hơn Desktop (**`1.39%` vs `1.32%`**, **`+0.07 pp`**; Checkout→Purchase **`44.59%` vs `43.01%`**), trong khi `30d Web Return Retention` giảm mạnh vào mùa cao điểm (`16.81% → 6.62%`). Vì Mobile là kênh chuyển đổi chủ lực gần 40% traffic, mọi độ trễ tốc độ tải trang (LCP) trên Mobile sẽ đánh thẳng vào nhóm khách có hiệu suất tốt nhất — đây là lý do đặt **Mobile LCP làm guardrail** ở Chương 3.
* **Olist Kaggle (Post-purchase, `99,441` đơn thật — không có HTK):** Trong dữ liệu quan sát Olist, đơn giao trễ `4–7 ngày` gắn liền với mức điểm đánh giá thấp hơn (`2.316★`, `53.02%` 1★ so với `4.294★`, `6.59%` 1★ ở nhóm đúng hạn); tỷ lệ mua lại thật qua `customer_unique_id` chỉ `3.04%`; AOV lệch phải mạnh (Mean `160.27` vs Median `105.28` BRL) — cơ sở theo dõi **SLA `>96h`**, cảnh báo công suất 80% và phân tích phân nhóm New vs Returning (khám phá / exploratory) ở Chương 2–3.
* **Chương 4 (`analytics-engine/mini_moat/`):** Định vị đúng là **`Read-Only SQL Query Router & sqlglot AST Guardrail`** (offline rule-based semantic routing + `sqlglot` AST allowlist + SQLite `?mode=ro`; `25/25` fixed analytical + `5/5` adversarial + tách riêng `6` câu mở rộng paraphrase / out-of-scope / ambiguous); `live_llm` chỉ là adapter tùy chọn khi cấp API key.
