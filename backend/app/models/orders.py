"""Order, fulfillment, shipment, return, and review transaction models."""

from datetime import date

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class Warehouse(Base):
    """Fulfillment center master table."""

    __tablename__ = "warehouses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False)
    region: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    target_sla_days: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    daily_capacity: Mapped[int] = mapped_column(Integer, default=1500, nullable=False)


class Order(Base):
    """Customer order header."""

    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint("gross_amount >= 0", name="ck_orders_gross_nonneg"),
        CheckConstraint("discount_amount >= 0", name="ck_orders_discount_nonneg"),
        CheckConstraint("net_amount >= 0", name="ck_orders_net_nonneg"),
        Index("ix_orders_date_payment", "order_date", "payment_method"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_number: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), index=True, nullable=False)
    order_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    order_status: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    gross_amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    discount_amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    net_amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    promised_delivery_days: Mapped[int] = mapped_column(Integer, nullable=False)
    sales_channel: Mapped[str] = mapped_column(String(30), default="mobile_app", nullable=False)
    is_festival_sale: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    data_source: Mapped[str] = mapped_column(String(24), default="synthetic", nullable=False)


class OrderItem(Base):
    """Line item belonging to an order — grain for risk prediction, returns, and unit economics."""

    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_order_items_qty_pos"),
        CheckConstraint("unit_price >= 0", name="ck_order_items_price_nonneg"),
        CheckConstraint("unit_cogs >= 0", name="ck_order_items_cogs_nonneg"),
        CheckConstraint("forward_shipping_cost >= 0", name="ck_order_items_fwd_ship_nonneg"),
        CheckConstraint("packaging_cost >= 0", name="ck_order_items_pkg_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True, nullable=False)
    variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id"), index=True, nullable=False
    )
    quantity: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    selected_size: Mapped[str] = mapped_column(String(10), index=True, nullable=False)
    unit_mrp: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    unit_price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    unit_discount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    discount_pct: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    unit_cogs: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    forward_shipping_cost: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    packaging_cost: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    cost_basis: Mapped[str] = mapped_column(
        String(24), default="estimated_assumption", nullable=False
    )


class Shipment(Base):
    """Order-level shipment and carrier delivery performance."""

    __tablename__ = "shipments"
    __table_args__ = (Index("ix_shipments_wh_carrier", "warehouse_id", "carrier_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), unique=True, nullable=False)
    warehouse_id: Mapped[int] = mapped_column(
        ForeignKey("warehouses.id"), index=True, nullable=False
    )
    carrier_name: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    dispatched_date: Mapped[date] = mapped_column(Date, nullable=False)
    promised_date: Mapped[date] = mapped_column(Date, nullable=False)
    delivered_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    delay_days: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    delivery_status: Mapped[str] = mapped_column(String(24), index=True, nullable=False)


class ReturnReason(Base):
    """Standardized return reason taxonomy."""

    __tablename__ = "return_reasons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    reason_group: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    is_avoidable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class ReturnRecord(Base):
    """Item-level return event with separated refund, recovery value, and incremental costs."""

    __tablename__ = "returns"
    __table_args__ = (
        CheckConstraint("refund_amount >= 0", name="ck_returns_refund_nonneg"),
        CheckConstraint("reverse_shipping_cost >= 0", name="ck_returns_rev_ship_nonneg"),
        CheckConstraint("processing_cost >= 0", name="ck_returns_proc_nonneg"),
        CheckConstraint("restocking_cost >= 0", name="ck_returns_restock_nonneg"),
        CheckConstraint("recovery_value >= 0", name="ck_returns_recovery_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_item_id: Mapped[int] = mapped_column(
        ForeignKey("order_items.id"), unique=True, nullable=False
    )
    reason_id: Mapped[int] = mapped_column(
        ForeignKey("return_reasons.id"), index=True, nullable=False
    )
    return_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    days_after_delivery: Mapped[int] = mapped_column(Integer, nullable=False)
    qc_grade: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    fit_feedback: Mapped[str | None] = mapped_column(String(20), nullable=True)
    refund_amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    reverse_shipping_cost: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    processing_cost: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    restocking_cost: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    recovery_value: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    resolution_days: Mapped[int] = mapped_column(Integer, nullable=False)
    cost_basis: Mapped[str] = mapped_column(
        String(24), default="estimated_assumption", nullable=False
    )
    status: Mapped[str] = mapped_column(String(24), default="refunded", nullable=False)
    return_comment: Mapped[str | None] = mapped_column(Text, nullable=True)


class Review(Base):
    """Customer product review linked to real orders/items for NLP intelligence."""

    __tablename__ = "reviews"
    __table_args__ = (Index("ix_reviews_product_date", "product_id", "review_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_item_id: Mapped[int | None] = mapped_column(
        ForeignKey("order_items.id"), index=True, nullable=True
    )
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True, nullable=False)
    customer_id: Mapped[int | None] = mapped_column(
        ForeignKey("customers.id"), index=True, nullable=True
    )
    rating: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    review_text: Mapped[str] = mapped_column(Text, nullable=False)
    # Optional ground-truth label populated on synthetic reviews for evaluation audit (Phase 9)
    sentiment_label: Mapped[str | None] = mapped_column(String(20), nullable=True)
    complaint_aspect: Mapped[str | None] = mapped_column(String(40), index=True, nullable=True)
    review_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    data_source: Mapped[str] = mapped_column(String(24), default="synthetic", nullable=False)
