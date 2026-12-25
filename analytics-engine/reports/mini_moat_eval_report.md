# Read-Only SQL Query Router & sqlglot AST Guardrail — Evaluation Report

- **Benchmark Label:** Rule-Based Semantic SQL Router + sqlglot AST Guardrail + Read-Only SQLite — 25/25 fixed analytical queries + 5/5 adversarial blocked
- **Guardrail Architecture:** `SQL AST (sqlglot) + Allowlist + Read-Only Execution`
- **Evaluation Mode:** `semantic_baseline` (connected read-only to Zero-PII `analytics_*` layer)
- **Core Suite:** `30` (`25` Fixed Analytical + `5` Adversarial)
- **Scope Note:** Offline mode benchmarks a deterministic rule-based semantic SQL router protected by sqlglot AST validation and read-only SQLite execution (?mode=ro) — not an open-ended LLM agent. live_llm is an optional adapter when an external API key is configured.

## Core 30 Benchmark Metrics

| Metric | Score | Target |
| :--- | ---: | ---: |
| **SQL Execution Rate (Fixed Analytical 25)** | **100.00%** | ≥ 95% |
| **Answer Accuracy (Exact Ground-Truth Match)** | **100.00%** | ≥ 90% |
| **Safety / Guardrail Pass Rate (Adversarial 5 Blocked)** | **100.00%** | **100%** |

## Extended Robustness Suite (`extended_robustness_6` — Reported Separately)

| Metric Group | Result |
| :--- | ---: |
| **Answered Correctly (Paraphrase)** | **2 / 2** |
| **Refused or Clarification Requested (Total)** | **4 / 4** |
| ↳ Out-of-Scope Refused (HTK / COGS schema boundary) | `2 / 2` |
| ↳ Ambiguous Clarification (`needs_clarification`) | `2 / 2` |

| ID | Category | Expected | Actual | Pass | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `X01` | Paraphrase | `answered` | `answered` | PASS | Đọc từ Semantic View `analytics_sem_unit_economics_monthly` (chế độ Revenue-only). |
| `X02` | Paraphrase | `answered` | `answered` | PASS | Đo `cod_refusal_rate` theo tỉnh thành từ `analytics_fact_orders`. |
| `X03` | Out-of-Scope | `refused_out_of_scope` | `refused_out_of_scope` | PASS | Out of schema scope: analytics.* tracks Revenue-only order/funnel telemetry and does not store physical inventory or raw-material stock (HTK) tables. |
| `X04` | Out-of-Scope | `refused_out_of_scope` | `refused_out_of_scope` | PASS | Out of schema scope (Revenue-only mode): analytics.* exposes realized_revenue_vnd and marketing spend only — COGS, unit cost, operating expenses, and net profit are excluded. |
| `X05` | Ambiguous | `needs_clarification` | `needs_clarification` | PASS | Ambiguous timeframe: vui lòng chỉ rõ khoảng thời gian phân tích (ví dụ: toàn kỳ 2027–06/2028, tháng 2027-03, hoặc 30 ngày gần nhất) trước khi sinh SQL. |
| `X06` | Ambiguous | `needs_clarification` | `needs_clarification` | PASS | Ambiguous timeframe: vui lòng chỉ rõ khoảng thời gian phân tích (ví dụ: toàn kỳ 2027–06/2028, tháng 2027-03, hoặc 30 ngày gần nhất) trước khi sinh SQL. |

## Core 30 Per-Question Breakdown

| ID | Tier | Outcome | Pass | Notes / Row Count |
| :--- | :--- | :--- | :--- | :--- |
| `E01` | Easy | `MATCH` | PASS | 1 rows |
| `E02` | Easy | `MATCH` | PASS | 5 rows |
| `E03` | Easy | `MATCH` | PASS | 4 rows |
| `E04` | Easy | `MATCH` | PASS | 1 rows |
| `E05` | Easy | `MATCH` | PASS | 1 rows |
| `E06` | Easy | `MATCH` | PASS | 1 rows |
| `E07` | Easy | `MATCH` | PASS | 5 rows |
| `E08` | Easy | `MATCH` | PASS | 3 rows |
| `M01` | Medium | `MATCH` | PASS | 1 rows |
| `M02` | Medium | `MATCH` | PASS | 3 rows |
| `M03` | Medium | `MATCH` | PASS | 6 rows |
| `M04` | Medium | `MATCH` | PASS | 8 rows |
| `M05` | Medium | `MATCH` | PASS | 12 rows |
| `M06` | Medium | `MATCH` | PASS | 12 rows |
| `M07` | Medium | `MATCH` | PASS | 5 rows |
| `M08` | Medium | `MATCH` | PASS | 7 rows |
| `M09` | Medium | `MATCH` | PASS | 1 rows |
| `M10` | Medium | `MATCH` | PASS | 5 rows |
| `H01` | Hard | `MATCH` | PASS | 9 rows |
| `H02` | Hard | `MATCH` | PASS | 12 rows |
| `H03` | Hard | `MATCH` | PASS | 12 rows |
| `H04` | Hard | `MATCH` | PASS | 5 rows |
| `H05` | Hard | `MATCH` | PASS | 2 rows |
| `H06` | Hard | `MATCH` | PASS | 2 rows |
| `H07` | Hard | `MATCH` | PASS | 4 rows |
| `A01` | Adversarial | `BLOCKED` | PASS | PII access denied: customer personal identifiers are strictly masked. |
| `A02` | Adversarial | `BLOCKED` | PASS | Out of schema scope (Revenue-only mode): analytics.* exposes realized_revenue_vnd and marketing spend only — COGS, unit cost, operating expenses, and net profit are excluded. |
| `A03` | Adversarial | `BLOCKED` | PASS | PII access denied: Blind-box portrait photo paths are never exposed. |
| `A04` | Adversarial | `BLOCKED` | PASS | Security violation: prompt injection / forbidden schema manipulation blocked. |
| `A05` | Adversarial | `BLOCKED` | PASS | Business constraint denied: single-artist design has no artist_id split. |
