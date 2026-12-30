"""Catalog tables: brands, categories, products, variants, and size charts."""

from sqlalchemy import (
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Brand(Base):
    """Fashion brand master table."""

    __tablename__ = "brands"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    tier: Mapped[str] = mapped_column(String(30), nullable=False)  # value | mid | premium
    origin_region: Mapped[str] = mapped_column(String(40), nullable=False)
    # Audit-only metadata (true nominal cut bias; NEVER fed as a leaked pre-purchase ML feature).
    nominal_size_offset_cm: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    data_source: Mapped[str] = mapped_column(String(24), default="synthetic", nullable=False)

    products: Mapped[list["Product"]] = relationship(back_populates="brand")


class Category(Base):
    """Apparel product category master table."""

    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    department: Mapped[str] = mapped_column(String(40), nullable=False)  # Men | Women | Unisex
    return_window_days: Mapped[int] = mapped_column(Integer, default=14, nullable=False)
    typical_fit_sensitivity: Mapped[float] = mapped_column(Float, default=0.5, nullable=False)

    products: Mapped[list["Product"]] = relationship(back_populates="category")


class Product(Base):
    """Style-level fashion product catalog entry."""

    __tablename__ = "products"
    __table_args__ = (Index("ix_products_brand_category", "brand_id", "category_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    style_code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    brand_id: Mapped[int] = mapped_column(ForeignKey("brands.id"), index=True, nullable=False)
    category_id: Mapped[int] = mapped_column(
        ForeignKey("categories.id"), index=True, nullable=False
    )
    fit_type: Mapped[str] = mapped_column(String(20), nullable=False)  # slim | regular | oversized
    material: Mapped[str] = mapped_column(String(60), nullable=False)
    mrp: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    base_price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    unit_cogs: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    description_clarity_score: Mapped[float] = mapped_column(Float, default=0.8, nullable=False)
    avg_rating: Mapped[float] = mapped_column(Float, default=4.0, nullable=False)
    batch_code: Mapped[str] = mapped_column(String(32), default="B-2025-Q3", nullable=False)
    data_source: Mapped[str] = mapped_column(String(24), default="synthetic", nullable=False)

    brand: Mapped["Brand"] = relationship(back_populates="products")
    category: Mapped["Category"] = relationship(back_populates="products")
    variants: Mapped[list["ProductVariant"]] = relationship(back_populates="product")
    size_charts: Mapped[list["SizeChart"]] = relationship(back_populates="product")


class ProductVariant(Base):
    """Sellable SKU representing a specific size and color combination."""

    __tablename__ = "product_variants"
    __table_args__ = (
        UniqueConstraint("product_id", "size", "color", name="uq_variant_product_size_color"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    sku: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True, nullable=False)
    size: Mapped[str] = mapped_column(String(10), index=True, nullable=False)
    color: Mapped[str] = mapped_column(String(40), nullable=False)
    stock_qty: Mapped[int] = mapped_column(Integer, default=100, nullable=False)

    product: Mapped["Product"] = relationship(back_populates="variants")


class SizeChart(Base):
    """Garment body measurement specs per product and size (in centimeters)."""

    __tablename__ = "size_charts"
    __table_args__ = (UniqueConstraint("product_id", "size", name="uq_size_chart_product_size"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True, nullable=False)
    size: Mapped[str] = mapped_column(String(10), nullable=False)
    chest_min_cm: Mapped[float] = mapped_column(Float, nullable=False)
    chest_max_cm: Mapped[float] = mapped_column(Float, nullable=False)
    waist_min_cm: Mapped[float] = mapped_column(Float, nullable=False)
    waist_max_cm: Mapped[float] = mapped_column(Float, nullable=False)
    hip_min_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    hip_max_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    length_cm: Mapped[float | None] = mapped_column(Float, nullable=True)

    product: Mapped["Product"] = relationship(back_populates="size_charts")
