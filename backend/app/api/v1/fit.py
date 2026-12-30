"""FastAPI endpoints for Phase 7 AI Size & Fit Recommendation."""

from fastapi import APIRouter, HTTPException, status

from app.db.session import engine
from app.ml.fit_engine import list_fit_catalog, recommend_size, validate_fit_strategies
from app.schemas.fit import (
    FitCatalogItem,
    FitRecommendRequest,
    FitRecommendResponse,
    FitValidationResponse,
)

router = APIRouter(prefix="/fit", tags=["Size & Fit Recommendation"])


@router.get("/catalog", response_model=list[FitCatalogItem], summary="Products with fit signals")
def fit_catalog() -> list[FitCatalogItem]:
    return [FitCatalogItem(**item) for item in list_fit_catalog(engine)]


@router.post("/recommend", response_model=FitRecommendResponse, summary="Recommend garment size")
def fit_recommend(request: FitRecommendRequest) -> FitRecommendResponse:
    try:
        res = recommend_size(
            engine,
            product_id=request.product_id,
            chest_cm=request.chest_cm,
            waist_cm=request.waist_cm,
            hip_cm=request.hip_cm,
            usual_size=request.usual_size,
            preferred_fit=request.preferred_fit,
            use_empirical_adjustment=request.use_empirical_adjustment,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return FitRecommendResponse(**res)


@router.get(
    "/validation",
    response_model=FitValidationResponse,
    summary="Evaluate rule baseline vs feedback-adjusted strategy",
)
def fit_validation() -> FitValidationResponse:
    return FitValidationResponse(**validate_fit_strategies(engine))
