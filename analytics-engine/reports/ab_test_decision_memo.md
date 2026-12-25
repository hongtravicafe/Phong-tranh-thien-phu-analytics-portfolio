# A/B Test Readout & Decision Memo (Simulated E-Commerce Experimentation Lab)

> **Lưu ý phương pháp luận:** Các thí nghiệm dưới đây chạy trên **Simulated E-Commerce Experimentation Lab (`analytics-engine/`, Seed 2027)** với 3 kịch bản kiểm thử (*lệch tỷ lệ chia nhóm 3 ngày đầu*, *guardrail tốc độ LCP mobile*, *Phân tích phân nhóm New vs Returning — khám phá / exploratory*) để ngăn thiên lệch tự chứng minh khi dùng dữ liệu mô phỏng.
>
> **Đơn vị ngẫu nhiên hóa (Randomization Unit):** **Visitor-level (`anonymous_user_id`)**. Số trường hợp đổi biến thể trong cùng `anonymous_user_id`: `0` (Exp 1) và `0` (Exp 2). Nhất quán biến thể giữa các session cùng anonymous_user_id (0 lần đổi biến thể trong cùng ID); không khẳng định nhiễm chéo tuyệt đối 0% ngoài đời thực vì một người chưa đăng nhập vẫn có thể đổi thiết bị hoặc trình duyệt.
>
> **Nguồn gốc khuyến nghị:** author_recommendation (kết luận phân tích của tác giả dựa trên kiểm định thống kê & guardrail, không phải quyết định tự động của hệ thống).

---

## Experiment 1: `exp_visualizer_cta_v1` (`2027-03-01` → `2027-06-30`)

* **Giả thuyết:** Đưa nút *Room Visualizer 2D* lên vị trí nổi bật tăng tỷ lệ sử dụng Visualizer và chuyển đổi đặt đơn.
* **Bước 1 — Tự động phát hiện SRM bằng kiểm định chi-square theo ngày (không hardcode ngày):**
  * Toàn kỳ (visitor-level): Control `3,360` vs Treatment `2,982` → **SRM FAIL** (`p = 2.0691e-06`).
  * Cửa sổ lệch liên tiếp đầu kỳ tự phát hiện (**`2027-03-01` → `2027-03-03`**, `3` ngày, ngưỡng `alpha = 0.001`): Control `736` vs Treatment `429` (`p = 2.3738e-19`).
  * Cửa sổ sạch (**từ `2027-03-04`**): Control `2,624` vs Treatment `2,553` → **SRM PASS** (`p = 0.3238`).
  * Statistical Power (tại MDE = 2.0pp): **`62.23%`**. *Power ở MDE 2 pp là 62.23% (< mục tiêu 80%), nên dễ bỏ sót hiệu ứng nhỏ cỡ 2 pp; mức tăng đo được +2.98 pp (p = 0.0008) cần đọc thận trọng.*
* **Bước 2 — Primary vs Guardrail Metrics (Visitor-level, cửa sổ sạch):**
  * **Visualizer Adoption:** `18.14%` → `29.34%` (**`+11.20 pp`**, 95% CI `[+8.90, +13.50]`, `p = 0.0000e+00`).
  * **Order Conversion (Tổng thể):** `10.14%` → `13.12%` (**`+2.98 pp`**, 95% CI `[+1.24, +4.73]`, `p = 8.0338e-04`).
  * **Nhóm không phải low-end mobile:** `11.00%` → `13.93%` (**`+2.93 pp`**, `p = 5.7018e-03`).
  * **Guardrail Trade-off (`low_end_mobile`):** Mean LCP tăng **`+612.9 ms`** (`2124.5ms` → `2737.4ms`, `p = 4.4706e-298`), Bounce Rate thay đổi **`30.34%` → `33.23%` (`+2.89 pp`**, `p = 0.2615`).
* **Khuyến nghị phân tích của tác giả (`author_recommendation`):** CONDITIONAL SHIP (Khuyến nghị của tác giả) — Chỉ mở rộng CTA Room Visualizer nổi bật sau khi lazy-load tài nguyên canvas để xử lý độ trễ +612.9ms LCP trên low-end mobile.

---

## Experiment 2: `exp_prepaid_freeship_copy_v1` (`2027-07-01` → `2027-11-30`)

