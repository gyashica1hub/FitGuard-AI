"""Pydantic response schemas for Phase 5 Executive Intelligence Dashboard APIs."""

from datetime import date

from pydantic import BaseModel


class FilterOption(BaseModel):
    value: str
    label: str


class DashboardFilterOptions(BaseModel):
    min_date: date
    max_date: date
    brands: list[FilterOption]
    categories: list[FilterOption]
    sizes: list[str]
    regions: list[str]
    warehouses: list[FilterOption]
    payment_methods: list[str]
    customer_segments: list[str]
    sales_channels: list[FilterOption]
    return_reasons: list[FilterOption]


class KpiPeriodMetrics(BaseModel):
    total_orders: int
    delivered_orders: int
    cancelled_orders: int
    cancellation_rate_pct: float
    delivered_items: int
    returned_items: int
    return_rate_pct: float
    avoidable_return_share_pct: float
    delivered_revenue_inr: float
    net_retained_revenue_inr: float
    aov_inr: float
    total_refunds_inr: float
    incremental_return_cost_inr: float
    recovered_inventory_value_inr: float
    net_return_economic_loss_inr: float
    late_delivery_rate_pct: float
    avg_resolution_days: float | None
    avg_review_rating: float | None
    repeat_customer_rate_pct: float
    high_risk_proxy_items: int
    high_risk_proxy_pct: float
    actual_cost_basis_pct: float


class DashboardOverviewResponse(BaseModel):
    start_date: date
    end_date: date
    prev_start_date: date
    prev_end_date: date
    data_source: str = "synthetic"
    current: KpiPeriodMetrics
    previous: KpiPeriodMetrics | None
    deltas: dict[str, float | None]


class TrendPoint(BaseModel):
    period: str
    delivered_orders: int
    delivered_items: int
    returned_items: int
    return_rate_pct: float
    delivered_revenue_inr: float
    net_return_economic_loss_inr: float
    late_delivery_rate_pct: float


class DashboardTrendsResponse(BaseModel):
    granularity: str
    points: list[TrendPoint]


class SegmentBreakdownItem(BaseModel):
    label: str
    sublabel: str | None = None
    delivered_items: int
    returned_items: int
    return_rate_pct: float
    delivered_revenue_inr: float
    net_return_economic_loss_inr: float
    avg_delay_days: float | None = None


class RiskySkuItem(BaseModel):
    sku: str
    product_name: str
    brand_name: str
    category_name: str
    selected_size: str
    delivered_items: int
    returned_items: int
    return_rate_pct: float
    size_returns: int
    quality_returns: int
    net_return_economic_loss_inr: float


class DashboardBreakdownsResponse(BaseModel):
    by_brand: list[SegmentBreakdownItem]
    by_category: list[SegmentBreakdownItem]
    by_payment_method: list[SegmentBreakdownItem]
    by_channel: list[SegmentBreakdownItem]
    by_warehouse: list[SegmentBreakdownItem]
    by_region: list[SegmentBreakdownItem]
    by_size: list[SegmentBreakdownItem]
    by_return_reason: list[SegmentBreakdownItem]
    top_risky_skus: list[RiskySkuItem]
