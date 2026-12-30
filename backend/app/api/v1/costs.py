"""FastAPI endpoints for Phase 10 Return Cost Analytics & What-If Scenario Simulator."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.analytics.cost_simulator import (
    get_active_assumption,
    get_cost_analytics,
    simulate_scenarios,
    update_active_assumption,
)
from app.core.security import log_audit_event, require_roles
from app.db.session import get_db
from app.models import User

router = APIRouter(prefix="/costs", tags=["Return Cost & Simulator"])


class CostAssumptionUpdate(BaseModel):
    forward_shipping_inr: float = Field(ge=0, le=500)
    reverse_shipping_inr: float = Field(ge=0, le=600)
    packaging_inr: float = Field(ge=0, le=200)
    processing_inr: float = Field(ge=0, le=300)
    restocking_inr: float = Field(ge=0, le=250)
    resaleable_recovery_pct: float = Field(ge=0.0, le=1.0)
    refurbish_recovery_pct: float = Field(ge=0.0, le=1.0)
    damaged_recovery_pct: float = Field(ge=0.0, le=1.0)


class SimulateRequest(BaseModel):
    size_recommendation: float = Field(default=60.0, ge=0, le=100)
    size_chart_fix: float = Field(default=50.0, ge=0, le=100)
    listing_clarity: float = Field(default=40.0, ge=0, le=100)
    delivery_sla: float = Field(default=55.0, ge=0, le=100)
    quality_inspection: float = Field(default=45.0, ge=0, le=100)
    packaging_upgrade: float = Field(default=30.0, ge=0, le=100)


@router.get("/analytics", summary="Return cost waterfall and breakdowns (no double-counting)")
def cost_analytics(db: Session = Depends(get_db)) -> dict[str, Any]:
    return get_cost_analytics(db)


@router.get("/assumptions", summary="Get active cost assumptions")
def get_assumptions(db: Session = Depends(get_db)) -> dict[str, Any]:
    try:
        return get_active_assumption(db)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.put("/assumptions", summary="Update editable cost assumptions")
def put_assumptions(
    payload: CostAssumptionUpdate,
    user: User = Depends(require_roles("admin", "business_analyst", "supply_chain_manager")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    try:
        updated = update_active_assumption(db, payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    log_audit_event(
        db,
        action="update_cost_assumptions",
        entity_type="cost_assumption",
        user_id=user.id,
        details=payload.model_dump(),
    )
    return updated


@router.post("/simulate", summary="Run 3-scenario what-if return reduction simulation")
def run_simulation(payload: SimulateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    return simulate_scenarios(db, payload.model_dump())
