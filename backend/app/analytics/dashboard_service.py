"""Parameterized SQL analytics service powering the Executive Intelligence Dashboard."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.schemas.dashboard import (
    DashboardBreakdownsResponse,
    DashboardFilterOptions,
    DashboardOverviewResponse,
    DashboardTrendsResponse,
    FilterOption,
    KpiPeriodMetrics,
    RiskySkuItem,
    SegmentBreakdownItem,
    TrendPoint,
)

CHANNEL_LABELS: dict[str, str] = {
    "mobile_app": "Mobile App (Demo)",
    "web": "D2C Website (Demo)",
    "mweb": "Mobile Web (Demo)",
    "marketplace_hub": "Marketplace Hub (Demo)",
    "social_commerce": "Social Commerce (Demo)",
    "upload": "CSV Upload (General)",
    "shopify": "Shopify Export (Uploaded)",
    "myntra_export": "Myntra Seller Export (Uploaded)",
    "flipkart_export": "Flipkart Seller Hub (Uploaded)",
    "meesho_export": "Meesho Supplier (Uploaded)",
    "amazon_export": "Amazon Fashion Export (Uploaded)",
    "ajio_export": "AJIO Partner Export (Uploaded)",
    "nykaa_export": "Nykaa Fashion Export (Uploaded)",
    "d2c_web": "Direct D2C Web (Uploaded)",
}


@dataclass(frozen=True)
class DashboardFilters:
    """Validated multi-dimensional filter parameters."""

    start_date: date | None = None
    end_date: date | None = None
    brand_code: str | None = None
    category_code: str | None = None
    sku: str | None = None
    size: str | None = None
    region: str | None = None
    pin_code: str | None = None
    warehouse_code: str | None = None
    payment_method: str | None = None
    customer_segment: str | None = None
    sales_channel: str | None = None
    reason_code: str | None = None


def _build_where_clause(
    filters: DashboardFilters,
    *,
    start_override: date | None = None,
    end_override: date | None = None,
    include_reason: bool = True,
) -> tuple[str, dict[str, Any]]:
    """Build strictly parameterized SQL WHERE clause against `vw_order_unit_economics`."""
    clauses: list[str] = ["1 = 1"]
    params: dict[str, Any] = {}

    s_date = start_override if start_override is not None else filters.start_date
    e_date = end_override if end_override is not None else filters.end_date

    if s_date is not None:
        clauses.append("v.order_date >= :start_date")
        params["start_date"] = s_date.isoformat()
    if e_date is not None:
        clauses.append("v.order_date <= :end_date")
        params["end_date"] = e_date.isoformat()
    if filters.brand_code:
        clauses.append("v.brand_code = :brand_code")
        params["brand_code"] = filters.brand_code
    if filters.category_code:
        clauses.append("v.category_code = :category_code")
        params["category_code"] = filters.category_code
    if filters.sku:
        clauses.append("v.sku = :sku")
        params["sku"] = filters.sku
    if filters.size:
        clauses.append("v.selected_size = :size")
        params["size"] = filters.size
    if filters.region:
        clauses.append("v.region = :region")
        params["region"] = filters.region
    if filters.pin_code:
        clauses.append("v.pin_code = :pin_code")
        params["pin_code"] = filters.pin_code
    if filters.warehouse_code:
        clauses.append("v.warehouse_code = :warehouse_code")
        params["warehouse_code"] = filters.warehouse_code
    if filters.payment_method:
        clauses.append("v.payment_method = :payment_method")
        params["payment_method"] = filters.payment_method
    if filters.customer_segment:
        clauses.append("v.customer_segment = :customer_segment")
        params["customer_segment"] = filters.customer_segment
    if filters.sales_channel:
        clauses.append("v.sales_channel = :sales_channel")
        params["sales_channel"] = filters.sales_channel
    if include_reason and filters.reason_code:
        clauses.append("v.return_reason_code = :reason_code")
        params["reason_code"] = filters.reason_code

    return " AND ".join(clauses), params


def _resolve_date_bounds(conn: Connection, filters: DashboardFilters) -> tuple[date, date]:
    row = (
        conn.execute(text("SELECT MIN(order_date) AS min_d, MAX(order_date) AS max_d FROM orders"))
        .mappings()
        .one()
    )
    if row["max_d"] is None or row["min_d"] is None:
        today = date.today()
        return filters.start_date or today, filters.end_date or today
    max_d = date.fromisoformat(str(row["max_d"]))
    min_d = date.fromisoformat(str(row["min_d"]))

    end_date = filters.end_date or max_d
    # Default to the most recent 90 days when no dates are specified for crisp executive comparisons
    default_start = max(min_d, end_date - timedelta(days=89))
    start_date = filters.start_date or default_start
    if start_date > end_date:
        start_date, end_date = end_date, start_date
    return start_date, end_date


def get_filter_options(conn: Connection) -> DashboardFilterOptions:
    """Return available filter values directly from master/fact tables."""
    bounds = (
        conn.execute(text("SELECT MIN(order_date) AS min_d, MAX(order_date) AS max_d FROM orders"))
        .mappings()
        .one()
    )

    brands = [
        FilterOption(value=r["code"], label=r["name"])
        for r in conn.execute(text("SELECT code, name FROM brands ORDER BY name")).mappings()
    ]
    categories = [
        FilterOption(value=r["code"], label=r["name"])
        for r in conn.execute(text("SELECT code, name FROM categories ORDER BY name")).mappings()
    ]
    warehouses = [
        FilterOption(value=r["code"], label=f"{r['code']} · {r['city']}")
        for r in conn.execute(text("SELECT code, city FROM warehouses ORDER BY code")).mappings()
    ]
    reasons = [
        FilterOption(value=r["code"], label=r["name"])
        for r in conn.execute(
            text("SELECT code, name FROM return_reasons ORDER BY name")
        ).mappings()
    ]
    sizes = [
        str(r[0])
        for r in conn.execute(
            text("SELECT DISTINCT size FROM product_variants ORDER BY size")
        ).all()
    ]
    size_order = {"XS": 0, "S": 1, "M": 2, "L": 3, "XL": 4, "XXL": 5}
    sizes.sort(key=lambda s: size_order.get(s, 99))

    regions = [
        str(r[0])
        for r in conn.execute(text("SELECT DISTINCT region FROM customers ORDER BY region")).all()
    ]
    payment_methods = [
        str(r[0])
        for r in conn.execute(
            text("SELECT DISTINCT payment_method FROM orders ORDER BY payment_method")
        ).all()
    ]
    customer_segments = [
        str(r[0])
        for r in conn.execute(text("SELECT DISTINCT segment FROM customers ORDER BY segment")).all()
    ]
    sales_channels = [
        FilterOption(value=str(r[0]), label=CHANNEL_LABELS.get(str(r[0]), str(r[0])))
        for r in conn.execute(
            text("SELECT DISTINCT sales_channel FROM orders ORDER BY sales_channel")
        ).all()
    ]

    return DashboardFilterOptions(
        min_date=date.fromisoformat(str(bounds["min_d"])),
        max_date=date.fromisoformat(str(bounds["max_d"])),
        brands=brands,
        categories=categories,
        sizes=sizes,
        regions=regions,
        warehouses=warehouses,
        payment_methods=payment_methods,
        customer_segments=customer_segments,
        sales_channels=sales_channels,
        return_reasons=reasons,
    )


def _compute_period_metrics(
    conn: Connection,
    filters: DashboardFilters,
    start_date: date,
    end_date: date,
) -> KpiPeriodMetrics:
    where_sql, params = _build_where_clause(
        filters, start_override=start_date, end_override=end_date
    )

    agg = (
        conn.execute(
            text(
                f"""
                SELECT
                    COUNT(DISTINCT v.order_id) AS total_orders,
                    COUNT(DISTINCT CASE WHEN v.order_status = 'delivered' THEN v.order_id END)
                        AS delivered_orders,
                    COUNT(DISTINCT CASE WHEN v.order_status = 'cancelled' THEN v.order_id END)
                        AS cancelled_orders,
                    SUM(CASE WHEN v.order_status = 'delivered' THEN 1 ELSE 0 END)
                        AS delivered_items,
                    SUM(
                        CASE WHEN v.order_status = 'delivered' AND v.is_returned = 1
                        THEN 1 ELSE 0 END
                    ) AS returned_items,
                    SUM(
                        CASE
                            WHEN v.order_status = 'delivered'
                             AND v.is_returned = 1
                             AND v.is_avoidable = TRUE
                            THEN 1 ELSE 0
                        END
                    ) AS avoidable_returns,
                    COALESCE(
                        SUM(CASE WHEN v.order_status = 'delivered' THEN v.line_revenue ELSE 0 END),
                        0
                    ) AS delivered_revenue,
                    COALESCE(SUM(v.refund_amount), 0) AS total_refunds,
                    COALESCE(SUM(v.incremental_return_cost), 0) AS incremental_return_cost,
                    COALESCE(SUM(v.recovery_value), 0) AS recovered_inventory_value,
                    COALESCE(SUM(v.net_return_economic_loss), 0) AS net_return_economic_loss,
                    COUNT(
                        DISTINCT CASE
                            WHEN v.order_status = 'delivered' AND v.delay_days > 0
                            THEN v.order_id
                        END
                    ) AS delayed_orders,
                    AVG(CASE WHEN v.is_returned = 1 THEN v.resolution_days END)
                        AS avg_resolution_days,
                    SUM(
                        CASE
                            WHEN v.order_status = 'delivered'
                             AND v.payment_method = 'COD'
                             AND (v.discount_pct >= 30 OR v.fit_type = 'slim')
                            THEN 1 ELSE 0
                        END
                    ) AS high_risk_proxy_items,
                    SUM(
                        CASE
                            WHEN v.order_status = 'delivered'
                             AND v.order_cost_basis = 'actual_recorded'
                            THEN 1 ELSE 0
                        END
                    ) AS actual_cost_items
                FROM vw_order_unit_economics v
                WHERE {where_sql}
                """
            ),
            params,
        )
        .mappings()
        .one()
    )

    repeat_row = (
        conn.execute(
            text(
                f"""
                WITH cust_orders AS (
                    SELECT v.customer_id, COUNT(DISTINCT v.order_id) AS order_cnt
                    FROM vw_order_unit_economics v
                    WHERE {where_sql} AND v.order_status = 'delivered'
                    GROUP BY v.customer_id
                )
                SELECT
                    COUNT(*) AS unique_customers,
                    SUM(CASE WHEN order_cnt >= 2 THEN 1 ELSE 0 END) AS repeat_customers
                FROM cust_orders
                """
            ),
            params,
        )
        .mappings()
        .one()
    )

    rating_row = (
        conn.execute(
            text(
                f"""
                SELECT AVG(rv.rating) AS avg_rating
                FROM reviews rv
                JOIN vw_order_unit_economics v ON v.order_item_id = rv.order_item_id
                WHERE {where_sql}
                """
            ),
            params,
        )
        .mappings()
        .one()
    )

    total_orders = int(agg["total_orders"] or 0)
    delivered_orders = int(agg["delivered_orders"] or 0)
    cancelled_orders = int(agg["cancelled_orders"] or 0)
    delivered_items = int(agg["delivered_items"] or 0)
    returned_items = int(agg["returned_items"] or 0)
    avoidable_returns = int(agg["avoidable_returns"] or 0)
    delivered_rev = float(agg["delivered_revenue"] or 0.0)
    refunds = float(agg["total_refunds"] or 0.0)
    inc_cost = float(agg["incremental_return_cost"] or 0.0)
    recovered = float(agg["recovered_inventory_value"] or 0.0)
    net_loss = float(agg["net_return_economic_loss"] or 0.0)
    delayed_orders = int(agg["delayed_orders"] or 0)
    risk_proxy = int(agg["high_risk_proxy_items"] or 0)
    actual_items = int(agg["actual_cost_items"] or 0)
    unique_cust = int(repeat_row["unique_customers"] or 0)
    repeat_cust = int(repeat_row["repeat_customers"] or 0)

    return KpiPeriodMetrics(
        total_orders=total_orders,
        delivered_orders=delivered_orders,
        cancelled_orders=cancelled_orders,
        cancellation_rate_pct=round((cancelled_orders / total_orders) * 100.0, 2)
        if total_orders
        else 0.0,
        delivered_items=delivered_items,
        returned_items=returned_items,
        return_rate_pct=round((returned_items / delivered_items) * 100.0, 2)
        if delivered_items
        else 0.0,
        avoidable_return_share_pct=round((avoidable_returns / returned_items) * 100.0, 2)
        if returned_items
        else 0.0,
        delivered_revenue_inr=round(delivered_rev, 2),
        net_retained_revenue_inr=round(delivered_rev - refunds, 2),
        aov_inr=round(delivered_rev / delivered_orders, 2) if delivered_orders else 0.0,
        total_refunds_inr=round(refunds, 2),
        incremental_return_cost_inr=round(inc_cost, 2),
        recovered_inventory_value_inr=round(recovered, 2),
        net_return_economic_loss_inr=round(net_loss, 2),
        late_delivery_rate_pct=round((delayed_orders / delivered_orders) * 100.0, 2)
        if delivered_orders
        else 0.0,
        avg_resolution_days=round(float(agg["avg_resolution_days"]), 2)
        if agg["avg_resolution_days"] is not None
        else None,
        avg_review_rating=round(float(rating_row["avg_rating"]), 2)
        if rating_row["avg_rating"] is not None
        else None,
        repeat_customer_rate_pct=round((repeat_cust / unique_cust) * 100.0, 2)
        if unique_cust
        else 0.0,
        high_risk_proxy_items=risk_proxy,
        high_risk_proxy_pct=round((risk_proxy / delivered_items) * 100.0, 2)
        if delivered_items
        else 0.0,
        actual_cost_basis_pct=round((actual_items / delivered_items) * 100.0, 2)
        if delivered_items
        else 0.0,
    )


def _pct_delta(curr: float, prev: float) -> float | None:
    if prev == 0:
        return None
    return round(((curr - prev) / abs(prev)) * 100.0, 2)


def _pp_delta(curr: float, prev: float) -> float:
    return round(curr - prev, 2)


def get_overview(conn: Connection, filters: DashboardFilters) -> DashboardOverviewResponse:
    """Compute Executive KPIs plus equal-length previous-period deltas."""
    start_date, end_date = _resolve_date_bounds(conn, filters)
    span_days = (end_date - start_date).days + 1
    prev_end = start_date - timedelta(days=1)
    prev_start = prev_end - timedelta(days=span_days - 1)

    current = _compute_period_metrics(conn, filters, start_date, end_date)
    previous_raw = _compute_period_metrics(conn, filters, prev_start, prev_end)
    previous = previous_raw if previous_raw.total_orders > 0 else None

    deltas: dict[str, float | None] = {}
    if previous is not None:
        deltas = {
            "total_orders_pct": _pct_delta(current.total_orders, previous.total_orders),
            "returned_items_pct": _pct_delta(current.returned_items, previous.returned_items),
            "return_rate_pp": _pp_delta(current.return_rate_pct, previous.return_rate_pct),
            "cancellation_rate_pp": _pp_delta(
                current.cancellation_rate_pct, previous.cancellation_rate_pct
            ),
            "delivered_revenue_pct": _pct_delta(
                current.delivered_revenue_inr, previous.delivered_revenue_inr
            ),
            "net_retained_revenue_pct": _pct_delta(
                current.net_retained_revenue_inr, previous.net_retained_revenue_inr
            ),
            "aov_pct": _pct_delta(current.aov_inr, previous.aov_inr),
            "incremental_return_cost_pct": _pct_delta(
                current.incremental_return_cost_inr, previous.incremental_return_cost_inr
            ),
            "net_return_economic_loss_pct": _pct_delta(
                current.net_return_economic_loss_inr, previous.net_return_economic_loss_inr
            ),
            "late_delivery_rate_pp": _pp_delta(
                current.late_delivery_rate_pct, previous.late_delivery_rate_pct
            ),
            "repeat_customer_rate_pp": _pp_delta(
                current.repeat_customer_rate_pct, previous.repeat_customer_rate_pct
            ),
            "avg_review_rating_diff": (
                round(current.avg_review_rating - previous.avg_review_rating, 2)
                if current.avg_review_rating is not None and previous.avg_review_rating is not None
                else None
            ),
        }

    return DashboardOverviewResponse(
        start_date=start_date,
        end_date=end_date,
        prev_start_date=prev_start,
        prev_end_date=prev_end,
        current=current,
        previous=previous,
        deltas=deltas,
    )


def get_trends(
    conn: Connection,
    filters: DashboardFilters,
    granularity: str = "week",
) -> DashboardTrendsResponse:
    """Return time-series trend points (daily, weekly, or monthly) portable across SQL dialects."""
    start_date, end_date = _resolve_date_bounds(conn, filters)
    where_sql, params = _build_where_clause(
        filters, start_override=start_date, end_override=end_date
    )

    rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    v.order_date AS day_key,
                    COUNT(DISTINCT v.order_id) AS delivered_orders,
                    COUNT(*) AS delivered_items,
                    SUM(v.is_returned) AS returned_items,
                    COALESCE(SUM(v.line_revenue), 0) AS delivered_revenue,
                    COALESCE(SUM(v.net_return_economic_loss), 0) AS net_loss,
                    COUNT(DISTINCT CASE WHEN v.delay_days > 0 THEN v.order_id END) AS delayed_orders
                FROM vw_order_unit_economics v
                WHERE {where_sql} AND v.order_status = 'delivered'
                GROUP BY v.order_date
                ORDER BY v.order_date
                """
            ),
            params,
        )
        .mappings()
        .all()
    )

    # Aggregate in Python by chosen granularity so SQL works identically on SQLite & PostgreSQL.
    buckets: dict[str, dict[str, float]] = {}
    for r in rows:
        d = date.fromisoformat(str(r["day_key"]))
        if granularity == "month":
            key = f"{d.year}-{d.month:02d}"
        elif granularity == "week":
            week_start = d - timedelta(days=d.weekday())
            key = week_start.isoformat()
        else:
            key = d.isoformat()

        b = buckets.setdefault(
            key,
            {
                "delivered_orders": 0,
                "delivered_items": 0,
                "returned_items": 0,
                "delivered_revenue": 0.0,
                "net_loss": 0.0,
                "delayed_orders": 0,
            },
        )
        b["delivered_orders"] += int(r["delivered_orders"])
        b["delivered_items"] += int(r["delivered_items"])
        b["returned_items"] += int(r["returned_items"])
        b["delivered_revenue"] += float(r["delivered_revenue"])
        b["net_loss"] += float(r["net_loss"])
        b["delayed_orders"] += int(r["delayed_orders"])

    points = []
    for key in sorted(buckets.keys()):
        b = buckets[key]
        d_items = int(b["delivered_items"])
        d_orders = int(b["delivered_orders"])
        r_items = int(b["returned_items"])
        points.append(
            TrendPoint(
                period=key,
                delivered_orders=d_orders,
                delivered_items=d_items,
                returned_items=r_items,
                return_rate_pct=round((r_items / d_items) * 100.0, 2) if d_items else 0.0,
                delivered_revenue_inr=round(b["delivered_revenue"], 2),
                net_return_economic_loss_inr=round(b["net_loss"], 2),
                late_delivery_rate_pct=round((b["delayed_orders"] / d_orders) * 100.0, 2)
                if d_orders
                else 0.0,
            )
        )

    return DashboardTrendsResponse(granularity=granularity, points=points)


