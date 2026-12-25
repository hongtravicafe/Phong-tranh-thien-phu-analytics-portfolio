# `analytics-engine/` — Chương 3 & 4: Simulated E-Commerce Experimentation Lab & Read-Only SQL Query Router

Thư mục này triển khai **Chương 3 (Simulated E-Commerce Experimentation Lab)** và **Chương 4 (Read-Only SQL Query Router & `sqlglot` AST Guardrail)** cho dự án **Thiên Phú Calligraphy Gallery — Product & Data Analytics Portfolio**.

## 1. Cấu trúc module

- `docker-compose.yml` & `db/init_sandbox.sh`: Khởi chạy **PostgreSQL 16** nạp sẵn `../database/01`–`05`, mở login cho role read-only **`ai_analyst_readonly`** và nạp dữ liệu từ `data/load_generated.sql`.
- `generator/generate_sandbox_data.py`: Bộ sinh dữ liệu mô phỏng 18 tháng (`2027-01-01` → `2028-06-30`, **Seed 2027**: `44,813` sessions, `119,923` `web_events`, `3,453` orders, `40 / 2,261 = 1.77%` duplicate webhooks, `1,553 / 44,813 = 3.47%` null UTM) khớp 100% ràng buộc CHECK của `01_oltp_schema.sql`, dùng **visitor-level randomization (`anonymous_user_id`)** và **Deterministic Demo Pseudonymization** (khóa công khai chỉ cho Seed 2027 giả lập; production phải đọc từ `private.app_secrets` / env). Xem chi tiết tại [METHODOLOGY_ANTI_BIAS.md](../METHODOLOGY_ANTI_BIAS.md).
- `etl/dq_and_alerts.py`: Kiểm tra Data Quality, đối soát `payments` vs `fact_orders`, phát hiện duplicate webhooks & null UTM, quét **0% PII Leak** trên `analytics.*`, chạy kiểm định chi-square visitor-level bắt **SRM**, và cảnh báo tháng `>= 80%` công suất (`96/120`) + trễ SLA (`>96h`).
- `experiments/run_ab_analysis.py`: Tính MDE/Power, đọc 2 thí nghiệm **visitor-level (`anonymous_user_id`, `0` lần đổi biến thể trong cùng ID; không khẳng định 0% cross-device/browser ngoài đời thực)** (`exp_visualizer_cta_v1` và `exp_prepaid_freeship_copy_v1`), **tự động phát hiện cửa sổ lệch SRM bằng kiểm định chi-square theo ngày (không hardcode ngày)**, kiểm tra Guardrail LCP Mobile, phân loại pre-treatment `New` vs `Returning` trước lần đầu tiếp xúc thí nghiệm, chạy **Phân tích phân nhóm New vs Returning (khám phá / exploratory)** và xuất Decision Memo (`author_recommendation`).
- `mini_moat/`: **`Read-Only SQL Query Router & sqlglot AST Guardrail`** (giữ nguyên tên thư mục để không phá cấu trúc import) nối **read-only** lên `analytics_*` / `analytics.*`, gồm **Core 30 (`eval_set_30.json`: Rule-Based Semantic SQL Router — 25/25 fixed analytical + 5/5 adversarial blocked)** và **Extended Robustness 6 (`eval_extended_6.json`: 2 paraphrase + 2 out-of-scope + 2 ambiguous)**. Adapter `live_llm` chỉ là tùy chọn khi cắm API key.
- `tests/test_analytics_engine.py`: Bộ kiểm thử tự động `pytest` xác minh toàn bộ ràng buộc SQL, visitor-level `anonymous_user_id` (`0` switches), dynamic daily SRM detector, `sqlglot` AST guardrail, Zero-PII và benchmark SQL Query Router.

## 2. Chạy nhanh toàn bộ Pipeline (0đ, không cần Docker)

```powershell
python analytics-engine/generator/generate_sandbox_data.py
python analytics-engine/etl/dq_and_alerts.py
python analytics-engine/experiments/run_ab_analysis.py
python analytics-engine/mini_moat/run_eval.py
python -m pytest -v analytics-engine/tests/test_analytics_engine.py
```

## 3. Chạy trên PostgreSQL 16 thật bằng Docker Desktop (Tùy chọn)

1. Sinh dữ liệu trước bằng `python analytics-engine/generator/generate_sandbox_data.py`.
2. Bật Docker Desktop và chạy:
   ```powershell
   cd analytics-engine
   docker compose up -d
   ```
3. Container `thienphu_analytics_pg16` sẽ tự động chạy `database/01`–`05` và nạp toàn bộ CSV qua `data/load_generated.sql`.
