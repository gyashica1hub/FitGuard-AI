"""Pydantic schemas for Phase 7 AI Size & Fit Recommendation APIs."""

from typing import Literal

from pydantic import BaseModel, Field


class FitCatalogItem(BaseModel):
    product_id: int
    style_code: str
    name: str
    fit_type: str
    brand_code: str
    brand_name: str
    category_code: str
    category_name: str
    mrp: float
    base_price: float
    delivered_items: int
    too_small_returns: int
    too_large_returns: int
    too_small_rate_pct: float
    too_large_rate_pct: float


class FitRecommendRequest(BaseModel):
    product_id: int = Field(ge=1)
    chest_cm: float | None = Field(default=None, ge=65, le=150)
    waist_cm: float | None = Field(default=None, ge=50, le=145)
    hip_cm: float | None = Field(default=None, ge=70, le=160)
    usual_size: Literal["XS", "S", "M", "L", "XL", "XXL"] | None = None
    preferred_fit: Literal["slim", "regular", "oversized"] = "regular"
    use_empirical_adjustment: bool = True


class FitZoneItem(BaseModel):
    dimension: str
    user_cm: float | None
    garment_min_cm: float
    garment_max_cm: float
    garment_mid_cm: float
    diff_cm: float
    zone: Literal["tight", "ideal", "relaxed", "unknown"]


class SizeScoreItem(BaseModel):
    size: str
    score: float
    distance: float
    chest_mid_cm: float
    waist_mid_cm: float
    hip_mid_cm: float | None


class EmpiricalFitSignal(BaseModel):
    delivered_items: int
    too_small_returns: int
    too_large_returns: int
    too_small_rate_pct: float
    too_large_rate_pct: float
    sample_sufficient: bool


class FitRecommendResponse(BaseModel):
    product_id: int
    style_code: str
    product_name: str
    brand_name: str
    category_name: str
    garment_fit: str
    recommended_size: str
    alternative_size: str
    baseline_size: str
    empirical_shift_steps: int
    confidence_level: Literal["high", "medium", "low"]
    confidence_score: float
    used_measurements: bool
    reasons: list[str]
    fit_zones: list[FitZoneItem]
    size_scores: list[SizeScoreItem]
    empirical_signal: EmpiricalFitSignal
    disclaimer: str


class FitValidationResponse(BaseModel):
    evaluated_fit_returns: int
    shifted_recommendations: int
    rule_baseline_alignment_pct: float
    feedback_adjusted_alignment_pct: float
    delta_pp: float
    methodology_note: str
    limitations: list[str]
