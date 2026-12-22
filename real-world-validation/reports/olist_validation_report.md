# Real-World Validation Report #1 — Olist Brazilian E-Commerce

- **Dataset Volume:** `99,441` orders | `96,470` delivered | `94,990` unique customers (`customer_unique_id`, distinct from `99,441` per-order `customer_id` rows)
- **Unfulfilled Risk (`canceled` + `unavailable`):** `1,234` orders (`1.24%`)
- **Real-World Data Hygiene Cleaned:** Deduped `551` duplicate `order_id` reviews; handled `8` missing delivery timestamps & `160` missing approval timestamps.

## 1. SLA Delivery Delay Cliff vs Customer Satisfaction

Overall late deliveries (`> estimated date`): **`8.11%`**.

| Delivery Bucket vs Estimate | Orders | Share | Avg Review Score | 1-Star Rate |
| :--- | ---: | ---: | ---: | ---: |
| Early / On-Time (<=0d) | 88,163 | 92.01% | **4.294** | **6.59%** |
| Late 1-3d | 2,636 | 2.75% | **3.766** | **13.77%** |
| Late 4-7d | 1,773 | 1.85% | **2.316** | **53.02%** |
| Late 8-14d | 1,748 | 1.82% | **1.743** | **68.14%** |
| Late >14d | 1,504 | 1.57% | **1.709** | **69.55%** |

## 2. Payment Risk, Order Value Skew & Repeat Purchase Reality

- **Order Value Skew:** Mean AOV = `160.27 BRL` vs Median = `105.28 BRL` (P95 = `449.49 BRL` — heavy right tail).
- **True Repeat Purchase (`customer_unique_id`):** Overall = **`3.04%`** | Mature 30d = `1.31%` | Mature 90d = `2.03%`.

| Payment Type | Transactions | Share | Avg Installments |
| :--- | ---: | ---: | ---: |
| `credit_card` | 76,795 | 73.92% | 3.51 |
| `boleto` | 19,784 | 19.04% | 1.0 |
| `voucher` | 5,775 | 5.56% | 1.0 |
| `debit_card` | 1,529 | 1.47% | 1.0 |
| `not_defined` | 3 | 0.0% | 1.0 |