def _segment_breakdown(
    conn: Connection,
    where_sql: str,
    params: dict[str, Any],
    expr: str,
    sub_expr: str | None = None,
    limit: int = 12,
    order_by_loss: bool = True,
) -> list[SegmentBreakdownItem]:
    sub_sql = f", {sub_expr} AS sublabel" if sub_expr else ", NULL AS sublabel"
    group_sql = f"{expr}, {sub_expr}" if sub_expr else expr
    order_sql = "net_loss DESC" if order_by_loss else "return_rate_pct DESC"

    rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    {expr} AS label
                    {sub_sql},
                    COUNT(*) AS delivered_items,
                    SUM(v.is_returned) AS returned_items,
                    ROUND(100.0 * SUM(v.is_returned) / COUNT(*), 2) AS return_rate_pct,
                    ROUND(COALESCE(SUM(v.line_revenue), 0), 2) AS delivered_revenue,
                    ROUND(COALESCE(SUM(v.net_return_economic_loss), 0), 2) AS net_loss,
                    ROUND(AVG(v.delay_days), 2) AS avg_delay_days
                FROM vw_order_unit_economics v
                WHERE {where_sql} AND v.order_status = 'delivered' AND {expr} IS NOT NULL
                GROUP BY {group_sql}
                ORDER BY {order_sql}
                LIMIT :row_limit
                """
            ),
            {**params, "row_limit": limit},
        )
        .mappings()
        .all()
    )

    return [
        SegmentBreakdownItem(
            label=str(r["label"]),
            sublabel=str(r["sublabel"]) if r["sublabel"] is not None else None,
            delivered_items=int(r["delivered_items"]),
            returned_items=int(r["returned_items"]),
            return_rate_pct=float(r["return_rate_pct"] or 0.0),
            delivered_revenue_inr=float(r["delivered_revenue"] or 0.0),
            net_return_economic_loss_inr=float(r["net_loss"] or 0.0),
            avg_delay_days=float(r["avg_delay_days"]) if r["avg_delay_days"] is not None else None,
        )
        for r in rows
    ]


def get_breakdowns(conn: Connection, filters: DashboardFilters) -> DashboardBreakdownsResponse:
    """Compute multi-dimensional breakdowns and top high-loss SKUs (n >= 20 guardrail)."""
    start_date, end_date = _resolve_date_bounds(conn, filters)
    where_sql, params = _build_where_clause(
        filters, start_override=start_date, end_override=end_date
    )

    reason_rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    v.return_reason_name AS label,
                    v.reason_group AS sublabel,
                    COUNT(*) AS returned_items,
                    ROUND(COALESCE(SUM(v.net_return_economic_loss), 0), 2) AS net_loss,
                    ROUND(COALESCE(SUM(v.line_revenue), 0), 2) AS returned_rev
                FROM vw_order_unit_economics v
                WHERE {where_sql}
                  AND v.order_status = 'delivered'
                  AND v.is_returned = 1
                  AND v.return_reason_name IS NOT NULL
                GROUP BY v.return_reason_name, v.reason_group
                ORDER BY returned_items DESC
                """
            ),
            params,
        )
        .mappings()
        .all()
    )
    total_ret = max(1, sum(int(r["returned_items"]) for r in reason_rows))
    by_reason = [
        SegmentBreakdownItem(
            label=str(r["label"]),
            sublabel=str(r["sublabel"]),
            delivered_items=total_ret,
            returned_items=int(r["returned_items"]),
            return_rate_pct=round((int(r["returned_items"]) / total_ret) * 100.0, 2),
            delivered_revenue_inr=float(r["returned_rev"] or 0.0),
            net_return_economic_loss_inr=float(r["net_loss"] or 0.0),
        )
        for r in reason_rows
    ]

    sku_rows = (
        conn.execute(
            text(
                f"""
                SELECT
                    v.sku,
                    v.product_name,
                    v.brand_name,
                    v.category_name,
                    v.selected_size,
                    COUNT(*) AS delivered_items,
                    SUM(v.is_returned) AS returned_items,
                    ROUND(100.0 * SUM(v.is_returned) / COUNT(*), 2) AS return_rate_pct,
                    SUM(
                        CASE WHEN v.return_reason_code IN ('SIZE_SMALL', 'SIZE_LARGE')
                        THEN 1 ELSE 0 END
                    ) AS size_returns,
                    SUM(CASE WHEN v.return_reason_code = 'QUALITY_DEFECT' THEN 1 ELSE 0 END)
                        AS quality_returns,
                    ROUND(COALESCE(SUM(v.net_return_economic_loss), 0), 2) AS net_loss
                FROM vw_order_unit_economics v
                WHERE {where_sql} AND v.order_status = 'delivered'
                GROUP BY v.sku, v.product_name, v.brand_name, v.category_name, v.selected_size
                HAVING COUNT(*) >= 20
                ORDER BY net_loss DESC
                LIMIT 10
                """
            ),
            params,
        )
        .mappings()
        .all()
    )

    top_risky_skus = [
        RiskySkuItem(
            sku=str(r["sku"]),
            product_name=str(r["product_name"]),
            brand_name=str(r["brand_name"]),
            category_name=str(r["category_name"]),
            selected_size=str(r["selected_size"]),
            delivered_items=int(r["delivered_items"]),
            returned_items=int(r["returned_items"]),
            return_rate_pct=float(r["return_rate_pct"] or 0.0),
            size_returns=int(r["size_returns"] or 0),
            quality_returns=int(r["quality_returns"] or 0),
            net_return_economic_loss_inr=float(r["net_loss"] or 0.0),
        )
        for r in sku_rows
    ]

    size_order = {"XS": 0, "S": 1, "M": 2, "L": 3, "XL": 4, "XXL": 5}
    by_size = _segment_breakdown(conn, where_sql, params, "v.selected_size", limit=10)
    by_size.sort(key=lambda item: size_order.get(item.label, 99))

    return DashboardBreakdownsResponse(
        by_brand=_segment_breakdown(conn, where_sql, params, "v.brand_name", "v.brand_code"),
        by_category=_segment_breakdown(
            conn, where_sql, params, "v.category_name", "v.category_code"
        ),
        by_payment_method=_segment_breakdown(conn, where_sql, params, "v.payment_method"),
        by_channel=[
            SegmentBreakdownItem(
                label=CHANNEL_LABELS.get(item.label, item.label),
                sublabel=item.label,
                delivered_items=item.delivered_items,
                returned_items=item.returned_items,
                return_rate_pct=item.return_rate_pct,
                delivered_revenue_inr=item.delivered_revenue_inr,
                net_return_economic_loss_inr=item.net_return_economic_loss_inr,
                avg_delay_days=item.avg_delay_days,
            )
            for item in _segment_breakdown(conn, where_sql, params, "v.sales_channel")
        ],
        by_warehouse=_segment_breakdown(
            conn, where_sql, params, "v.warehouse_code", "v.warehouse_name"
        ),
        by_region=_segment_breakdown(conn, where_sql, params, "v.region"),
        by_size=by_size,
        by_return_reason=by_reason,
        top_risky_skus=top_risky_skus,
    )
