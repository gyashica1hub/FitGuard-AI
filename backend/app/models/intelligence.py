"""ML predictions, cost assumptions, alerts, and business action tracker models."""

from datetime import UTC, date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class Prediction(Base):
    """Stored pre-purchase return risk score with SHAP drivers and helpful intervention."""

    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_item_id: Mapped[int] = mapped_column(
        ForeignKey("order_items.id"), index=True, nullable=False
    )
    model_version: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    return_probability: Mapped[float] = mapped_column(Float, nullable=False)
    risk_tier: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    threshold_used: Mapped[float] = mapped_column(Float, nullable=False)
    top_drivers_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    recommended_intervention: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )


class CostAssumption(Base):
    """Configurable unit-economics assumptions for Return Cost & What-If Simulator."""

    __tablename__ = "cost_assumptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    version: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    forward_shipping_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    reverse_shipping_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    packaging_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    processing_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    restocking_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    resaleable_recovery_pct: Mapped[float] = mapped_column(Float, nullable=False)
    refurbish_recovery_pct: Mapped[float] = mapped_column(Float, nullable=False)
    damaged_recovery_pct: Mapped[float] = mapped_column(Float, nullable=False)
    unsellable_recovery_pct: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )


class BusinessAlert(Base):
    """Automated anomaly alert raised by statistical or ML monitoring (Phase 8)."""

    __tablename__ = "business_alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    alert_code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    severity: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    metric_name: Mapped[str] = mapped_column(String(60), nullable=False)
    segment_type: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    segment_value: Mapped[str] = mapped_column(String(160), nullable=False)
    baseline_value: Mapped[float] = mapped_column(Float, nullable=False)
    current_value: Mapped[float] = mapped_column(Float, nullable=False)
    sample_size: Mapped[int] = mapped_column(Integer, nullable=False)
    z_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(24), index=True, default="open", nullable=False)
    evidence_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    recommended_action: Mapped[str] = mapped_column(Text, nullable=False)
    assigned_team: Mapped[str] = mapped_column(String(60), nullable=False)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), index=True, nullable=False
    )


class BusinessIntervention(Base):
    """Closed-loop business issue & action tracker linking evidence to post-fix outcomes."""

    __tablename__ = "business_interventions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    issue_code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    alert_id: Mapped[int | None] = mapped_column(
        ForeignKey("business_alerts.id"), index=True, nullable=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    problem_summary: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    priority: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    suspected_root_cause: Mapped[str] = mapped_column(Text, nullable=False)
    recommended_action: Mapped[str] = mapped_column(Text, nullable=False)
    assigned_team: Mapped[str] = mapped_column(String(60), nullable=False)
    owner_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(28), index=True, default="open", nullable=False)
    target_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    baseline_return_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    post_return_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
