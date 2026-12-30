"""Shared response schemas for system health and application metadata."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class DatabaseHealth(BaseModel):
    """Live database connectivity summary."""

    status: Literal["connected", "unavailable"]
    detail: str | None = None


class HealthResponse(BaseModel):
    """Standard health-check payload returned by `/api/v1/health`."""

    status: Literal["ok", "degraded"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    database: DatabaseHealth


class ModuleReadiness(BaseModel):
    """Honest status indicator for each FitGuard AI module."""

    id: str
    name: str
    phase: int
    status: Literal["ready", "in_progress", "planned"]


class AppMetaResponse(BaseModel):
    """Non-sensitive application metadata for the frontend client."""

    app_name: str
    tagline: str = "Predict Returns. Understand Customers. Prevent Losses."
    version: str
    environment: str
    market_currency: str
    market_locale: str
    demo_mode_enabled: bool
    current_phase: int = Field(default=2, ge=1, le=16)
    modules: list[ModuleReadiness]
