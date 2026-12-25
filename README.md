# Thiên Phú Calligraphy Gallery — Product & Data Analytics Portfolio

### A four-chapter end-to-end case study

**Target roles:** Data Analyst / Product Analyst — Fintech & E-commerce  
**Live Demo:** [https://phong-tranh-thien-phu-analytics-por.vercel.app](https://phong-tranh-thien-phu-analytics-por.vercel.app) · **Repository:** [GitHub Public Portfolio](https://github.com/hongtravicafe/Phong-tranh-thien-phu-analytics-portfolio)

---

## Product Preview

| Mobile Gallery (`390×844`) | 2D Room Visualizer (2s Scale Calibration) | 4-Chapter Analytics Dashboard (`/insights`) |
| :---: | :---: | :---: |
| ![Mobile Gallery Home](docs/screenshots/mobile-home.png) | ![2D Room Visualizer](docs/screenshots/visualizer-2d.png) | ![Insights Dashboard](docs/screenshots/insights-dashboard.png) |

## 20-Second Executive Summary

- **Problem:** Online buyers of bespoke framed calligraphy hesitate over real wall scale, shipping damage, and delivery SLA delays — while portfolio analytics projects often suffer from circular reasoning ("mock data proving mock hypotheses").
- **What I Built:** An interactive non-commercial web gallery (`web-sandbox/`) with 24 real photographed artworks, a 2D Room Visualizer with 2-second reference-object scale calibration, a 3-tier Zero-PII PostgreSQL star schema (`database/`), an adversarial experimentation lab (`analytics-engine/`), and a read-only Text-to-SQL agent hardened with `sqlglot` AST guardrails.
- **Real Public Data (Chapter 1):** Grounded business pain points in **359,847 real GA4 BigQuery sessions** (92 days; Mobile 39.76% share, mature 30d web return 11.82%) and **99,441 real Olist orders** (SLA cliff: 4–7d late drops average review `4.294★ → 2.316★` and spikes 1★ reviews `6.59% → 53.02%`; true repeat rate `3.04%` via `customer_unique_id`). *Olist has no inventory/stock (HTK) table.*
- **Simulated Sandbox Data (Chapters 2–4):** Built an 18-month Structural Causal Model (**Seed 2027**: `44,078` sessions, `118,053` `web_events`, `3,346` orders, `1.43% [31/2,162]` duplicate webhook retries, `3.52% [1,551]` null-UTM sessions) with 4 adversarial traps (SRM Safari bug, +646.3ms Mobile LCP penalty, session-level Simpson's Paradox HTE, and SLA >96h peak capacity cascade).
- **How to Run & Live Demo:** Explore the live deployment at [https://phong-tranh-thien-phu-analytics-por.vercel.app](https://phong-tranh-thien-phu-analytics-por.vercel.app), inspect telemetry via the Header **Inspector** button, review operations via `/insights` → Sandbox Operations Demo, or run `pytest` & `npm run build` locally (commands below).

> **Non-Commercial & Zero-PII Declaration:** This portfolio sandbox processes no real payments and collects no customer names, phone numbers, emails, street addresses, or portrait uploads. The browser demo stores only anonymous identifiers (`anonymous_user_id`, `session_id`) in `localStorage`/`sessionStorage` to demonstrate live event telemetry. The sandbox generator uses **Deterministic Demo Pseudonymization** (a public salt strictly for reproducible synthetic Seed 2027 data); production deployments must load the secret salt from outside the repository (e.g., `private.app_secrets` or environment secrets).

---

## End-to-End Architecture

```mermaid
flowchart LR
    C1["Chapter 1: Real Public Data\nGA4 BigQuery (359,847 sessions)\nOlist (99,441 orders)"] --> C2["Chapter 2: Gallery & Warehouse\nweb-sandbox/ + database/\n3-Tier Zero-PII Star Schema"]
    C2 --> C3["Chapter 3: Adversarial SCM Lab\n44,078 sessions · 118,053 events\n3,346 orders (Seed 2027)"]
    C3 --> C4["Chapter 4: Mini-MOAT Text-to-SQL\nsqlglot AST + Allowlist + Read-Only\nCore 30 + Extended Robustness 6"]
```

---

## Chapter 1 — Real-World Market Validation (`real-world-validation/`)

*Data badge on live site: **Dữ liệu công khai thật · GA4 BigQuery & Olist***

### 1A. GA4 Google Merchandise Store (BigQuery Public Events — 92 Days)

| Metric | Value | Note |
| :--- | ---: | :--- |
| Total sessions | `359,847` | Session key built via `CONCAT(user_pseudo_id, '-', ga_session_id)` from `UNNEST(event_params)` |
| Total purchases / CVR | `4,848` (`1.35%`) | Pre-purchase clickstream coverage |
| Device traffic mix | Desktop `58.02%` / Mobile `39.76%` / Tablet `2.22%` | Desktop − Mobile CVR gap: `-0.07pp` |
| Mature web return retention | 7d `8.56%` / 30d `11.82%` | Drops sharply for peak holiday cohorts (`16.81% → 6.62%`) |

### 1B. Olist Brazilian E-Commerce (`99,441` Real Orders)

| Metric | Value | Note |
| :--- | ---: | :--- |
| Total / Delivered orders | `99,441` / `96,470` | Unfulfilled canceled/unavailable: `1,234` (`1.24%`) |
| True unique customers | `94,990` | Deduplicated via `customer_unique_id` (vs `99,441` `customer_id` rows) |
| Late delivery share | `8.11%` | Actual delivered timestamp > estimated delivery date |
| **SLA Delivery Delay Cliff** | **4–7d late: `2.316★` (`53.02%` 1★)** | On-time baseline: `4.294★` (`6.59%` 1★); >14d late: `1.709★` (`69.55%` 1★) |
| AOV skew (BRL) | Mean `160.27` / Median `105.28` / P95 `449.49` | Mean is `+52.2%` above Median due to right-tail orders |
| Credit card share | `73.92%` (`3.51x` avg installments) | Followed by Boleto `19.04%`, Voucher `5.56%`, Debit `1.47%` |
| Repeat purchase rate | `3.04%` overall (30d `1.31%` / 90d `2.03%`) | Computed strictly on `customer_unique_id` |
| Data hygiene handled | `551` duplicate reviews deduped | `8` delivered orders missing timestamp; `160` missing `order_approved_at` |

**Explicit scope limitation:** Olist begins at order placement and **contains no physical inventory or raw-material stock (HTK) table**.

---

## Chapter 2 — Interactive Web Sandbox & 3-Tier Zero-PII Warehouse (`web-sandbox/`, `database/`)

*Data badge on live site: **Dữ liệu mô phỏng · Sandbox Seed 2027***

- **Frontend (`web-sandbox/`):** Vite + React 18 + TypeScript + Tailwind CSS + Recharts featuring:
  - **24 real photographed calligraphy artworks** with Dual-Tone switching (`Bright Minimalist` vs `Warm East Asian Tea Room`).
  - **2D Room Visualizer** using **22/24 wall-mountable cutout artworks** across **7 calibrated room scenes** (`px_per_cm` + `hang_zone`) plus client-side wall photo upload with 2-second reference-object calibration (`0` bytes uploaded).
  - **Pricing & Shipping Configurator v1** across 4 service lines (`catalog`, `custom_text`, `blindbox_reading`, `b2b_bulk`) with real-time shipping rules, inner-vs-outer frame dimension notes, 3 Demo Personas, and unchecked-by-default Blind-box consent.
  - **Mobile-first polish (`390×844`):** single header Event Inspector button, 2-line Hero caption with dark gradient scrim, horizontal swipe Hero thumbnails (`Tâm`, `Gia Hòa`, `Cha Mẹ`), Mobile Bottom Sheet detail view, `210–300ms` crossfade transitions, single-fire `IntersectionObserver` scroll-reveal, and full `prefers-reduced-motion` compliance.
- **Database (`database/`):** 3-tier PostgreSQL 16 architecture (`public.*` + `private.*` vault → anonymous `analytics.*` star schema in **Revenue-only, single-artisan mode** → 14 standardized metrics semantic layer).
- **Security & Privacy Note:**
  - **Deterministic Demo Pseudonymization:** The generator's public salt exists solely to reproduce synthetic **Seed 2027** data. Production must inject the secret salt externally (`private.app_secrets` / env secret).
  - **Accurate Browser Zero-PII Definition:** No names, phone numbers, emails, street addresses, or portrait photos are collected or transmitted. The demo stores only anonymous IDs (`anonymous_user_id`, `session_id`) in browser `localStorage`/`sessionStorage` to drive telemetry inspection.

---

## Chapter 3 — Adversarial SCM Lab & Experimentation (`analytics-engine/`)

*Data badge on live site: **Dữ liệu mô phỏng · Sandbox Seed 2027***

Single-source dataset metrics from `analytics-engine/reports/daily_dq_summary.json` (18 months: `2027-01-01` → `2028-06-30`, Seed 2027, **Power-Scaling 5×** cap `25 → 120` production orders/month keeping the `80%` warning ratio):

| Metric | Value |
| :--- | ---: |
| `total_sessions` | `44,078` |
| `total_web_events` | `118,053` |
| `total_orders` | `3,346` |
| `realized_revenue_vnd` | `2,630,340,000 VND` |
| `duplicate_event_uuids` / `regex_pii_hits` | `0` / `0` |
| Duplicate webhook retries blocked | `31 / 2,162` (`1.43%`) |
| Null `utm_source` sessions | `1,551 / 44,078` (`3.52%`) |

### Four Adversarial Traps & Statistical Rigor

> **Experimentation Design Disclosure:** Both experiments are **session-level experiments (`randomization_unit = session_id`)**; migrating to visitor-level randomization (`anonymous_user_id`) is scoped as a separate follow-up. Returning vs New visitor status is classified using **`MIN(event_ts)` across the full `page_view` history of `analytics_fact_events`** (no `experiment_id` filter).

1. **Trap 1 — Sample Ratio Mismatch (`exp_visualizer_cta_v1`):** Full window fails SRM (`5,135` vs `4,732`, `p = 4.97e-05`). Daily slicing isolates a 3-day Safari iOS cache skew (`2027-03-01..03`: `944` vs `523`, `p = 4.19e-28`). Clean window (`>= 2027-03-04`) passes SRM (`4,191` vs `4,209`, `p = 0.8443`, statistical power `@ 2pp MDE = 91.23%`).
2. **Trap 2 — Mobile LCP Guardrail Trade-off:** Treatment raises Visualizer adoption (`+9.21pp`, `p < 1e-12`) and overall order CVR (`+2.54pp`, `p = 3.42e-05`), **but** slows low-end mobile mean LCP by **`+646.3ms`** (`2117.2ms → 2763.6ms`) and increases bounce rate **`+5.44pp`** (`p = 0.0062`). **Decision:** *CONDITIONAL SHIP* (lazy-load canvas assets first).
3. **Trap 3 — Simpson's Paradox / HTE (`exp_prepaid_freeship_copy_v1`, SRM PASS `p = 0.6137`):** Overall `Checkout → Order` looks flat (`-0.60pp`, `p = 0.8006`), while `external_prepaid_100_share` jumps **`+24.70pp`** (`33.58% → 58.28%`, `p = 2.70e-05`). Segmenting by full-history visitor status reveals opposite effects:
   - **New visitors (`n = 915`):** `44.42% → 36.19%` (**`-8.23pp`**, `p = 0.0111`) — hesitation to prepay 100% on first visit.
   - **Returning visitors (`n = 877`):** `47.37% → 54.47%` (**`+7.10pp`**, `p = 0.0357`) — strong uptake of prepaid freeship.
   - **Decision:** *TARGETED ROLLOUT* (prepaid freeship comparison card for Returning customers; 48h warranty & trust badges for New visitors).
4. **Trap 4 — Messiness & Peak Capacity SLA (`>96h`):** Three months exceed the `120` production-order cap (`2027-01`: `124` / `25.62%` breach; `2027-03`: `133` / `18.34%` breach; `2028-01`: `142` / `30.19%` breach). Ready-stock `catalog` orders do not consume writing capacity.

For full causal DAG & anti-bias framing, see [METHODOLOGY_ANTI_BIAS.md](METHODOLOGY_ANTI_BIAS.md).

---

## Chapter 4 — Read-Only Text-to-SQL Agent & Guardrails (`analytics-engine/mini_moat/`)

*Data badge on live site: **Dữ liệu mô phỏng · Sandbox Seed 2027***

- **Guardrail Architecture:** **`SQL AST (sqlglot) + Allowlist + Read-Only Execution`**
  - Parses every generated query via `sqlglot.parse()` using dialect-specific AST (`sqlite` / `postgres`).
  - Allows strictly **1** `SELECT` / `WITH` / `UNION` statement; blocks DML/DDL, `SELECT INTO`, multi-statements, SQL comments (`--`, `/* */`), cross-catalog access, quoted forbidden schemas/tables (e.g., `"public"."customers"`, `` `orders` ``, `"private"."app_secrets"`), and forbidden columns (`phone_normalized`, `cost_price_vnd`, `artist_id`, `pii_hash_salt`).
  - Executes exclusively over SQLite read-only URI (`?mode=ro`) / PostgreSQL `ai_analyst_readonly` with automatic outer `LIMIT`.
- **Two Separately Reported Evaluation Suites (0 VND Offline):**
  1. **Core 30 Benchmark (`eval_set_30.json`):** **`Offline Semantic Baseline — 25/25 fixed analytical benchmark + 5/5 adversarial blocked`** (`100%` SQL execution, `100%` ground-truth match, `100%` adversarial block rate). *This measures a deterministic offline baseline over fixed analytical routes — not general open-ended LLM accuracy.*
  2. **Extended Robustness 6 (`eval_extended_6.json` — Reported Separately):**
     - **Answered correctly (Paraphrase):** **`2 / 2`** (`X01` revenue/orders paraphrase, `X02` COD refusal paraphrase).
     - **Refused or Clarification Requested:** **`4 / 4`** (`2 / 2` Out-of-Scope schema boundary refusals for physical inventory/HTK and COGS/net profit; `2 / 2` Ambiguous timeframe queries returning `needs_clarification` instead of guessing).

---

## Repository Structure

```text
├── web-sandbox/             # Interactive gallery, 2D Visualizer, Configurator, /insights & /ops
├── database/                # PostgreSQL 16 DDL (01–05), Zero-PII views & metrics_catalog.yaml
├── analytics-engine/        # Adversarial SCM generator, DQ/SRM, A/B readout, sqlglot Mini-MOAT & tests
├── real-world-validation/   # GA4 BigQuery SQL + Olist cleaning/analysis scripts, reports & tests
├── docs/screenshots/        # Product screenshots referenced in this README
└── METHODOLOGY_ANTI_BIAS.md # Detailed causal graph, Power-Scaling & security disclosures
```

## Quick Start (Local)

```bash
# 1. Run Python verification suites (sqlglot + DQ/SRM + A/B + Mini-MOAT + GA4/Olist tests)
pip install -r analytics-engine/requirements.txt
pytest -v analytics-engine/tests/ real-world-validation/tests/

# 2. Run the web sandbox locally
cd web-sandbox
npm install
npm run dev
```

*(Optional: regenerate the 18-month Seed 2027 dataset locally via `python analytics-engine/generator/generate_sandbox_data.py` and re-run `dq_and_alerts.py`, `run_ab_analysis.py`, `mini_moat/run_eval.py`. Raw Olist CSVs ~119 MB and local SQLite files are intentionally excluded from this public repository.)*
