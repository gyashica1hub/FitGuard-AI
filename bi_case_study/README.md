# FitGuard AI — Standalone Business Intelligence Case Study

This folder supports traditional **Business Analyst / BI** workflows alongside the full-stack platform.

## Available Data Extracts
After running `scripts/generate_and_seed.py`, clean CSV extracts are exported to `data/synthetic/`:
- `orders.csv` (60,000 order headers)
- `order_items.csv` (line-level pricing, discounts, COGS, shipping, `cost_basis`)
- `returns.csv` (reason IDs, QC grade, refunds, reverse shipping, recovery value)
- `reviews.csv` (ratings, review text, ground-truth synthetic sentiment/aspect labels)

## SQL Analytical Pack
- [database/views.sql](../database/views.sql) — reusable star-schema-style analytical views (`vw_order_unit_economics`, `vw_kpi_daily`, `vw_sku_return_summary`, `vw_copilot_orders`).
- [database/analytics_queries.sql](../database/analytics_queries.sql) — production-ready SQL queries covering CTEs, window functions (`RANK`, `LAG`, rolling averages), Pareto cumulative loss, Kitagawa mix-shift vs. rate-change decomposition, and warehouse/carrier SLA analysis.

## Suggested Excel / Power BI Workbook Structure
*(Built out in detail during Phase 16)*
1. **Excel Pivot Tables:** Load `orders.csv`, `order_items.csv`, and `returns.csv` via Power Query into the Excel Data Model; build Brand × Category Return %, COD vs. Prepaid mix, and Return Cost Waterfall.
2. **Power BI Desktop:** Connect either directly to PostgreSQL (`vw_order_unit_economics`) or the exported CSVs in a star schema centered on `order_items`.
