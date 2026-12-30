# FitGuard AI — Executive KPI Dictionary

> Every KPI displayed on the Executive Intelligence Dashboard (`/app`) is computed directly from our relational database via parameterized SQL in [dashboard_service.py](../backend/app/analytics/dashboard_service.py) and reconciled against `vw_order_unit_economics`.  
> **Data Provenance:** Demonstration dataset (`data_source = 'synthetic'`, `seed = 42`, `2025-07-02` → `2026-12-28`).

---

## Core KPI Definitions

| KPI | Exact Formula | Unit / Grain | Notes & Safeguards |
| :--- | :--- | :--- | :--- |
| **Total Orders** | `COUNT(DISTINCT order_id)` | Orders | Includes delivered & cancelled within active filters |
| **Delivered Orders** | `COUNT(DISTINCT order_id)` where `order_status = 'delivered'` | Orders | Excludes cancelled orders |
| **Cancellation Rate** | `100 × cancelled_orders / total_orders` | `%` | Returns `0.0` when `total_orders = 0` |
| **Delivered Items** | `COUNT(order_item_id)` where `order_status = 'delivered'` | Items | Denominator for item-level return rate |
| **Total Returns** | `COUNT(order_item_id)` where `is_returned = 1` & delivered | Items | Avoids diluting rate with cancelled orders |
| **Return Rate** | `100 × returned_items / delivered_items` | `%` | Matches `vw_kpi_daily` & `vw_sku_return_summary` |
| **Delivered Revenue** | `SUM(unit_price × quantity)` on delivered items | `INR (₹)` | Post-discount net item sales before refunds |
| **Average Order Value (AOV)** | `delivered_revenue / delivered_orders` | `INR (₹)` | Based on delivered orders only |
| **Total Refunds** | `SUM(refund_amount)` on returned items | `INR (₹)` | Cash refunded; **never** double-counted on top of COGS |
| **Incremental Return Handling Cost** | `SUM(reverse_shipping + processing + restocking)` | `INR (₹)` | Variable cost incurred purely due to returns |
| **Net Return Economic Loss** | `SUM((cogs - recovery_value) + fwd_ship + pkg + reverse_ship + processing + restocking)` | `INR (₹)` | True economic drag accounting for salvaged inventory |
| **Net Retained Revenue** | `delivered_revenue - total_refunds` | `INR (₹)` | Top-line kept revenue after refunds |
| **Avoidable Return Share** | `100 × avoidable_returns / returned_items` | `%` | Reasons marked `is_avoidable = true` |
| **Late Delivery Rate** | `100 × delayed_orders / delivered_orders` where `delay_days > 0` | `%` | Measured vs. promised delivery date |
| **Avg Return Resolution Time** | `AVG(resolution_days)` on returned items | Days | Days from return pickup to refund completion |
| **Avg Review Rating** | `AVG(rating)` on reviews matched to filtered items | `1–5` | Linked directly via `order_item_id` |
| **Repeat Customer Rate** | `100 × customers_with_2plus_orders / unique_customers` | `%` | Computed across filtered delivered orders |
| **Elevated-Risk Item Proxy** | Share of delivered items with `COD` payment **and** `(discount ≥ 30% OR slim fit)` | `%` | **Explicitly labeled rule-based proxy** until Phase 6 ML risk scores (`predictions`) are trained |

## Period-over-Period Comparison Logic
When the selected date range spans `D` days (`[start_date, end_date]`), the comparison window is automatically the **immediately preceding equal-length period** (`[start_date - D, start_date - 1]`) with identical non-date filters applied.
- Percentage KPIs report deltas in **percentage points (`pp`)**.
- Currency & count KPIs report **relative percentage change (`%`)**.
- If no comparison data exists (e.g., empty preceding window), delta returns `null` (rendered honestly as `N/A`, never `0%` or `+100%`).
