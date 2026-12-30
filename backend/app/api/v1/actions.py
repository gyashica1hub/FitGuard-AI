"""FastAPI endpoints for Phase 11 Business Action Tracker & Intervention Evaluation."""

from datetime import UTC, date, datetime
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import get_current_user, log_audit_event
from app.db.session import get_db
from app.models import BusinessIntervention, User

router = APIRouter(prefix="/actions", tags=["Business Action Tracker"])

StatusType = Literal[
    "open",
    "under_investigation",
    "action_assigned",
    "in_progress",
    "resolved",
    "monitoring",
]
PriorityType = Literal["low", "medium", "high", "critical"]


class ActionCreateRequest(BaseModel):
    title: str = Field(..., min_length=4, max_length=200)
    problem_summary: str = Field(..., min_length=5, max_length=1500)
    priority: PriorityType = "high"
    suspected_root_cause: str = Field(..., min_length=3, max_length=500)
    recommended_action: str = Field(..., min_length=5, max_length=800)
    assigned_team: str = Field(default="Product & Sizing", max_length=60)
    target_date: date | None = None
    baseline_return_rate: float | None = Field(default=None, ge=0, le=100)
    post_return_rate: float | None = Field(default=None, ge=0, le=100)
    notes: str | None = None


class ActionUpdateRequest(BaseModel):
    status: StatusType | None = None
    priority: PriorityType | None = None
    assigned_team: str | None = Field(default=None, max_length=60)
    post_return_rate: float | None = Field(default=None, ge=0, le=100)
    notes: str | None = None


def _ensure_seeded_actions(db: Session) -> None:
    count = int(db.execute(select(func.count(BusinessIntervention.id))).scalar_one())
    if count > 0:
        return
    seeds = [
        BusinessIntervention(
            issue_code="ACT-001",
            title="UrbanSutra Slim M/L Size Chart Calibration (SC-01)",
            problem_summary=(
                "Post-Nov 2026 slim-fit Kurtas & Trousers (sizes M/L) jumped from "
                "30.06% to 54.79% return rate (z=12.54) driven by 'Size too small'."
            ),
            priority="critical",
            suspected_root_cause="Supplier batch B-2026-Q4 chest/waist cut runs ~1 size tight.",
            recommended_action=(
                "Verify batch garment measurements, publish FitGuard size-up nudge "
                "(M -> L), and run a 2-week A/B check."
            ),
            assigned_team="Product & Sizing",
            status="in_progress",
            target_date=date(2027, 1, 15),
            baseline_return_rate=54.79,
            notes="QA team received 20 sample units; provisional PDP fit banner drafted.",
        ),
        BusinessIntervention(
            issue_code="ACT-002",
            title="WH-MUM SwiftRoute Carrier Rebalancing (SC-02)",
            problem_summary=(
                "Bhiwandi West Hub (WH-MUM) average delay with SwiftRoute Express climbed "
                "from 0.37d to 3.51d, lifting returns from 26.52% to 46.85%."
            ),
            priority="critical",
            suspected_root_cause="Regional hub sorting bottleneck on COD shipments.",
            recommended_action=(
                "Shift 40% of West COD volume to Delhivery Air / BlueShip until SLA < 1.0d."
            ),
            assigned_team="Supply Chain",
            status="action_assigned",
            target_date=date(2027, 1, 10),
            baseline_return_rate=46.85,
            notes="Carrier SLA review scheduled with West hub operations lead.",
        ),
        BusinessIntervention(
            issue_code="ACT-003",
            title="Kaya Thread Batch B-2026-Q3 Fabric QC Hold (SC-03)",
            problem_summary=(
                "Elevated stitching/fabric defect complaints across 3 dress SKUs correlated "
                "with higher damaged/refurbish QC grades."
            ),
            priority="high",
            suspected_root_cause="Defective seam batch from vendor lot B-2026-Q3.",
            recommended_action=(
                "Hold remaining lot for 100% seam-tension inspection & negotiate vendor credit."
            ),
            assigned_team="Merchandising & QA",
            status="monitoring",
            target_date=date(2026, 12, 31),
            baseline_return_rate=44.2,
            post_return_rate=31.8,
            notes="Example post-intervention tracking figure (illustrative demo entry).",
        ),
        BusinessIntervention(
            issue_code="ACT-004",
            title="Deccan Drape Color-Calibrated Imagery Refresh (SC-04)",
            problem_summary=(
                "Low listing clarity scores (0.38-0.44) coincide with rising color and "
                "appearance mismatch returns."
            ),
            priority="medium",
            suspected_root_cause="Studio lighting oversaturating zari/tissue saree tones.",
            recommended_action="Re-shoot daylight fabric close-ups and clarify sheen notes.",
            assigned_team="Brand Management",
            status="under_investigation",
            target_date=date(2027, 1, 25),
            baseline_return_rate=39.1,
            notes="Creative ops reviewing top 4 affected SKUs.",
        ),
    ]
    db.add_all(seeds)
    db.commit()


