# Daily Data Quality, Zero-PII & Anomaly Report (Thiên Phú Sandbox)

- **Run timestamp (UTC):** `2026-12-25T00:04:41.812945+00:00`
- **Dataset Volume:** `118,053` web events | `44,078` sessions | `3,346` orders | Realized Revenue: `2,630,340,000 VNĐ`

## 1. Core Data Quality & Security Gates

| Gate | Status | Details |
| :--- | :--- | :--- |
| PK & Referential Integrity | PASS | Zero null PKs, zero orphan items/orders |
| Event UUID Uniqueness | PASS | Duplicate `event_uuid`: `0` |
| Revenue Reconciliation (OLTP vs Star Schema) | PASS | `payments` vs `orders` & `analytics_fact_orders` exact match |
| Zero-PII Leak Scan (`analytics_*`) | PASS | Forbidden cols: `0` / Regex PII hits: `0` |
| SQL Business Constraints (`catalog` & `consent`) | PASS | 0 catalog production leaks, 0 unconsented Blind-box photos |

## 2. Adversarial Messiness & Telemetry Alerts

- **Duplicate Webhook Retries (Trap 4):** `31` retries out of `2162` attempts (`1.43%`) intercepted cleanly by `provider_tx_id UNIQUE`.
- **Untagged / Null UTM Traffic (Trap 4):** `1,551` / `44,078` sessions (`3.52%`).

## 3. Automated Experiment SRM Detector (Chi-Square 50/50)

| Experiment ID | Control | Treatment | Control Share | Overall p-value | Status | Anomalous Days Detected |
| :--- | ---: | ---: | ---: | ---: | :--- | :--- |
| `exp_prepaid_freeship_copy_v1` | 5,750 | 5,696 | 50.24% | `6.1374e-01` | **PASS** | None |
| `exp_visualizer_cta_v1` | 5,136 | 4,733 | 52.04% | `4.9780e-05` | **FAIL** | 2027-03-01 (65.0% ctrl, p=5.85e-11), 2027-03-02 (64.3% ctrl, p=3.55e-10), 2027-03-03 (63.8% ctrl, p=4.85e-10) |

## 4. Capacity (>80% = 96/120) & SLA (>96h) Anomaly Alerts

| Month | Active Production Orders | Cap | Utilization | SLA Breach Rate | Avg Hours to Deliver |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `2027-01-01` | 124 | 120 | **103.3%** | **25.62%** | 70.01h |
| `2027-03-01` | 133 | 120 | **110.8%** | **18.34%** | 62.24h |
| `2028-01-01` | 142 | 120 | **118.3%** | **30.19%** | 70.97h |
