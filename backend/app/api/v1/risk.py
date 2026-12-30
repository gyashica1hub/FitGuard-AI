"""FastAPI endpoints for Return Risk Prediction, SHAP explanations, and Model Performance."""

from fastapi import APIRouter, HTTPException, status

from app.ml.service import load_evaluation_report, predict_order_risk
from app.schemas.risk import (
    ModelPerformanceReportResponse,
    RiskPredictionRequest,
    RiskPredictionResponse,
)

router = APIRouter(prefix="/risk", tags=["Return Risk & XAI"])


@router.get(
    "/models",
    response_model=ModelPerformanceReportResponse,
    summary="Measured model comparison and calibration report",
)
def get_model_performance() -> ModelPerformanceReportResponse:
    try:
        report = load_evaluation_report()
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    return ModelPerformanceReportResponse(**report)


@router.post(
    "/predict",
    response_model=RiskPredictionResponse,
    summary="Predict pre-purchase return probability with SHAP explanation",
)
def predict_risk(request: RiskPredictionRequest) -> RiskPredictionResponse:
    payload = request.model_dump()
    low_t = payload.pop("low_threshold", None)
    high_t = payload.pop("high_threshold", None)
    try:
        result = predict_order_risk(payload, low_threshold=low_t, high_threshold=high_t)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    return RiskPredictionResponse(**result)
