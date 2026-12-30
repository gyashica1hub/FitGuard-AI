# FitGuard AI — Data Quality Report

> **Provenance:** Synthetic demonstration dataset (`data_source = 'synthetic'`, `seed = 42`).  
> **Dialect:** `sqlite` · **Generated:** `2026-12-29T08:00:53.994069+00:00`  
> **All Integrity Checks Passed:** `True`

## Dataset Summary
- Date span: `2025-07-02` → `2026-12-28`
- Total orders: **60,000** (Delivered: 57,536 · Cancelled: 2,464)
- Delivered order items: **75,486**
- Returned items: **21,127** (**27.99%**)
- Actual-recorded cost basis share: **64.95%** (remainder marked `estimated_assumption`)
- Delivered line revenue: **₹161,940,651.84**
- Total refunds: **₹44,791,605.36**
- Incremental return handling cost: **₹3,200,806.60**
- Recovered inventory value: **₹15,994,976.58**

## Integrity Checks
| Check | Count (Target = 0) |
| :--- | ---: |
| Duplicate order numbers | 0 |
| Duplicate SKUs | 0 |
| Negative order amounts | 0 |
| Discount exceeds gross | 0 |
| Refund exceeds line paid | 0 |
| Return before delivery | 0 |
| Delivery before order | 0 |

## Planted Anomaly Verification
- **SC-01 (UrbanSutra Slim M/L):** Baseline **30.06%** (`n=3051`) → Post **54.79%** (`n=721`), `z=12.539`, `p=0.0`
- **SC-02 (WH-MUM + SwiftRoute):** Baseline **26.52%** (avg delay `0.37d`) → Post **46.85%** (avg delay `3.51d`), `z=15.428`, `p=0.0`

## Table Row Counts
| Table | Rows |
| :--- | ---: |
| `users` | 6 |
| `brands` | 6 |
| `categories` | 8 |
| `products` | 40 |
| `product_variants` | 480 |
| `size_charts` | 240 |
| `customers` | 12,000 |
| `customer_measurements` | 5,427 |
| `warehouses` | 4 |
| `orders` | 60,000 |
| `order_items` | 78,759 |
| `shipments` | 60,000 |
| `return_reasons` | 10 |
| `returns` | 21,127 |
| `reviews` | 28,287 |
| `cost_assumptions` | 1 |
