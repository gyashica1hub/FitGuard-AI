"""FastAPI endpoints for Phase 9 Customer Review Intelligence (NLP)."""

from typing import Any

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

from app.analytics.nlp_service import (
    classify_review_text,
    get_nlp_bundle_and_eval,
    get_review_evidence,
    get_reviews_overview,
)
from app.db.session import engine

router = APIRouter(prefix="/reviews", tags=["Customer Review Intelligence"])


class ClassifyReviewRequest(BaseModel):
    text: str = Field(..., min_length=5, max_length=2000)


@router.get("/overview", summary="Sentiment mix, aspects, brand sentiment, and complaint spikes")
def reviews_overview(brand_code: str | None = Query(default=None)) -> dict[str, Any]:
    return get_reviews_overview(engine, brand_code=brand_code or None)


@router.get("/evidence", summary="Representative anonymized review snippets")
def reviews_evidence(
    aspect: str | None = Query(default=None),
    sentiment: str | None = Query(default=None),
    brand_code: str | None = Query(default=None),
    limit: int = Query(default=12, ge=1, le=40),
) -> list[dict[str, Any]]:
    return get_review_evidence(
        engine,
        aspect=aspect or None,
        sentiment=sentiment or None,
        brand_code=brand_code or None,
        limit=limit,
    )


@router.get("/nlp-evaluation", summary="Holdout comparison of TF-IDF NLP models")
def nlp_evaluation() -> dict[str, Any]:
    return get_nlp_bundle_and_eval()["evaluation"]


@router.post("/classify", summary="Live sentiment & complaint-aspect classification")
def classify_review(payload: ClassifyReviewRequest) -> dict[str, Any]:
    return classify_review_text(payload.text)
