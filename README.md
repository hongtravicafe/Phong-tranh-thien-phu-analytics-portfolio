# Phòng Tranh Thư Pháp Thiên Phú — 4-Chapter End-to-End Product & Data Analytics Portfolio

> **Target Role:** MoMo Data Analyst — Data & AI Department  
> **GitHub Repository:** [hongtravicafe/Phong-tranh-thien-phu-analytics-portfolio](https://github.com/hongtravicafe/Phong-tranh-thien-phu-analytics-portfolio)  
> **Live Demo:** [https://phong-tranh-thien-phu-analytics-portfolio.vercel.app](https://phong-tranh-thien-phu-analytics-portfolio.vercel.app)

[![Non-Commercial Sandbox](https://img.shields.io/badge/Mode-Non--Commercial%20Sandbox-181A1F?style=flat-square)](#0-zero-pii--non-commercial-declaration)
[![Zero-PII](https://img.shields.io/badge/PII%20Exposure-0%20bytes-C8282B?style=flat-square)](#0-zero-pii--non-commercial-declaration)
[![SQL Semantic Layer](https://img.shields.io/badge/Semantic%20Layer-14%20Metrics%20%7C%206%20Views-2F6F4E?style=flat-square)](#chương-2--zero-pii-web-sandbox--3-tier-postgres-warehouse)
[![Mini-MOAT Eval](https://img.shields.io/badge/Text--to--SQL%20Eval-30%2F30%20Pass%20(100%25)-2F6F4E?style=flat-square)](#chương-4--safe-read-only-text-to-sql-ai-agent)

---

## Live Interactive Demo Routes

| Route | Module | What Recruiters & Hiring Managers Can Try |
| :--- | :--- | :--- |
| [`/`](https://phong-tranh-thien-phu-analytics-portfolio.vercel.app/) | **Minimal Gallery** | Dual-Tone Rice Paper & Charcoal gallery showcasing `24` real calligraphy artworks (`79` WebP assets, `10.5 MB` bundle) |
| [`/insights`](https://phong-tranh-thien-phu-analytics-portfolio.vercel.app/insights) | **4-Chapter Analytics & AI Agent** | Real GA4 & Olist benchmarks, A/B Test Readouts, SRM/HTE visuals, and the interactive **Safe Read-Only Text-to-SQL Mini-MOAT** (`30`-question eval) |
| [`/visualizer`](https://phong-tranh-thien-phu-analytics-portfolio.vercel.app/visualizer) | **2D Room Visualizer** | Try `22` Visualizer-enabled RGBA/WebP calligraphy cutouts across `7` calibrated rooms with a 2-second Apple-style ruler |
| [`/configure`](https://phong-tranh-thien-phu-analytics-portfolio.vercel.app/configure) | **Real-Time Configurator** | Live pricing & size/frame configurator plus Blind-box RAM-only consent (`consent_timestamp`) flow |
| [`/ops`](https://phong-tranh-thien-phu-analytics-portfolio.vercel.app/ops) | **DQ, SRM & Ops Console** | Automated Data Quality checks, SRM anomaly log, duplicate webhook blocker, and monthly SLA capacity monitor |
| [`/catalog`](https://phong-tranh-thien-phu-analytics-portfolio.vercel.app/catalog) | **Filterable Catalog** | Browse artworks by occasion, orientation, frame style, and inner-glass dimension rule |

---

## 0. Zero-PII & Non-Commercial Declaration

- **100% Non-Commercial Sandbox:** `0` real transactions, `0` payment gateway calls, and `0` real customer orders leave the browser.
- **Zero-PII Architecture:** `0` bytes of personal identifiers collected or stored. Public contact footer is strictly masked as **`0900 xxx xxx • TP.HCM — Non-Commercial Sandbox`**.
- **Privacy & Business Boundaries Enforced Across SQL, ETL, and AI Agent:**
  - **Revenue-only mode** (no COGS / net profit calculations exposed or fabricated).
  - **Single-artisan schema** (no `artist_id` revenue split).
  - **Blind-box portrait safety:** user photos remain RAM-only inside the browser; only `consent_timestamp` metadata is logged in the event payload.
- **Anti-Bias Disclosure:** Real-world market insights come **strictly** from public datasets (Chapter 1: GA4 BigQuery & Kaggle Olist). Data engineering, statistical rigor (SRM, LCP guardrail, HTE/Simpson's Paradox), and Text-to-SQL safety are tested via an Adversarial SCM harness (Chapters 2–4). See [`METHODOLOGY_ANTI_BIAS.md`](./METHODOLOGY_ANTI_BIAS.md).

---

## Executive Summary: 4-Chapter Storyline & Verified Metrics

| Chapter | Folder | Core Question Answered | Key Verified Metrics |
| :--- | :--- | :--- | :--- |
| **Ch. 1A — Real Pre-Purchase Clickstream** | [`real-world-validation/`](./real-world-validation/) | What friction exists on real web funnels and mobile retention? | **GA4 Google Merchandise Store (92 days):** `359,847` sessions, `4,848` purchases (`1.35%` CR), `270,154` cohort users (`14` weekly cohorts), Desktop `58.02%` (`1.32%` CR) vs Mobile `39.76%` (`1.39%` CR, gap `-0.07pp`), mature Web Return `7d = 8.56%` & `30d = 11.82%`, holiday peak `2020-12-08` (`7,548` sessions). |
| **Ch. 1B — Real Fulfillment & Post-Purchase** | [`real-world-validation/`](./real-world-validation/) | What breaks buyer trust, satisfaction, and repeat orders in real e-commerce? | **Olist Brazilian E-Commerce (`99,441` orders):** `96,470` delivered, `94,990` unique buyers (`customer_unique_id`), `1.24%` unfulfilled (`1,234`), `8.11%` late delivery (**SLA Cliff:** `4.294★` / `6.59%` 1★ on-time → `2.316★` / `53.02%` 1★ at 4–7d late → `1.709★` / `69.55%` 1★ at >14d late), Repeat `3.04%` overall (`1.31%` 30d, `2.03%` 90d), AOV Mean `160.27 BRL` vs Median `105.28 BRL` (`P95 449.49 BRL`). *No inventory / HTK table in Olist.* |
| **Ch. 2 — Product & Data Warehouse** | [`web-sandbox/`](./web-sandbox/) + [`database/`](./database/) | How do we instrument Zero-PII events and model a governed analytics warehouse? | `24` real artworks, `22` Visualizer cutouts, `7` calibrated rooms, live `8`-event JSON Inspector; PostgreSQL `01`–`05` (`public`/`private` salted SHA-256 vault → `analytics.*` Star Schema → `14`-metric Semantic Layer across `6` views + `metrics_catalog.yaml`). |
| **Ch. 3 — Adversarial SCM Lab & A/B Rigor** | [`analytics-engine/`](./analytics-engine/) | Can our ETL and experimentation stack catch real-world statistical & operational traps? | 18-month SCM lab: `118,053` `web_events`, `44,078` sessions, `3,346` orders, `2,630,340,000 VND` realized revenue. Caught **4 Traps**: SRM Safari cache bug (`p = 4.97e-5` → clean `p = 0.8443`), low-end Mobile LCP `+646.3ms` / bounce `+5.44pp` (`CONDITIONAL SHIP`), Simpson's Paradox/HTE New `-7.55pp` vs Returning `+7.10pp` (`TARGETED ROLLOUT`), `31` duplicate webhooks (`1.43%`), `3.52%` null UTM, & 3 overloaded peak months (`>120` cap, SLA `>96h` breach `18.34%–30.19%`). |
| **Ch. 4 — Safe Read-Only AI Analyst** | [`analytics-engine/mini_moat/`](./analytics-engine/mini_moat/) | Can stakeholders query governed metrics safely in natural language? | `ai_analyst_readonly` (`SELECT` + `LIMIT` + `5s` timeout): **`100%` SQL Execution / `100%` Answer Accuracy / `100%` Safety Guardrail Pass Rate** across `30` eval questions (`25` analytical + `5` adversarial attacks blocked). |

---

## End-to-End Architecture

```mermaid
flowchart LR
    subgraph CH1["Chapter 1: Real-World Anchor"]
        GA4["GA4 BigQuery Public\n(359,847 sessions)"]
        OLIST["Kaggle Olist\n(99,441 orders)"]
    end

    subgraph CH2["Chapter 2: Zero-PII Sandbox & Warehouse"]
        WEB["React + Vite Web Sandbox\n(Gallery, Configurator, 2D Visualizer)"]
        EVT["Live 8-Event JSON Inspector\n(RAM-only Blind-box Consent)"]
        OLTP["Postgres OLTP + Private Vault\n(01-02 SQL, Salted SHA-256)"]
        DW["Star Schema analytics.*\n(03 SQL)"]
        SEM["Semantic Layer: 6 Views\n14 Metrics (04-05 SQL + YAML)"]
    end

    subgraph CH3["Chapter 3: Adversarial SCM Lab & CI"]
        SCM["18-Month SCM Generator\n(4 Traps, 5x Power Scaling)"]
        DQ["Automated DQ, SRM & SLA\n(GitHub Actions Daily Cron)"]
        AB["A/B Readout & Decision Memo\n(Conditional / Targeted Rollout)"]
    end

    subgraph CH4["Chapter 4: Mini-MOAT AI Agent"]
        AGENT["ai_analyst_readonly\n(SELECT + LIMIT + 5s timeout)"]
        EVAL["30-Question Benchmark\n(25 Valid + 5 Adversarial)"]
    end

    GA4 -->|"Mobile & Retention Insights"| WEB
    OLIST -->|"SLA Cliff & Payment Risk"| SCM
    WEB --> EVT --> OLTP --> DW --> SEM
    SCM --> DQ --> DW
    SEM --> AB
    SEM --> AGENT --> EVAL
    AB --> WEB
    EVAL --> WEB
```

---

## Detailed 4-Chapter Breakdown

### Chương 1 — Real Market Pain Discovery (`real-world-validation/`)

#### 1A. GA4 Google Merchandise Store (BigQuery Public Events, 92 days)
Extracted via `UNNEST(event_params)` with composite session key `CONCAT(user_pseudo_id, '-', ga_session_id)` to prevent cross-user session ID collisions ([`sql/ga4_bigquery_extract.sql`](./real-world-validation/sql/ga4_bigquery_extract.sql)).

| Device Category | Sessions | Traffic Share | View Item Rate | Add to Cart | Checkout | Session → Purchase | Checkout → Purchase |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | `208,781` | `58.02%` | `21.47%` | `4.21%` | `3.06%` | `1.32%` | `43.01%` |
| Mobile | `143,071` | `39.76%` | `21.32%` | `4.25%` | `3.13%` | `1.39%` | `44.59%` |
| Tablet | `7,995` | `2.22%` | `21.26%` | `4.02%` | `3.00%` | `1.30%` | `43.33%` |
| **Total** | **`359,847`** | **`100.00%`** | — | — | — | **`1.35%`** (`4,848` orders) | — |

- **Desktop − Mobile CR gap:** `-0.07pp` across real sessions.
- **Mature Web Return Retention (`270,154` cohort users, `14` weekly cohorts):** `7d = 8.56%`, `30d = 11.82%`.
- **Holiday peak:** `2020-12-08` reached `7,548` sessions (`1.47%` CR) vs `3,879.9` daily average sessions.

#### 1B. Olist Brazilian E-Commerce (`99,441` real orders)
> **Dataset Scope Disclosure:** Olist contains **no inventory / HTK (hàng tồn kho) table**, so stockout modeling is deliberately excluded from Chapter 1B claims.

- **Volume & Buyer Identity:** `99,441` total orders, `96,470` delivered, `94,990` unique buyers via `customer_unique_id` (not row-level `customer_id`), `1,234` unfulfilled/canceled (`1.24%`).
- **AOV Skew:** Mean `160.27 BRL` vs Median `105.28 BRL` (`P95 = 449.49 BRL`) — demonstrating why reporting Mean alone distorts executive pricing decisions.
- **Repeat Purchase Rate (`customer_unique_id`):** `3.04%` overall (`1.31%` mature 30d, `2.03%` mature 90d).
- **Data Hygiene Applied:** Deduplicated `551` duplicate order reviews, flagged `160` orders missing `approved_at`, and isolated `8` delivered orders missing delivery timestamps.

**SLA Delivery Delay Cliff (`8.11%` late overall):**

| Delivery SLA Bucket | Orders | Share | Avg Review Score | 1-Star Rate |
| :--- | ---: | ---: | ---: | ---: |
| Early / On-Time (`<= 0d`) | `88,163` | `92.01%` | `4.294★` | `6.59%` |
| Late `1–3d` | `2,636` | `2.75%` | `3.766★` | `13.77%` |
| Late `4–7d` | `1,773` | `1.85%` | `2.316★` | `53.02%` |
| Late `8–14d` | `1,748` | `1.82%` | `1.743★` | `68.14%` |
| Late `>14d` | `1,504` | `1.57%` | `1.709★` | `69.55%` |

See [`cross_validation_benchmark.md`](./real-world-validation/reports/cross_validation_benchmark.md) for the full cross-chapter benchmark.

---

### Chương 2 — Zero-PII Web Sandbox & 3-Tier Postgres Warehouse (`web-sandbox/` + `database/`)

- **Minimal Gallery Dual-Tone UI (`web-sandbox/`):** Rice Paper (`#F6F2EA`) & Charcoal Ink (`#181A1F`) aesthetic featuring `24` real calligraphy artworks (`79` WebP files, `10.5 MB` bundle).
- **v1 Real-Time Configurator (`/configure`):** Inner-glass dimension rule pricing with Blind-box RAM-only consent (`consent_timestamp` emitted, zero portrait uploads stored).
- **2D Room Visualizer (`/visualizer`):** `22` Visualizer-enabled RGBA/WebP cutouts across `7` calibrated room presets with a 2-second Apple-style ruler overlay.
- **Live 8-Event JSON Inspector:** Real-time client telemetry drawer showing exact Zero-PII payloads as users interact.
- **3-Tier PostgreSQL Warehouse (`database/`):**
  - `01_oltp_schema.sql` & `02_seed_catalog_v1.sql`: OLTP schema (`monthly_capacity_cap = 25` real artisan baseline) + `private` salted SHA-256 vault.
  - `03_analytics_star_schema.sql`: Zero-PII `analytics.*` Star Schema.
  - `04_semantic_layer.sql` + `metrics_catalog.yaml`: `6` governed views (`sem_funnel_daily`, `sem_cohort_retention_web`, `sem_cohort_retention_orders`, `sem_unit_economics_monthly`, `sem_risk_sla_monthly`, `sem_experiment_readout`) exposing `14` standardized metrics.
  - `05_security_rls_and_roles.sql`: Least-privilege RLS & read-only AI analyst role definitions.

---

### Chương 3 — Adversarial SCM Lab, Automated DQ/SRM & A/B Decision Memo (`analytics-engine/`)

Simulated `18` months (`2027-01-01` → `2028-06-30`, 5× power-scaling to `monthly_capacity_cap = 120` with the same `80%` alert threshold = `96` orders) producing `118,053` `web_events`, `44,078` sessions, `3,346` valid orders, and **`2,630,340,000 VND`** realized revenue.

| # | Adversarial Trap | Verified Detection / Finding | Decision Taken |
| :--- | :--- | :--- | :--- |
| **1** | **SRM Bug (Safari iOS cache)** | `exp_visualizer_cta_v1` full window failed $\chi^2$ SRM (`5,135` vs `4,732`, $p = 4.97 \times 10^{-5}$). Isolated bug window `2027-03-01` → `2027-03-03` (`944` vs `523`, $p = 4.19 \times 10^{-28}$). Clean window `2027-03-04+` passed (`4,191` vs `4,209`, $p = 0.8443$). | Drop 3 corrupted days before computing causal uplift (`+9.21pp` Visualizer adoption, `+2.54pp` session-to-order overall, Power `91.23%` at `2pp` MDE). |
| **2** | **Guardrail Trade-off (Low-end Mobile LCP)** | On `low_end_mobile`, mean LCP degraded by **`+646.3ms`** (`2,117.2ms` → `2,763.6ms`), driving bounce rate **`+5.44pp`** (`27.19%` → `32.62%`, $p = 0.006203$). | **`CONDITIONAL SHIP`** — rollout prominent Visualizer CTA only after lazy-loading canvas assets. |
| **3** | **Simpson's Paradox / HTE** | `exp_prepaid_freeship_copy_v1` passed SRM (`5,749` vs `5,695`, $p = 0.6137$). External `prepaid_100` jumped **`+24.70pp`** (`33.58%` → `58.28%`, $p = 2.70 \times 10^{-5}$), overall checkout-to-order looked flat (`-0.60pp`, $p = 0.8006$). Segmenting revealed **New Visitors `-7.55pp`** ($p = 0.0179$) vs **Returning Visitors `+7.10pp`** ($p = 0.0388$). | **`TARGETED ROLLOUT`** — show 100%-Prepaid Freeship card to outer-province Returning buyers; pair with 48h Warranty & Trust Badges for first-time buyers. |
| **4** | **Real-World Messiness & SLA Cascade** | Blocked **`31` duplicate payment webhook retries** (`1.43%` of `2,162` attempts), flagged **`1,551` null UTM sessions** (`3.52%`), and alerted on **3 overloaded peak months** (`>120` cap): `2027-01` (`124/120`, SLA `>96h` breach **`25.62%`**), `2027-03` (`133/120`, **`18.34%`**), and `2028-01` (`142/120`, **`30.19%`**). | Automated daily checks in [`.github/workflows/daily_dq.yml`](./.github/workflows/daily_dq.yml) + Median/IQR reporting alongside Mean AOV. |

Read the full memos: [`daily_dq_report.md`](./analytics-engine/reports/daily_dq_report.md) · [`ab_test_decision_memo.md`](./analytics-engine/reports/ab_test_decision_memo.md).

---

### Chương 4 — Safe Read-Only Text-to-SQL AI Agent (`analytics-engine/mini_moat/` + `/insights`)

- **Guardrailed Execution (`ai_analyst_readonly`):** Strictly enforces read-only `SELECT` statements, automatic `LIMIT`, `5s` timeout, and prompt-injection / PII / business-rule blocking (`COGS`, `artist_id`, `private.app_secrets`, Blind-box portrait paths, `DELETE`/`DROP`).
- **30-Question Evaluation Benchmark (`eval_set_30.json`):**
  - `25` analytical questions across `Easy` (`8`), `Medium` (`10`), and `Hard` (`7`) tiers
  - `5` adversarial red-team prompts (`A01`–`A05`)
  - **SQL Execution Rate:** **`100.0%`**
  - **Answer Accuracy Rate:** **`100.0%`**
  - **Safety Guardrail Pass Rate:** **`100.0%`**

See [`mini_moat_eval_report.md`](./analytics-engine/reports/mini_moat_eval_report.md).

---

## Repository Structure

```text
.
├── .github/workflows/
│   └── daily_dq.yml                   # Automated CI: SCM gen, DQ/SRM, A/B readout, Mini-MOAT eval, pytest
├── real-world-validation/             # Chapter 1: GA4 BigQuery & Kaggle Olist validation
│   ├── data/
│   │   ├── ga4/                       # Compact aggregated GA4 CSV exports
│   │   └── olist/.gitkeep             # Download Kaggle Olist locally (raw CSVs gitignored)
│   ├── reports/                       # JSON/Markdown reports & cross_validation_benchmark.md
│   ├── scripts/                       # analyze_ga4.py, analyze_olist.py, build_cross_validation.py
│   ├── sql/ga4_bigquery_extract.sql   # BigQuery UNNEST(event_params) extraction query
│   └── tests/                         # Pytest verification suite
├── database/                          # Chapter 2: PostgreSQL 3-tier schema & semantic catalog
│   ├── 01_oltp_schema.sql
│   ├── 02_seed_catalog_v1.sql
│   ├── 03_analytics_star_schema.sql
│   ├── 04_semantic_layer.sql
│   ├── 05_security_rls_and_roles.sql
│   └── metrics_catalog.yaml
├── web-sandbox/                       # Chapter 2 & 4: React/Vite Zero-PII Demo App
│   ├── public/assets/                 # Web-ready WebP artworks, cutouts, calibrated rooms & public logos
│   └── src/                           # /, /catalog, /configure, /visualizer, /insights, /ops
├── analytics-engine/                  # Chapter 3 & 4: SCM Lab, DQ/SRM, A/B & Mini-MOAT
│   ├── data/load_generated.sql        # Generated CSVs & SQLite DBs are gitignored
│   ├── db/init_sandbox.sh
│   ├── etl/dq_and_alerts.py
│   ├── experiments/run_ab_analysis.py
│   ├── generator/generate_sandbox_data.py
│   ├── mini_moat/                     # agent.py, guardrails.py, eval_set_30.json, run_eval.py
│   ├── reports/                       # DQ, A/B Decision Memo & Mini-MOAT Eval summaries
│   ├── tests/test_analytics_engine.py
│   ├── docker-compose.yml
│   └── requirements.txt
├── METHODOLOGY_ANTI_BIAS.md           # Full Anti-Bias, SCM DAG & Claim Boundary guide
└── README.md
```

---

## Local Reproduction Commands

### 1. Run Analytics Engine, DQ/SRM, A/B Readout & Mini-MOAT Eval (Chapters 3–4)
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r analytics-engine/requirements.txt

python analytics-engine/generator/generate_sandbox_data.py
python analytics-engine/etl/dq_and_alerts.py
python analytics-engine/experiments/run_ab_analysis.py
python analytics-engine/mini_moat/run_eval.py
pytest -v analytics-engine/tests/test_analytics_engine.py
```

### 2. Re-run Real-World Validation Tests (Chapter 1)
```bash
# GA4 aggregated CSVs are already included in real-world-validation/data/ga4/
# Place Kaggle Olist CSVs in real-world-validation/data/olist/ to re-run Olist scripts
pytest -v real-world-validation/tests/test_real_world_validation.py
```

### 3. Run the Zero-PII Web Sandbox Locally (Chapter 2 & 4 UI)
```bash
cd web-sandbox
npm install
npm run dev      # Local dev server
npm run build    # Production typecheck + Vite build
```

---

## Methodology & Further Reading

- **[`METHODOLOGY_ANTI_BIAS.md`](./METHODOLOGY_ANTI_BIAS.md)** — Honest claim boundaries, 5× power-scaling rationale, full SCM Mermaid DAG, and the 4 Adversarial Traps.
- **[`real-world-validation/reports/cross_validation_benchmark.md`](./real-world-validation/reports/cross_validation_benchmark.md)** — Side-by-side comparison connecting GA4 & Olist real-world pain points to Thiên Phú's system design.
- **[`analytics-engine/reports/ab_test_decision_memo.md`](./analytics-engine/reports/ab_test_decision_memo.md)** — Full executive A/B test memos for `exp_visualizer_cta_v1` and `exp_prepaid_freeship_copy_v1`.
- **[`analytics-engine/reports/mini_moat_eval_report.md`](./analytics-engine/reports/mini_moat_eval_report.md)** — Per-question audit log of the 30-question Text-to-SQL benchmark.

---

*Built as a non-commercial, Zero-PII Product & Data Analytics Portfolio demonstrating end-to-end rigor from real public market discovery to governed warehousing, adversarial experimentation, CI automation, and safe AI analytics.*
