# Daily Data Quality, Zero-PII & Anomaly Report (Thiên Phú Sandbox)

- **Run timestamp (UTC):** `2026-12-25T00:56:08.677677+00:00`
- **Dataset Volume:** `119,923` web events | `44,813` sessions | `3,453` orders | Realized Revenue: `2,896,130,000 VNĐ`

## 1. Core Data Quality & Security Gates

| Gate | Status | Details |
| :--- | :--- | :--- |
| PK & Referential Integrity | PASS | Zero null PKs, zero orphan items/orders |
| Event UUID Uniqueness | PASS | Duplicate `event_uuid`: `0` |
| Revenue Reconciliation (OLTP vs Star Schema) | PASS | `payments` vs `orders` & `analytics_fact_orders` exact match |
| Zero-PII Leak Scan (`analytics_*`) | PASS | Forbidden cols: `0` / Regex PII hits: `0` |
| SQL Business Constraints (`catalog` & `consent`) | PASS | 0 catalog production leaks, 0 unconsented Blind-box photos |

## 2. Simulated Data Messiness & Telemetry Alerts

- **Duplicate Webhook Retries (Trap 4):** `40` retries out of `2261` attempts (`1.77%`) intercepted cleanly by `provider_tx_id UNIQUE`.
- **Untagged / Null UTM Traffic (Trap 4):** `1,553` / `44,813` sessions (`3.47%`).

## 3. Automated Experiment SRM Detector (Chi-Square 50/50)

| Experiment ID | Control | Treatment | Control Share | Overall p-value | Status | Anomalous Days Detected |
| :--- | ---: | ---: | ---: | ---: | :--- | :--- |
| `exp_prepaid_freeship_copy_v1` | 5,815 | 5,814 | 50.34% | `5.6150e-01` | **PASS** | None |
| `exp_visualizer_cta_v1` | 5,234 | 4,583 | 52.98% | `2.0691e-06` | **FAIL** | 2027-03-01 (62.6% ctrl, p=1.25e-07), 2027-03-02 (63.3% ctrl, p=2.13e-07), 2027-03-03 (63.8% ctrl, p=3.14e-07) |

## 4. Capacity (>80% = 96/120) & SLA (>96h) Anomaly Alerts

| Month | Active Production Orders | Cap | Utilization | SLA Breach Rate | Avg Hours to Deliver |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `2027-01-01` | 133 | 120 | **110.8%** | **28.74%** | 70.17h |
| `2027-03-01` | 141 | 120 | **117.5%** | **21.45%** | 65.33h |
| `2027-12-01` | 98 | 120 | **81.7%** | **8.52%** | 56.52h |
| `2028-01-01` | 163 | 120 | **135.8%** | **35.88%** | 79.61h |
| `2028-03-01` | 111 | 120 | **92.5%** | **16.92%** | 63.31h |
