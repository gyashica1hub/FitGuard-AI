"""Top-level API v1 router."""

from fastapi import APIRouter

from app.api.v1 import (
    actions,
    auth,
    copilot,
    costs,
    dashboard,
    fit,
    health,
    imports,
    meta,
    rca,
    reviews,
    risk,
)

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(meta.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(dashboard.router)
api_v1_router.include_router(risk.router)
api_v1_router.include_router(fit.router)
api_v1_router.include_router(rca.rca_router)
api_v1_router.include_router(rca.alerts_router)
api_v1_router.include_router(reviews.router)
api_v1_router.include_router(costs.router)
api_v1_router.include_router(actions.router)
api_v1_router.include_router(copilot.router)
api_v1_router.include_router(imports.router)
