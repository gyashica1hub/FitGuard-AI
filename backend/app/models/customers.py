"""Customer and optional body-measurement profile models (data-minimized)."""

from datetime import date

from sqlalchemy import Boolean, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Customer(Base):
    """Anonymized customer entity — zero raw PII (no phone, email, or street address)."""

    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    segment: Mapped[str] = mapped_column(
        String(30), index=True, nullable=False
    )  # new | regular | loyal | value_hunter
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False)
    region: Mapped[str] = mapped_column(
        String(20), index=True, nullable=False
    )  # North | South | West | East
    pin_code: Mapped[str] = mapped_column(String(10), index=True, nullable=False)
    signup_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    data_source: Mapped[str] = mapped_column(String(24), default="synthetic", nullable=False)

    measurement: Mapped["CustomerMeasurement | None"] = relationship(
        back_populates="customer", uselist=False
    )


class CustomerMeasurement(Base):
    """Optional customer measurements stored only with explicit consent."""

    __tablename__ = "customer_measurements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.id"), unique=True, nullable=False
    )
    height_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    weight_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    chest_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    waist_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    hip_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    preferred_fit: Mapped[str] = mapped_column(String(20), default="regular", nullable=False)
    usual_size: Mapped[str | None] = mapped_column(String(10), nullable=True)
    consent_granted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    updated_at: Mapped[date] = mapped_column(Date, nullable=False)

    customer: Mapped["Customer"] = relationship(back_populates="measurement")
