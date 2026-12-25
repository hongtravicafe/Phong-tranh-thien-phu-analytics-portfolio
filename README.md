# Thiên Phú Calligraphy Gallery — Product & Data Analytics Portfolio

### A four-chapter end-to-end case study

**Target roles:** Data Analyst / Product Analyst — Fintech & E-commerce  
**Live Demo:** [https://phong-tranh-thien-phu-analytics-por.vercel.app](https://phong-tranh-thien-phu-analytics-por.vercel.app) · **Repository:** [GitHub Public Portfolio](https://github.com/hongtravicafe/Phong-tranh-thien-phu-analytics-portfolio)

---

## Key Findings

- Mobile drives `39.76%` of `359,847` GA4 sessions with higher CVR than Desktop (`1.39%` vs `1.32%`), while in observational Olist data (`99,441` orders), `4–7d` late deliveries are associated with lower review scores (`2.316★` vs `4.294★` on-time; `53.02%` vs `6.59%` 1★).
- After filtering an auto-detected 3-day SRM skew (`p = 2.37e-19`), the visualizer CTA lifts conversion `+2.98 pp` (`p = 0.0008`; `62.23%` power @ 2pp MDE caveat) at `+612.9 ms` low-end mobile LCP cost (`CONDITIONAL SHIP`).
- Prepaid freeship copy lifts outer-province `prepaid_100` share `+22.62 pp` (`p = 6.78e-05`) while pre-treatment subgroup C→O (`p = 0.39` / `0.34`) and COD refusal (`Fisher p = 0.0670`) remain directional (`TARGETED PILOT`), and the `sqlglot` AST router passes `30/30` core + `6/6` robustness checks.

---

## 20-Second Executive Summary

- **Problem:** Buyers of framed calligraphy hesitate over real wall scale, shipping damage, and delivery delays — while portfolio analytics projects often suffer from circular reasoning ("mock data proving mock hypotheses").
- **What I Built:** A non-commercial gallery (`web-sandbox/`) with 24 photographed artworks, a 2D Room Visualizer (**local wall-photo selection; image stays in browser memory**), a 3-tier Zero-PII PostgreSQL schema (`database/`), a **Simulated E-Commerce Experimentation Lab** (`analytics-engine/`), and a **Read-Only SQL Query Router & `sqlglot` AST Guardrail**.
- **Real Public Data (Chapter 1):** **359,847 GA4 BigQuery sessions** (92 days) and **99,441 Olist orders** (no inventory/HTK table exists in Olist).
- **Simulated Sandbox Data (Chapters 2–4):** 18-month **Seed 2027** dataset (`44,813` sessions, `119,923` `web_events`, `3,453` orders, `2,896,130,000 VND` realized revenue, `1.77% [40/2,261]` duplicate webhook retries, `3.47% [1,553]` null-UTM sessions) with **visitor-level randomization (`anonymous_user_id`, `0` variant switches within ID)**.
- **How to Run:** Explore [https://phong-tranh-thien-phu-analytics-por.vercel.app](https://phong-tranh-thien-phu-analytics-por.vercel.app), inspect telemetry via the Header **Inspector** button, or run `pytest` and `npm run dev` locally below.

> **Non-Commercial & Zero-PII Declaration:** This portfolio sandbox processes no real payments and collects no customer names, phone numbers, emails, street addresses, or portrait uploads. The browser demo stores only anonymous identifiers (`anonymous_user_id`, `session_id`) in `localStorage`/`sessionStorage` to demonstrate telemetry. The data generator uses **Deterministic Demo Pseudonymization** (public salt solely for reproducible synthetic Seed 2027 data); production systems must load secret salts outside the repository (e.g., `private.app_secrets` or environment secrets).

---

## Product Preview (Stacked for Mobile & Desktop)

### 1. Mobile Gallery (`390×844`)
Single header Inspector button, concise 2-line hero caption, horizontal swipe thumbnails, and mobile bottom-sheet detail view. [Open full-size image](docs/screenshots/mobile-home.png)

![Mobile Gallery Home](docs/screenshots/mobile-home.png)

### 2. 2D Room Visualizer (2s Scale Calibration)
22/24 wall-mountable artworks across 10 calibrated room scenes (with size-aware room filtering) plus local wall-photo selection (image stays in browser memory). [Open full-size image](docs/screenshots/visualizer-2d.png)

![2D Room Visualizer](docs/screenshots/visualizer-2d.png)

### 3. 4-Chapter Analytics Dashboard (`/insights`)
Clear real-vs-simulated data provenance badges, recruiter quick-access links, visitor-level A/B & exploratory subgroup readouts, and SQL router evaluation results. [Open full-size image](docs/screenshots/insights-dashboard.png)

![Insights Dashboard](docs/screenshots/insights-dashboard.png)

---

## End-to-End Architecture

```mermaid
flowchart LR
    C1["Chapter 1: Real Public Data\nGA4 BigQuery (359,847 sessions)\nOlist (99,441 orders)"] --> C2["Chapter 2: Gallery & Warehouse\nweb-sandbox/ + database/\n3-Tier Zero-PII Star Schema"]
    C2 --> C3["Chapter 3: Simulated E-Commerce\nExperimentation Lab (Seed 2027)\n44,813 sessions · 3,453 orders"]
    C3 --> C4["Chapter 4: Read-Only SQL Query Router\n& sqlglot AST Guardrail\nCore 30 + Extended 6"]
```

---

## Chapter 1 — Real-World Market Validation (`real-world-validation/`)

*Data badge on live site: **Dữ liệu công khai thật · GA4 BigQuery & Olist***

### 1A. GA4 Google Merchandise Store (BigQuery Public Events — 92 Days)

| Metric | Value | Note |
| :--- | ---: | :--- |
| Total sessions | `359,847` | Session key built via `CONCAT(user_pseudo_id, '-', ga_session_id)` from `UNNEST(event_params)` |
| Total purchases / CVR | `4,848` (`1.35%`) | Pre-purchase clickstream coverage |
| Device traffic & CVR | Mobile `39.76%` (`143,071`, **`1.39%`**) vs Desktop `58.02%` (`208,781`, `1.32%`) | Mobile converts **`+0.07 pp`** higher (Checkout→Purchase `44.59%` vs `43.01%`) |
| Mature web return retention | 7d `8.56%` / 30d `11.82%` | Drops sharply for peak holiday cohorts (`16.81% → 6.62%`) |

**Why Mobile LCP is guarded:** Because Mobile represents nearly 40% of total sessions and converts slightly higher than Desktop, any page-load regression on Mobile penalizes a top-performing conversion segment.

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

- **Frontend (`web-sandbox/`):** Vite + React 18 + TypeScript + Tailwind CSS + Recharts with 24 photographed calligraphy artworks, Dual-Tone switching, 2D Room Visualizer (**22/24** cutout artworks across **10** calibrated room scenes with size-aware room filtering + **local wall-photo selection; image stays in browser memory**), Configurator v1 across 4 service lines, explicit **`Triện: Thiên Đức`** seal label next to the brand logo, single-fire scroll-reveal, and full `prefers-reduced-motion` support.
- **Database (`database/`):** 3-tier PostgreSQL 16 schema (`public.*` + `private.*` vault → anonymous `analytics.*` star schema in **Revenue-only, single-artisan mode** → 14 standardized metrics semantic layer).

---

## Chapter 3 — Simulated E-Commerce Experimentation Lab (`analytics-engine/`)

*Data badge on live site: **Dữ liệu mô phỏng · Sandbox Seed 2027***

Single-source dataset metrics from `analytics-engine/reports/daily_dq_summary.json` (18 months: `2027-01-01` → `2028-06-30`, Seed 2027, **Power-Scaling 5×** cap `25 → 120` production orders/month keeping the `80%` warning ratio):

| Metric | Value |
| :--- | ---: |
| `total_sessions` | `44,813` |
| `total_web_events` | `119,923` |
| `total_orders` | `3,453` |
| `realized_revenue_vnd` | `2,896,130,000 VND` |
| `duplicate_event_uuids` / `regex_pii_hits` | `0` / `0` |
| Duplicate webhook retries blocked | `40 / 2,261` (`1.77%`) |
| Null `utm_source` sessions | `1,553 / 44,813` (`3.47%`) |

### Visitor-Level Experimentation (`anonymous_user_id`) & Four Test Scenarios

> **Randomization & Consistency Disclosure:** Both experiments randomize and analyze at **visitor level (`anonymous_user_id`)**, with **`0` variant switches within the same `anonymous_user_id`**. Variant consistency holds strictly within `anonymous_user_id`; this does **not** claim 0% real-world cross-device/browser contamination for logged-out users.
>
> **Recommendation Attribution:** All experiment recommendations (`CONDITIONAL SHIP`, `TARGETED PILOT — Validate with Larger Sample`) are explicit **`author_recommendation` conclusions by the author based on tests and guardrails — not automated system decisions.**

1. **Scenario 1 — Dynamic Daily SRM Detection (`exp_visualizer_cta_v1`):** Full window fails visitor-level SRM (`3,360` vs `2,982`, `p = 2.07e-06`). Daily chi-square scanning (**no hardcoded dates**, `alpha = 0.001`) isolates the 3-day leading allocation skew (`2027-03-01..03`: `736` vs `429`, `p = 2.37e-19`, Control share `62.59%–63.77%`). Clean window (`>= 2027-03-04`) passes SRM (`2,624` vs `2,553`, `p = 0.3238`; achieved power `@ 2.0pp MDE` at visitor-level sample size = **`62.23%`**, below the `80%` target, so small `2 pp` effects can be missed and the observed `+2.98 pp` lift should be interpreted cautiously).
2. **Scenario 2 — Low-End Mobile LCP Guardrail:** On the clean visitor cohort, Visualizer Adoption rises **`18.14% → 29.34%` (`+11.20 pp`, `p < 1e-12`)**, overall Order Conversion rises **`10.14% → 13.12%` (`+2.98 pp`, `p = 0.0008`)**, and the `non-low-end mobile` segment rises **`11.00% → 13.93%` (`+2.93 pp`, `p = 0.0057`)**. On `low_end_mobile`, mean LCP worsens by **`+612.9 ms`** (`2124.5ms → 2737.4ms`, `p = 4.47e-298`, statistically significant); Bounce Rate moves `30.34% → 33.23%` (`+2.89 pp`, `p = 0.2615`, **not statistically significant** at `alpha = 0.05`). *`author_recommendation`: CONDITIONAL SHIP after lazy-loading canvas assets.*
3. **Scenario 3 — New vs Returning Subgroup Analysis (Exploratory, Pre-Treatment Covariate, `exp_prepaid_freeship_copy_v1`):** SRM passes (`3,733` vs `3,683` visitors, `p = 0.5615`). Outer-province `prepaid_100` share rises **`34.62% → 57.24%` (`+22.62 pp`, `p = 6.78e-05`, statistically significant)**. On `external_cod_refusal_rate` (`4.49% → 0.66%`, `-3.83 pp`), a **two-sided Fisher's Exact Test** (chosen because event counts are small: `7/156` vs `1/152`) yields **`OR = 0.1410`, `Fisher p = 0.0670 >= 0.05`** — **not statistically significant**, insufficient evidence to conclude COD refusal reduction. Across `1,740` checkout visitors classified **strictly pre-treatment** (`first_exp_ts > global_first_page_view_ts`, **`89.37%` New [`1,555`]** / **`10.63%` Returning [`185`]**):
   - Overall Checkout→Order: `48.87% → 47.67%` (`-1.20 pp`, `p = 0.6173`, **not statistically significant**).
   - **New visitors (`n = 1,555`):** `49.18% → 47.00%` (`-2.18 pp`, `p = 0.3900`, **directional signal only — not significant at `alpha = 0.05`**).
   - **Returning visitors (`n = 185`):** `46.24% → 53.26%` (`+7.02 pp`, `p = 0.3394`, **directional signal only — not significant at `alpha = 0.05`**).
   - **Pilot Sample Size & Runtime Plan (`pre-specified MDE = 5.0 pp`, two-sided `α = 0.05`, `Power = 80%`, `153` observed days):**

| Pre-Treatment Subgroup | `p0` (Control) | `n / arm` | Total `n` | Observed `n` | Visitors / day | Est. Runtime |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **New visitors** | `49.18%` | `1,567` | `3,134` | `1,555` | `10.16` | **`308.4` days (`~10.3` mo)** |
| **Returning visitors** | `46.24%` | `1,568` | `3,136` | `185` | `1.21` | **`2,593.6` days (`~86.5` mo)** |

   - *Fresh-pilot runtime note:* Estimated runtimes (`308.4` days / `2,593.6` days) are for **a brand-new standalone pilot run from scratch**; current `Observed n` (`1,555` and `185`) is used solely to estimate daily checkout visitor arrival rates and is **not pooled into the new pilot sample** (continuing on the existing sample would require a sequential testing design and remaining-time recalculation).
   - *`author_recommendation`: **TARGETED PILOT — Validate with Larger Sample** (only outer-province `prepaid_100` share is statistically confirmed; subgroup C→O and COD refusal require larger-sample validation per the MDE 5 pp plan).*
4. **Scenario 4 — Messiness & Peak Capacity SLA (`>96h`):** Five months reach/exceed the `80%` threshold (`96/120` active production orders): `2027-01` (`133`, `28.74%` breach), `2027-03` (`141`, `21.45%`), `2027-12` (`98`, `8.52%`), `2028-01` (`163`, `35.88%`), `2028-03` (`111`, `16.92%`). Ready-stock `catalog` orders do not consume writing capacity.

For causal graph & full methodology notes, see [METHODOLOGY_ANTI_BIAS.md](METHODOLOGY_ANTI_BIAS.md).

---

## Chapter 4 — Read-Only SQL Query Router & `sqlglot` AST Guardrail (`analytics-engine/mini_moat/`)

*Data badge on live site: **Dữ liệu mô phỏng · Sandbox Seed 2027***

*(Directory `mini_moat/` retains its original path to preserve imports and tests.)*

- **What it actually is:** **`Rule-Based Semantic SQL Router + sqlglot AST Guardrail + Read-Only SQLite`** (NOT claimed to be an open-ended "100% accurate AI agent"). An optional `live_llm` adapter is supported when an external API key is provided.
- **Guardrail Enforcement:** `sqlglot.parse()` validates dialect-specific AST (`sqlite` / `postgres`), permitting strictly **1** `SELECT` / `WITH` / `UNION` query, rejecting DML/DDL, `SELECT INTO`, multi-statements, comments (`--`, `/* */`), cross-catalog access, quoted forbidden schemas/tables (`"public"."customers"`, `` `orders` ``, `"private"."app_secrets"`), and restricted columns (`phone_normalized`, `cost_price_vnd`, `artist_id`, `pii_hash_salt`), executed read-only (`?mode=ro`) with outer `LIMIT`.
- **Benchmark Results (0 VND Offline):**
  1. **Core 30 (`eval_set_30.json`):** `25/25` fixed analytical queries execute & match ground truth (`100%`) + `5/5` adversarial prompts blocked (`100%`).
  2. **Extended Robustness 6 (`eval_extended_6.json`, reported separately):** **`2/2`** paraphrase queries answered correctly + **`4/4`** refused/clarification (`2/2` out-of-scope HTK/COGS schema refusals + `2/2` ambiguous timeframe `needs_clarification`).

---

## Repository Structure

```text
├── web-sandbox/             # Interactive gallery, 2D Visualizer, Configurator, /insights & /ops
├── database/                # PostgreSQL 16 DDL (01–05), Zero-PII views & metrics_catalog.yaml
├── analytics-engine/        # Simulated Experimentation Lab, DQ/SRM, A/B readout, SQL router & tests
├── real-world-validation/   # GA4 BigQuery SQL + Olist cleaning/analysis scripts, reports & tests
├── docs/screenshots/        # Product screenshots referenced in this README
└── METHODOLOGY_ANTI_BIAS.md # Causal graph, Power-Scaling & security disclosures
```

## Quick Start (Local)

```bash
# 1. Run Python verification suites (sqlglot + DQ/SRM + visitor-level A/B + SQL router + GA4/Olist tests)
pip install -r analytics-engine/requirements.txt
python -m pytest -v analytics-engine/tests/ real-world-validation/tests/

# 2. Run the web sandbox locally
cd web-sandbox
npm install
npm run dev
```

*(Regenerate the 18-month Seed 2027 dataset locally via `python analytics-engine/generator/generate_sandbox_data.py`. Raw Olist CSVs ~119 MB and local SQLite files are excluded from this public repository.)*
