# Real-World Validation Report #2 — GA4 Google Merchandise Store (BigQuery)

- **Coverage:** `92` days | `359,847` sessions | `4,848` purchases (`1.35%` conversion)
- **Web Return Retention (Mature Cohorts):** **7d = `8.56%`** | **30d = `11.82%`** across `14` weekly cohorts (`270,154` users).
- **Peak Traffic Day:** `2020-12-08` with `7,548` sessions (vs `3879.9` daily avg) and `1.47%` conversion.

## Device Funnel Comparison (`desktop` vs `mobile` vs `tablet`)

| Device | Sessions | Traffic Share | View Item | Add to Cart | Begin Checkout | Session → Purchase |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `desktop` | 208,781 | 58.02% | 21.47% | 4.21% | 3.06% | **1.32%** |
| `mobile` | 143,071 | 39.76% | 21.32% | 4.25% | 3.13% | **1.39%** |
| `tablet` | 7,995 | 2.22% | 21.26% | 4.02% | 3.0% | **1.3%** |

> **Device Performance Takeaway:** Mobile accounts for **`39.76%`** of sessions (`143,071`) and converts slightly **higher** than Desktop (`1.39%` vs `1.32%`, **`+0.07 pp`**; Checkout → Purchase `44.59%` vs `43.01%`), while 30-day web return retention declines sharply in peak holiday cohorts. Because Mobile is a ~40% core high-converting channel, any LCP regression on Mobile directly hits the best-performing segment — motivating Mobile LCP as a strict guardrail in `exp_visualizer_cta_v1`.
