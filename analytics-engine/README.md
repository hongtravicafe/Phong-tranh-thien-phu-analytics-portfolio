# `analytics-engine/` — Chương 3 & 4: Phòng Lab Kiểm Thử Adversarial SCM, ETL Automation & Mini-MOAT

Thư mục này triển khai **Chương 3 (Phòng Lab Kiểm thử ETL & A/B Test chống Bias)** và **Chương 4 (Mini-MOAT Text-to-SQL AI Agent)** cho dự án **Thiên Phú Calligraphy Gallery — Product & Data Analytics Portfolio (Non-Commercial Portfolio Sandbox)**, được thiết kế để xử lý các rủi ro thực tế rút ra từ **Chương 1 (`real-world-validation/`)**.

## 1. Cấu trúc module

- `docker-compose.yml` & `db/init_sandbox.sh`: Khởi chạy **PostgreSQL 16** nạp sẵn `../database/01`–`05`, mở login cho role read-only **`ai_analyst_readonly`** và nạp dữ liệu từ `data/load_generated.sql`.
- `generator/generate_sandbox_data.py`: **Adversarial Structural Causal Model (SCM) Data Engine** sinh 18 tháng dữ liệu (`2027-01-01` → `2028-06-30`, `44,078` sessions, `118,053` `web_events`, `3,346` orders, `31 / 2,162 = 1.43%` duplicate webhooks, `1,551 / 44,078 = 3.52%` null UTM) khớp 100% ràng buộc CHECK của `01_oltp_schema.sql`, dùng **Deterministic Demo Pseudonymization** (khóa công khai chỉ cho Seed 2027 giả lập; production phải đọc từ `private.app_secrets` / env) kèm **4 Adversarial Traps** chống Hiệu ứng Hào Quang (xem [METHODOLOGY_ANTI_BIAS.md](file:///c:/material%20for%20learning/Build%20sth%20crazy/METHODOLOGY_ANTI_BIAS.md)).
- `etl/dq_and_alerts.py`: Kiểm tra 8 lớp Data Quality, đối soát `payments` vs `fact_orders`, phát hiện duplicate webhooks & null UTM, quét **0% PII Leak** trên `analytics.*`, tự chạy $\chi^2$ bắt **SRM Bug**, và cảnh báo vượt trần công suất 80% (`96/120`) + trễ SLA (`>96h`).
- `experiments/run_ab_analysis.py`: Tính MDE/Power, đọc 2 **session-level A/B Tests (`randomization_unit = session_id`)** (`exp_visualizer_cta_v1` và `exp_prepaid_freeship_copy_v1`), cô lập SRM bug 3 ngày đầu Safari iOS, kiểm tra Guardrail LCP Mobile, phân loại `New` vs `Returning` theo **toàn bộ lịch sử `page_view`**, phân rã **Simpson's Paradox / HTE** và xuất **Decision Memo**.
- `mini_moat/`: Text-to-SQL AI Agent (`guardrails.py`, `agent.py`) dùng **`SQL AST (sqlglot) + Allowlist + Read-Only Execution`** nối **read-only** lên `analytics_*` / `analytics.*`, đi kèm **Core 30 (`eval_set_30.json`: Offline Semantic Baseline — 25/25 fixed analytical benchmark + 5/5 adversarial blocked)** và **Extended Robustness 6 (`eval_extended_6.json`: 2 paraphrase + 2 out-of-scope + 2 ambiguous)**.
- `tests/test_analytics_engine.py`: Bộ kiểm thử tự động `pytest` xác minh toàn bộ ràng buộc SQL, 4 Adversarial Traps, Zero-PII và benchmark Mini-MOAT.

## 2. Chạy nhanh toàn bộ Pipeline (0đ, không cần Docker vẫn chạy & kiểm chứng đủ)

```powershell
python analytics-engine/generator/generate_sandbox_data.py
python analytics-engine/etl/dq_and_alerts.py
python analytics-engine/experiments/run_ab_analysis.py
python analytics-engine/mini_moat/run_eval.py
pytest -v analytics-engine/tests/test_analytics_engine.py
```

## 3. Chạy trên PostgreSQL 16 thật bằng Docker Desktop (Tùy chọn)

1. Sinh dữ liệu trước bằng `python analytics-engine/generator/generate_sandbox_data.py`.
2. Bật Docker Desktop và chạy:
   ```powershell
   cd analytics-engine
   docker compose up -d
   ```
3. Container `thienphu_analytics_pg16` sẽ tự động chạy `database/01`–`05` và nạp toàn bộ CSV qua `data/load_generated.sql`.
