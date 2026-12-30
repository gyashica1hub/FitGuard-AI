"""Health-check endpoint for local verification and deployment probes."""

from datetime import UTC, datetime

from fastapi import APIRouter

from app.core.config import get_settings
from app.db.session import check_database_connection
from app.schemas.common import DatabaseHealth, HealthResponse

router = APIRouter(tags=["System"])


@router.get("/health", response_model=HealthResponse, summary="Service and database health check")
def health_check() -> HealthResponse:
    """Return live service health and current database reachability."""
    settings = get_settings()
    db_status, db_detail = check_database_connection()
    overall_status = "ok" if db_status == "connected" else "degraded"

    return HealthResponse(
        status=overall_status,
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=datetime.now(UTC),
        database=DatabaseHealth(status=db_status, detail=db_detail),
    )
