"""Application metadata and honest module-readiness endpoint."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.schemas.common import AppMetaResponse, ModuleReadiness

router = APIRouter(tags=["System"])

MODULES: list[ModuleReadiness] = [
    ModuleReadiness(
        id="executive", name="Executive Intelligence Dashboard", phase=5, status="ready"
    ),
    ModuleReadiness(
        id="risk", name="Intelligent Return Risk Prediction", phase=6, status="planned"
    ),
    ModuleReadiness(id="fit", name="AI Size & Fit Recommendation", phase=7, status="planned"),
    ModuleReadiness(id="rca", name="Return Root Cause Analysis Engine", phase=8, status="planned"),
    ModuleReadiness(
        id="alerts", name="Anomaly Detection & Smart Alerts", phase=8, status="planned"
    ),
    ModuleReadiness(
        id="reviews", name="Customer Review Intelligence (NLP)", phase=9, status="planned"
    ),
    ModuleReadiness(
        id="cost", name="Return Cost & Financial Impact Analytics", phase=10, status="planned"
    ),
    ModuleReadiness(id="simulator", name="What-If Scenario Simulator", phase=10, status="planned"),
    ModuleReadiness(id="actions", name="Business Action Tracker", phase=11, status="planned"),
    ModuleReadiness(id="copilot", name="AI Business Analyst Copilot", phase=12, status="planned"),
]


@router.get("/meta", response_model=AppMetaResponse, summary="Non-sensitive app metadata")
def get_app_meta() -> AppMetaResponse:
    """Expose public configuration and actual phased module readiness."""
    settings = get_settings()
    return AppMetaResponse(
        app_name=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        market_currency=settings.market_currency,
        market_locale=settings.market_locale,
        demo_mode_enabled=settings.demo_mode_enabled,
        current_phase=5,
        modules=MODULES,
    )
