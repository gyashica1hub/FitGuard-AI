"""FastAPI endpoints for Phase 8 Root Cause Analysis & Smart Alerts."""

from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.analytics.anomaly_engine import list_alerts, run_alert_scan
from app.analytics.rca_engine import (
    analyze_root_causes,
    compute_mix_rate_decomposition,
    compute_return_lag_curve,
    drilldown_segment_evidence,
)
from app.core.security import log_audit_event, require_roles
from app.db.session import get_db
from app.models import BusinessAlert, User

rca_router = APIRouter(prefix="/rca", tags=["Root Cause Analysis"])
alerts_router = APIRouter(prefix="/alerts", tags=["Smart Alerts"])


class AlertStatusUpdate(BaseModel):
    status: Literal["open", "acknowledged", "investigating", "escalated", "resolved", "dismissed"]


@rca_router.get("/analyze", summary="Automated root cause analysis with Wilson CIs and z-tests")
def rca_analyze(
    baseline_start: date = Query(default=date(2026, 7, 1)),
    baseline_end: date = Query(default=date(2026, 9, 30)),
    current_start: date = Query(default=date(2026, 10, 1)),
    current_end: date = Query(default=date(2026, 12, 28)),
    dimension: str = Query(default="style_code"),
    min_sample: int = Query(default=30, ge=10, le=500),
    brand_code: str | None = Query(default=None),
    mature_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return analyze_root_causes(
        db.connection(),
        baseline_start=baseline_start,
        baseline_end=baseline_end,
        current_start=current_start,
        current_end=current_end,
        dimension=dimension,
        min_sample=min_sample,
        brand_code=brand_code or None,
        mature_only=mature_only,
    )


@rca_router.get(
    "/lag-curve",
    summary="Return velocity lag curve (D+1 to D+14) correcting for right-censoring bias",
)
def rca_lag_curve(
    baseline_start: date = Query(default=date(2026, 7, 1)),
    baseline_end: date = Query(default=date(2026, 9, 30)),
    current_start: date = Query(default=date(2026, 10, 1)),
    current_end: date = Query(default=date(2026, 12, 28)),
    brand_code: str | None = Query(default="ALL"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_return_lag_curve(
        db.connection(),
        baseline_start=baseline_start,
        baseline_end=baseline_end,
        current_start=current_start,
        current_end=current_end,
        brand_code=None if not brand_code or brand_code == "ALL" else brand_code,
    )


@rca_router.get(
    "/mix-decomposition",
    summary="Kitagawa mix-shift vs within-segment rate-change decomposition",
)
def rca_mix_decomposition(
    baseline_start: date = Query(default=date(2026, 7, 1)),
    baseline_end: date = Query(default=date(2026, 9, 30)),
    current_start: date = Query(default=date(2026, 10, 1)),
    current_end: date = Query(default=date(2026, 12, 28)),
    group_by: str = Query(default="payment_group"),
    brand_code: str | None = Query(default="BR-MTC"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_mix_rate_decomposition(
        db.connection(),
        baseline_start=baseline_start,
        baseline_end=baseline_end,
        current_start=current_start,
        current_end=current_end,
        group_by=group_by,
        brand_code=None if brand_code == "ALL" else brand_code,
    )


@rca_router.get("/drilldown", summary="Traceable reason and review evidence for a segment")
def rca_drilldown(
    dimension: str = Query(...),
    segment_key: str = Query(...),
    current_start: date = Query(default=date(2026, 10, 1)),
    current_end: date = Query(default=date(2026, 12, 28)),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return drilldown_segment_evidence(
        db.connection(),
        dimension=dimension,
        segment_key=segment_key,
        current_start=current_start,
        current_end=current_end,
    )


@alerts_router.get("", summary="List smart anomaly alerts")
def get_alerts(
    severity: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return list_alerts(db, severity=severity or None, status=status_filter or None)


@alerts_router.post("/run", summary="Run anomaly scan and persist deduplicated alerts")
def trigger_alert_scan(
    user: User = Depends(require_roles("admin", "business_analyst", "supply_chain_manager")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    result = run_alert_scan(db)
    log_audit_event(
        db,
        action="run_alert_scan",
        entity_type="business_alert",
        user_id=user.id,
        details={"alerts_upserted": result.get("alerts_upserted", 0)},
    )
    return result


@alerts_router.patch("/{alert_id}/status", summary="Update alert workflow status")
def update_alert_status(
    alert_id: int,
    payload: AlertStatusUpdate,
    user: User = Depends(require_roles("admin", "business_analyst", "supply_chain_manager")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    alert = db.get(BusinessAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found.")
    alert.status = payload.status
    db.commit()
    log_audit_event(
        db,
        action="update_alert_status",
        entity_type="business_alert",
        user_id=user.id,
        entity_id=alert.alert_code,
        details={"status": alert.status},
    )
    return {"id": alert.id, "alert_code": alert.alert_code, "status": alert.status}