* **Giả thuyết:** Thẻ so sánh tiết kiệm khi *Trả trước 100% để được Freeship ngoại tỉnh* tại bước Checkout giúp tăng tỷ lệ chọn `prepaid_100`.
* **Kiểm tra SRM (visitor-level):** Control `3,733` vs Treatment `3,683` → **PASS** (`p = 0.5615`).
* **Tác động đơn ngoại tỉnh (`external_3pl` orders):**
  * **`external_prepaid_100_share`:** `34.62%` → `57.24%` (**`+22.62 pp`**, 95% CI `[+11.78, +33.47]`, `p = 6.7783e-05`) — có ý nghĩa thống kê.
  * **`external_cod_refusal_rate` (`fisher_exact_two_sided`, `OR = 0.1410`):** `4.49%` → `0.66%` (`-3.83 pp`, `Fisher p = 0.0670`) — Fisher's exact test chưa đạt ngưỡng ý nghĩa α = 0.05 (p = 0.0670, cỡ mẫu sự kiện nhỏ 7/156 vs 1/152) — chưa đủ bằng chứng thống kê kết luận giảm tỷ lệ từ chối COD.
* **Phân tích phân nhóm New vs Returning (khám phá / exploratory — New vs Returning Subgroup Analysis (Exploratory), `Checkout → Order`):**
  * **Cơ sở phân loại:** `pre_treatment_first_exposure (first_exp_ts > global_first_page_view_ts; phân loại New/Returning dựa trên lịch sử page_view trước lần đầu tiếp xúc thí nghiệm)`
  * **Cơ cấu mẫu checkout thực tế:** `1,555` New (`89.37%`) vs `185` Returning (`10.63%`), tổng `1,740` visitors.
  * **Chỉ số gộp toàn bộ Checkout:** `48.87%` → `47.67%` (**`-1.20 pp`**, `p = 0.6173`, chưa có ý nghĩa thống kê).
  * **Phân nhóm 1 — Khách mới lần đầu (`New Visitors`, pre-treatment):** `49.18%` → `47.00%` (`-2.18 pp`, 95% CI `[-7.14, +2.79]`, `p = 0.3900`) — *tín hiệu định hướng, chưa đạt `p < 0.05`*.
  * **Phân nhóm 2 — Khách quay lại (`Returning Visitors`, pre-treatment):** `46.24%` → `53.26%` (`+7.02 pp`, 95% CI `[-7.35, +21.40]`, `p = 0.3394`) — *tín hiệu định hướng, chưa đạt `p < 0.05`*.
* **Kế hoạch cỡ mẫu vòng Pilot tiếp theo (pre-specified `MDE = 5.0 pp`, `α = 0.05`, `Power = 80%`, thời lượng hiện tại `153` ngày):**

| Phân nhóm Checkout (pre-treatment) | `p0` (Control) | `n / nhánh` | Tổng `n` cần | `n` đã có | Lưu lượng/ngày | Thời gian chạy ước tính |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **New Visitors** | `49.18%` | `1,567` | `3,134` | `1,555` | `10.16` | **`308.4` ngày (`~10.3` tháng)** |
| **Returning Visitors** | `46.24%` | `1,568` | `3,136` | `185` | `1.21` | **`2593.6` ngày (`~86.5` tháng)** |

> *Lưu ý bảng Pilot:* Thời lượng ước tính (308.4 ngày / 2,593.6 ngày) là cho 1 vòng pilot chạy mới hoàn toàn từ đầu; số quan sát hiện tại (Đã có) chỉ dùng để ước lượng lưu lượng khách/ngày, không gộp vào mẫu của pilot mới (nếu muốn tiếp tục trên mẫu sẵn có phải thiết kế lại theo kiểm định tuần tự / tính lại thời gian còn thiếu).

* **Khuyến nghị phân tích của tác giả (`author_recommendation`):** TARGETED PILOT — Validate with Larger Sample (Khuyến nghị của tác giả) — Chỉ tỷ trọng trả trước 100% ở đơn ngoại tỉnh (+22.62 pp, p = 6.78e-05) đạt ý nghĩa thống kê rõ rệt; còn chênh lệch Checkout→Order giữa nhóm New (-2.18 pp, p = 0.3900) vs Returning (+7.02 pp, p = 0.3394) theo phân loại pre-treatment và tỷ lệ từ chối COD (Fisher exact p = 0.0670) mới dừng ở mức giả thuyết định hướng, cần kiểm chứng bằng vòng Pilot cỡ mẫu lớn hơn theo kế hoạch cỡ mẫu MDE 5 pp.
