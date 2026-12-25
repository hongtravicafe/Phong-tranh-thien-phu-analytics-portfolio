# A/B Test Readout & Product Decision Memo (Adversarial Anti-Bias Edition)

> **Lưu ý phương pháp luận:** Các thí nghiệm dưới đây được chạy trên **Adversarial SCM Sandbox (`analytics-engine/`, Seed 2027)** với 3 bẫy thực tế cố tình cài sẵn (*SRM bug 3 ngày đầu*, *Guardrail LCP mobile*, *Simpson's Paradox / HTE*) để kiểm chứng quy trình phân tích chặt chẽ, chống Hiệu ứng Hào Quang.
>
> **Đơn vị ngẫu nhiên hóa (Randomization Unit):** Cả hai thí nghiệm đều là **session-level experiment (`randomization_unit = session_id`)**. Việc chuyển sang *visitor-level randomization* theo `anonymous_user_id` là hạng mục tách riêng cho vòng nâng cấp sau. Phân loại `New` vs `Returning Visitors` trong HTE truy vấn `MIN(event_ts)` trên **toàn bộ lịch sử `page_view` của `analytics_fact_events`** (không lọc trước `experiment_id`).

---

## Experiment 1: `exp_visualizer_cta_v1` (`2027-03-01` → `2027-06-30`)

* **Giả thuyết:** Đưa nút *Room Visualizer 2D* lên vị trí nổi bật đầu Configurator sẽ tăng tỷ lệ dùng Visualizer và chuyển đổi đặt đơn, đặc biệt ở các khung lớn `L / XL`.
* **Bước 1 — Kiểm tra SRM (Sample Ratio Mismatch):**
  * Toàn kỳ (`2027-03-01` → `2027-06-30`): Control `5,135` vs Treatment `4,732` → **SRM FAIL** (`p = 4.9692e-05`).
  * Khoanh vùng theo ngày phát hiện lỗi cache Safari iOS trong **3 ngày đầu (`2027-03-01` → `2027-03-03`)**: Control `944` vs Treatment `523` (`p = 4.1870e-28`).
  * Sau khi loại 3 ngày lỗi (cửa sổ sạch `2027-03-04` → `2027-06-30`): Control `4,191` vs Treatment `4,209` → **SRM PASS** (`p = 0.8443`).
  * Statistical Power (tại MDE = 2.0pp): **`91.2%`**.
* **Bước 2 — Primary vs Guardrail Metrics (Cửa sổ sạch):**
  * **Visualizer Adoption:** `13.27%` → `22.48%` (**`+9.21 pp`**, `p = 0.0000e+00`).
  * **Session → Order Conversion (Tổng thể):** `7.32%` → `9.86%` (`+2.54 pp`, 95% CI `[+1.34, +3.73]`, `p = 3.4150e-05`).
  * **Nhóm không bị nghẽn thiết bị (`Desktop + Mid/High Mobile`):** `7.65%` → `10.85%` (**`+3.21 pp`**, `p = 1.1712e-05`).
  * **Guardrail Trade-off (`Low-End Mobile`):** Mean LCP tăng **`+646 ms`** (`2117ms` → `2764ms`, `p = 0.0000e+00`), làm Bounce Rate tăng **`+5.43 pp`** (`p = 6.2030e-03`).
* **Quyết định:** **CONDITIONAL SHIP — Roll out prominent Visualizer CTA ONLY after lazy-loading canvas assets to eliminate the +600ms LCP penalty on low-end mobile.**

---

## Experiment 2: `exp_prepaid_freeship_copy_v1` (`2027-07-01` → `2027-11-30`)

* **Giả thuyết:** Thẻ so sánh trực diện số tiền tiết kiệm khi *Trả trước 100% để được Freeship ngoại tỉnh* tại bước Checkout giúp tăng tỷ lệ chọn `prepaid_100` và giảm rủi ro bom COD.
* **Kiểm tra SRM:** Control `5,749` vs Treatment `5,695` → **PASS** (`p = 0.6137`).
* **Tác động Risk ngoại tỉnh (`external_3pl` orders):**
  * **`external_prepaid_100_share`:** `33.58%` → `58.28%` (**`+24.70 pp`**, `p = 2.7028e-05`).
  * **`cod_refusal_rate` ngoại tỉnh:** `2.92%` → `1.99%` (`-0.93 pp`, `p = 0.6076`).
* **Bẫy Simpson's Paradox & Heterogeneous Treatment Effect (Checkout → Order):**
  * **Chỉ số gộp toàn bộ Checkout:** `45.84%` → `45.25%` (**`-0.59 pp`**, `p = 0.8006`).
  * **Phân rã 1 — Khách mới lần đầu (`New Visitors`):** `44.42%` → `36.19%` (**`-8.23 pp`**, `p = 0.0111`) *(ngại trả trước 100% vì chưa đủ niềm tin)*.
  * **Phân rã 2 — Khách quay lại (`Returning Visitors`):** `47.37%` → `54.47%` (**`+7.10 pp`**, `p = 0.0357`) *(hưởng ứng mạnh ưu đãi Freeship)*.
* **Quyết định:** **TARGETED ROLLOUT — Do NOT ship aggressively to all visitors. Show 100%-Prepaid Freeship comparison card for Outer-Province Returning customers; pair with 48h Warranty & Trust Badges for First-time buyers.**
