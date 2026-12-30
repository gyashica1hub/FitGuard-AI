"""Pydantic schemas for Phase 6 Return Risk Prediction & Model Performance APIs."""

from typing import Any, Literal

from pydantic import BaseModel, Field


class RiskPredictionRequest(BaseModel):
    """Strictly pre-purchase input features (zero post-order leakage allowed)."""

    unit_price: float = Field(default=1999.0, gt=0, le=50000)
    discount_pct: float = Field(default=20.0, ge=0, le=90)
    quantity: int = Field(default=1, ge=1, le=10)
    promised_delivery_days: int = Field(default=4, ge=1, le=15)
    description_clarity_score: float = Field(default=0.80, ge=0.0, le=1.0)
    avg_rating: float = Field(default=4.2, ge=1.0, le=5.0)
    is_festival_sale: int = Field(default=0, ge=0, le=1)
    order_month: int = Field(default=11, ge=1, le=12)
    order_dayofweek: int = Field(default=5, ge=0, le=6)
    customer_prior_items: int = Field(default=2, ge=0, le=500)
    customer_prior_return_rate: float | None = Field(default=None, ge=0.0, le=1.0)
    product_prior_items: int = Field(default=80, ge=0, le=50000)
    product_prior_return_rate: float | None = Field(default=None, ge=0.0, le=1.0)
    brand_code: str = Field(default="BR-URS")
    category_code: str = Field(default="CAT-KRT")
    fit_type: Literal["slim", "regular", "oversized"] = "slim"
    selected_size: Literal["XS", "S", "M", "L", "XL", "XXL"] = "M"
    payment_method: Literal["COD", "UPI", "CARD", "WALLET"] = "COD"
    customer_segment: Literal["new", "regular", "loyal", "value_hunter"] = "new"
    region: Literal["North", "West", "South", "East"] = "West"
    sales_channel: Literal["mobile_app", "web", "mweb"] = "mobile_app"
    low_threshold: float | None = Field(default=None, ge=0.05, le=0.85)
    high_threshold: float | None = Field(default=None, ge=0.15, le=0.95)


class ShapDriver(BaseModel):
    feature: str
    label: str
    impact: float
    direction: Literal["increases_risk", "reduces_risk"]


class RiskThresholds(BaseModel):
    low_max: float
    high_min: float


class RiskPredictionResponse(BaseModel):
    model_version: str
    model_name: str
    return_probability: float
    return_probability_pct: float
    risk_tier: Literal["low", "medium", "high"]
    thresholds: RiskThresholds
    top_drivers: list[ShapDriver]
    recommended_interventions: list[str]
    note: str


class ModelPerformanceReportResponse(BaseModel):
    generated_at: str
    data_source: str
    model_version: str
    champion_model_key: str
    champion_model_name: str
    split: dict[str, Any]
    features_used: list[str]
    banned_leakage_columns_excluded: list[str]
    business_cost_assumptions: dict[str, float]
    models: list[dict[str, Any]]
    limitations: list[str]
