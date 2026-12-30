"""FastAPI endpoints for the Phase 5 Executive Intelligence Dashboard."""

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.analytics.dashboard_service import (
    DashboardFilters,
    get_breakdowns,
    get_filter_options,
    get_overview,
    get_trends,
)
from app.db.session import get_db
from app.schemas.dashboard import (
    DashboardBreakdownsResponse,
    DashboardFilterOptions,
    DashboardOverviewResponse,
    DashboardTrendsResponse,
)

router = APIRouter(prefix="/dashboard", tags=["Executive Dashboard"])


def _parse_filters(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    brand_code: str | None = Query(default=None),
    category_code: str | None = Query(default=None),
    sku: str | None = Query(default=None),
    size: str | None = Query(default=None),
    region: str | None = Query(default=None),
    pin_code: str | None = Query(default=None),
    warehouse_code: str | None = Query(default=None),
    payment_method: str | None = Query(default=None),
    customer_segment: str | None = Query(default=None),
    sales_channel: str | None = Query(default=None),
    reason_code: str | None = Query(default=None),
) -> DashboardFilters:
    return DashboardFilters(
        start_date=start_date,
        end_date=end_date,
        brand_code=brand_code or None,
        category_code=category_code or None,
        sku=sku or None,
        size=size or None,
        region=region or None,
        pin_code=pin_code or None,
        warehouse_code=warehouse_code or None,
        payment_method=payment_method or None,
        customer_segment=customer_segment or None,
        sales_channel=sales_channel or None,
        reason_code=reason_code or None,
    )


@router.get("/filters", response_model=DashboardFilterOptions, summary="Available filter options")
def dashboard_filters(db: Session = Depends(get_db)) -> DashboardFilterOptions:
    return get_filter_options(db.connection())


@router.get("/overview", response_model=DashboardOverviewResponse, summary="Executive KPI summary")
def dashboard_overview(
    filters: DashboardFilters = Depends(_parse_filters),
    db: Session = Depends(get_db),
) -> DashboardOverviewResponse:
    return get_overview(db.connection(), filters)


@router.get("/trends", response_model=DashboardTrendsResponse, summary="Return & revenue trends")
def dashboard_trends(
    granularity: Literal["day", "week", "month"] = Query(default="week"),
    filters: DashboardFilters = Depends(_parse_filters),
    db: Session = Depends(get_db),
) -> DashboardTrendsResponse:
    return get_trends(db.connection(), filters, granularity=granularity)


@router.get(
    "/breakdowns",
    response_model=DashboardBreakdownsResponse,
    summary="Multi-dimensional return breakdowns",
)
def dashboard_breakdowns(
    filters: DashboardFilters = Depends(_parse_filters),
    db: Session = Depends(get_db),
) -> DashboardBreakdownsResponse:
    return get_breakdowns(db.connection(), filters)
