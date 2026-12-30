-- =============================================================================
-- FitGuard AI — Portable Analytical Views (SQLite & PostgreSQL Compatible)
-- Applied to the live database via scripts/apply_views.py
-- =============================================================================

DROP VIEW IF EXISTS vw_copilot_orders;
DROP VIEW IF EXISTS vw_sku_return_summary;
DROP VIEW IF EXISTS vw_order_unit_economics;
DROP VIEW IF EXISTS vw_kpi_daily;

-- 1. Order-item unit economics (zero double-counting design)
CREATE VIEW vw_order_unit_economics AS
SELECT
    oi.id AS order_item_id,
    o.id AS order_id,
    o.order_number,
    o.order_date,
    o.payment_method,
    o.order_status,
    o.is_festival_sale,
    o.sales_channel,
    o.customer_id,
    c.segment AS customer_segment,
    c.region,
    c.state,
    c.city,
    c.pin_code,
    w.code AS warehouse_code,
    w.name AS warehouse_name,
    s.carrier_name,
    s.delay_days,
    s.delivery_status,
    b.code AS brand_code,
    b.name AS brand_name,
    cat.code AS category_code,
    cat.name AS category_name,
    cat.department,
    p.id AS product_id,
    p.style_code,
    p.name AS product_name,
    p.fit_type,
    p.batch_code,
    p.description_clarity_score,
    pv.sku,
    oi.selected_size,
    oi.quantity,
    ROUND(oi.unit_price * oi.quantity, 2) AS line_revenue,
    ROUND(oi.unit_discount * oi.quantity, 2) AS line_discount,
    oi.discount_pct,
    ROUND(oi.unit_cogs * oi.quantity, 2) AS line_cogs,
    oi.forward_shipping_cost,
    oi.packaging_cost,
    oi.cost_basis AS order_cost_basis,
    CASE WHEN r.id IS NOT NULL THEN 1 ELSE 0 END AS is_returned,
    r.return_date,
    r.days_after_delivery,
    r.resolution_days,
    rr.code AS return_reason_code,
    rr.name AS return_reason_name,
    rr.reason_group,
    rr.is_avoidable,
    r.qc_grade,
    r.fit_feedback,
    COALESCE(r.refund_amount, 0) AS refund_amount,
    COALESCE(r.reverse_shipping_cost, 0) AS reverse_shipping_cost,
    COALESCE(r.processing_cost, 0) AS processing_cost,
    COALESCE(r.restocking_cost, 0) AS restocking_cost,
    COALESCE(r.recovery_value, 0) AS recovery_value,
    ROUND(
        COALESCE(r.reverse_shipping_cost, 0)
        + COALESCE(r.processing_cost, 0)
        + COALESCE(r.restocking_cost, 0),
        2
    ) AS incremental_return_cost,
    ROUND(
        CASE
            WHEN r.id IS NOT NULL THEN
                (oi.unit_cogs * oi.quantity - COALESCE(r.recovery_value, 0))
                + oi.forward_shipping_cost
                + oi.packaging_cost
                + COALESCE(r.reverse_shipping_cost, 0)
                + COALESCE(r.processing_cost, 0)
                + COALESCE(r.restocking_cost, 0)
            ELSE 0
        END,
        2
    ) AS net_return_economic_loss,
    o.data_source
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN customers c ON c.id = o.customer_id
JOIN product_variants pv ON pv.id = oi.variant_id
JOIN products p ON p.id = pv.product_id
JOIN brands b ON b.id = p.brand_id
JOIN categories cat ON cat.id = p.category_id
LEFT JOIN shipments s ON s.order_id = o.id
LEFT JOIN warehouses w ON w.id = s.warehouse_id
LEFT JOIN returns r ON r.order_item_id = oi.id
LEFT JOIN return_reasons rr ON rr.id = r.reason_id;

-- 2. Daily executive KPI rollup
CREATE VIEW vw_kpi_daily AS
SELECT
    order_date,
    COUNT(DISTINCT order_id) AS total_orders,
    COUNT(DISTINCT CASE WHEN order_status = 'delivered' THEN order_id END) AS delivered_orders,
    COUNT(DISTINCT CASE WHEN order_status = 'cancelled' THEN order_id END) AS cancelled_orders,
    SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) AS delivered_items,
    SUM(CASE WHEN order_status = 'delivered' AND is_returned = 1 THEN 1 ELSE 0 END) AS returned_items,
    ROUND(SUM(CASE WHEN order_status = 'delivered' THEN line_revenue ELSE 0 END), 2) AS delivered_revenue,
    ROUND(SUM(refund_amount), 2) AS total_refunds,
    ROUND(SUM(incremental_return_cost), 2) AS incremental_return_cost,
    ROUND(SUM(net_return_economic_loss), 2) AS net_return_economic_loss,
    AVG(CASE WHEN order_status = 'delivered' AND delay_days > 0 THEN 1.0 ELSE 0.0 END) AS delayed_item_share,
    AVG(CASE WHEN is_returned = 1 THEN resolution_days END) AS avg_resolution_days
FROM vw_order_unit_economics
GROUP BY order_date;

-- 3. SKU-level return performance summary
CREATE VIEW vw_sku_return_summary AS
SELECT
    sku,
    style_code,
    product_name,
    brand_name,
    category_name,
    fit_type,
    selected_size,
    COUNT(*) AS delivered_items,
    SUM(is_returned) AS returned_items,
    ROUND(100.0 * SUM(is_returned) / COUNT(*), 2) AS return_rate_pct,
    ROUND(SUM(line_revenue), 2) AS delivered_revenue,
    ROUND(SUM(net_return_economic_loss), 2) AS net_return_economic_loss,
    SUM(CASE WHEN return_reason_code IN ('SIZE_SMALL', 'SIZE_LARGE') THEN 1 ELSE 0 END) AS size_returns,
    SUM(CASE WHEN return_reason_code = 'QUALITY_DEFECT' THEN 1 ELSE 0 END) AS quality_returns
FROM vw_order_unit_economics
WHERE order_status = 'delivered'
GROUP BY sku, style_code, product_name, brand_name, category_name, fit_type, selected_size;

-- 4. Curated read-only Copilot view (NO PII, NO internal password/audit columns)
CREATE VIEW vw_copilot_orders AS
SELECT
    order_number,
    order_date,
    payment_method,
    order_status,
    is_festival_sale,
    customer_segment,
    region,
    state,
    warehouse_code,
    carrier_name,
    delay_days,
    brand_name,
    category_name,
    style_code,
    product_name,
    fit_type,
    selected_size,
    discount_pct,
    line_revenue,
    is_returned,
    return_reason_name,
    reason_group,
    is_avoidable,
    qc_grade,
    refund_amount,
    incremental_return_cost,
    net_return_economic_loss,
    data_source
FROM vw_order_unit_economics;