def _serialize(a: BusinessIntervention) -> dict[str, Any]:
    delta_pp = None
    if a.baseline_return_rate is not None and a.post_return_rate is not None:
        delta_pp = round(a.post_return_rate - a.baseline_return_rate, 2)
    return {
        "id": a.id,
        "issue_code": a.issue_code,
        "title": a.title,
        "problem_summary": a.problem_summary,
        "priority": a.priority,
        "suspected_root_cause": a.suspected_root_cause,
        "recommended_action": a.recommended_action,
        "assigned_team": a.assigned_team,
        "status": a.status,
        "target_date": a.target_date.isoformat() if a.target_date else None,
        "baseline_return_rate": a.baseline_return_rate,
        "post_return_rate": a.post_return_rate,
        "delta_pp": delta_pp,
        "notes": a.notes,
        "created_at": a.created_at.isoformat(),
        "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
    }


@router.get("", summary="List business action items and pre-vs-post summary")
def list_actions(
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    _ensure_seeded_actions(db)
    stmt = select(BusinessIntervention).order_by(BusinessIntervention.id.desc())
    if status_filter:
        stmt = stmt.where(BusinessIntervention.status == status_filter)
    if priority:
        stmt = stmt.where(BusinessIntervention.priority == priority)
    rows = db.execute(stmt).scalars().all()
    items = [_serialize(r) for r in rows]

    deltas = [it["delta_pp"] for it in items if it["delta_pp"] is not None]
    avg_delta = round(sum(deltas) / len(deltas), 2) if deltas else None

    return {
        "total": len(items),
        "avg_post_vs_baseline_pp": avg_delta,
        "status_counts": {
            st: sum(1 for it in items if it["status"] == st)
            for st in (
                "open",
                "under_investigation",
                "action_assigned",
                "in_progress",
                "resolved",
                "monitoring",
            )
        },
        "items": items,
    }


@router.post("", status_code=status.HTTP_201_CREATED, summary="Create business action item")
def create_action(
    payload: ActionCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    _ensure_seeded_actions(db)
    next_num = int(db.execute(select(func.count(BusinessIntervention.id))).scalar_one()) + 1
    code = f"ACT-{next_num:03d}"
    while (
        db.execute(
            select(BusinessIntervention).where(BusinessIntervention.issue_code == code)
        ).scalar_one_or_none()
        is not None
    ):
        next_num += 1
        code = f"ACT-{next_num:03d}"

    item = BusinessIntervention(
        issue_code=code,
        title=payload.title,
        problem_summary=payload.problem_summary,
        priority=payload.priority,
        suspected_root_cause=payload.suspected_root_cause,
        recommended_action=payload.recommended_action,
        assigned_team=payload.assigned_team,
        status="open",
        target_date=payload.target_date,
        baseline_return_rate=payload.baseline_return_rate,
        post_return_rate=payload.post_return_rate,
        notes=payload.notes,
        created_at=datetime.now(UTC),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    log_audit_event(
        db,
        action="create_action_item",
        entity_type="business_intervention",
        user_id=user.id,
        entity_id=item.issue_code,
        details={"title": item.title, "priority": item.priority},
    )
    return _serialize(item)


@router.patch("/{action_id}", summary="Update status, notes, or post-intervention rate")
def update_action(
    action_id: int,
    payload: ActionUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    item = db.get(BusinessIntervention, action_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Action not found.")
    if payload.status is not None:
        item.status = payload.status
        if payload.status == "resolved":
            item.resolved_at = datetime.now(UTC)
    if payload.priority is not None:
        item.priority = payload.priority
    if payload.assigned_team is not None:
        item.assigned_team = payload.assigned_team
    if payload.post_return_rate is not None:
        item.post_return_rate = payload.post_return_rate
    if payload.notes is not None:
        item.notes = payload.notes
    db.commit()
    db.refresh(item)
    log_audit_event(
        db,
        action="update_action_item",
        entity_type="business_intervention",
        user_id=user.id,
        entity_id=item.issue_code,
        details={"status": item.status, "priority": item.priority},
    )
    return _serialize(item)
