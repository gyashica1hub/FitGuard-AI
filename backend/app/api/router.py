"""Top-level API v1 router."""

from fastapi import APIRouter

from app.api.v1 import dashboard, fit, health, meta, risk

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(meta.router)
api_v1_router.include_router(dashboard.router)
api_v1_router.include_router(risk.router)
api_v1_router.include_router(fit.router)
