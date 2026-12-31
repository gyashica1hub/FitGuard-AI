-- =============================================================================
-- FitGuard AI — Advanced SQL Business Analytics Showcase
-- Demonstrates CTEs, Window Functions, LAG, RANK, Rolling Averages, Pareto
-- Cumulative Share, Kitagawa Mix-vs-Rate Decomposition, and Cohort Analysis.
-- =============================================================================

-- 1. Brand Return Rate Ranking with Avoidable Share & Economic Loss
WITH brand_metrics AS (
    SELECT
        brand_name,
        COUNT(*) AS delivered_items,
        SUM(is_returned) AS returned_items,
        SUM(CASE WHEN is_returned = 1 AND is_avoidable = TRUE THEN 1 ELSE 0 END) AS avoidable_returns,
        ROUND(SUM(line_revenue), 2) AS delivered_revenue,
        ROUND(SUM(net_return_economic_loss), 2) AS net_economic_loss
    FROM vw_order_unit_economics
    WHERE order_status = 'delivered'
    GROUP BY brand_name
)
SELECT
    RANK() OVER (ORDER BY (1.0 * returned_items / delivered_items) DESC) AS risk_rank,
    brand_name,
    delivered_items,
    returned_items,
    ROUND(100.0 * returned_items / delivered_items, 2) AS return_rate_pct,
    ROUND(100.0 * avoidable_returns / NULLIF(returned_items, 0), 2) AS avoidable_share_pct,
    delivered_revenue,
    net_economic_loss
FROM brand_metrics
ORDER BY return_rate_pct DESC;

-- 2. Pareto Analysis: Top SKUs Driving 80% of Net Return Economic Loss
WITH sku_loss AS (
    SELECT
        sku,
        brand_name,
        category_name,
        delivered_items,
        returned_items,
        net_return_economic_loss
    FROM vw_sku_return_summary
    WHERE delivered_items >= 30
),
running AS (
    SELECT
        *,
        SUM(net_return_economic_loss) OVER (
            ORDER BY net_return_economic_loss DESC
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) AS cumulative_loss,
        SUM(net_return_economic_loss) OVER () AS total_loss
    FROM sku_loss
)
SELECT
    sku,
    brand_name,
    category_name,
    returned_items,
    net_return_economic_loss,
    ROUND(100.0 * cumulative_loss / NULLIF(total_loss, 0), 2) AS cumulative_loss_pct
FROM running
ORDER BY net_return_economic_loss DESC
LIMIT 25;

-- 3. Monthly Return Rate Trend with Rolling 3-Month Window & MoM Delta (LAG)
WITH monthly AS (
    SELECT
        SUBSTR(order_date, 1, 7) AS year_month,
        SUM(delivered_items) AS delivered_items,
        SUM(returned_items) AS returned_items,
        ROUND(100.0 * SUM(returned_items) / NULLIF(SUM(delivered_items), 0), 2) AS return_rate_pct
    FROM vw_kpi_daily
    GROUP BY SUBSTR(order_date, 1, 7)
)
SELECT
    year_month,
    delivered_items,
    returned_items,
    return_rate_pct,
    LAG(return_rate_pct) OVER (ORDER BY year_month) AS prev_month_pct,
    ROUND(return_rate_pct - LAG(return_rate_pct) OVER (ORDER BY year_month), 2) AS mom_delta_pp,
    ROUND(
        AVG(return_rate_pct) OVER (
            ORDER BY year_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
        ),
        2
    ) AS rolling_3m_avg_pct
FROM monthly
ORDER BY year_month;

-- 4. Kitagawa Mix-Shift vs Rate-Change Decomposition (Mitti & Co., Pre vs Post Oct 2026)
WITH seg AS (
    SELECT
        CASE WHEN order_date >= '2026-10-01' THEN 'post' ELSE 'pre' END AS period,
        CASE WHEN payment_method = 'COD' THEN 'COD' ELSE 'Prepaid' END AS pay_group,
        COUNT(*) AS n,
        SUM(is_returned) AS k
    FROM vw_order_unit_economics
    WHERE order_status = 'delivered' AND brand_code = 'BR-MTC'
    GROUP BY period, pay_group
),
totals AS (
    SELECT period, SUM(n) AS total_n FROM seg GROUP BY period
),
rates AS (
    SELECT
        s.pay_group,
        MAX(CASE WHEN s.period = 'pre' THEN 1.0 * s.n / t.total_n END) AS s0,
        MAX(CASE WHEN s.period = 'post' THEN 1.0 * s.n / t.total_n END) AS s1,
        MAX(CASE WHEN s.period = 'pre' THEN 1.0 * s.k / s.n END) AS r0,
        MAX(CASE WHEN s.period = 'post' THEN 1.0 * s.k / s.n END) AS r1
    FROM seg s
    JOIN totals t ON t.period = s.period
    GROUP BY s.pay_group
)
SELECT
    pay_group,
    ROUND(100 * s0, 2) AS pre_mix_pct,
    ROUND(100 * s1, 2) AS post_mix_pct,
    ROUND(100 * r0, 2) AS pre_rate_pct,
    ROUND(100 * r1, 2) AS post_rate_pct,
    ROUND(100 * (s1 - s0) * ((r0 + r1) / 2.0), 2) AS mix_effect_pp,
    ROUND(100 * (r1 - r0) * ((s0 + s1) / 2.0), 2) AS rate_effect_pp
FROM rates;

-- 5. Warehouse & Carrier Delay vs Return Rate Matrix (Minimum Volume Guardrail n >= 50)
SELECT
    warehouse_code,
    carrier_name,
    COUNT(*) AS delivered_items,
    ROUND(AVG(delay_days), 2) AS avg_delay_days,
    ROUND(100.0 * SUM(is_returned) / COUNT(*), 2) AS return_rate_pct,
    ROUND(SUM(net_return_economic_loss), 2) AS net_return_loss_inr
FROM vw_order_unit_economics
WHERE order_status = 'delivered'
GROUP BY warehouse_code, carrier_name
HAVING COUNT(*) >= 50
ORDER BY return_rate_pct DESC;
