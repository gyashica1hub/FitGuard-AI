"""FastAPI endpoints for Phase 13 Authentication, 6-Role RBAC, and Audit Logs."""

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    ROLE_PERMISSIONS,
    create_access_token,
    get_current_user,
    hash_password,
    log_audit_event,
    require_roles,
    verify_password,
)
from app.db.session import get_db
from app.models import AuditLog, User

router = APIRouter(prefix="/auth", tags=["Authentication & RBAC"])

SelfSignupRole = Literal[
    "business_analyst",
    "cx_manager",
    "product_manager",
    "supply_chain_manager",
    "brand_manager",
]


class SignupRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)
    role: SelfSignupRole = "business_analyst"


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


def _serialize_user(user: User) -> dict[str, Any]:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "permissions": ROLE_PERMISSIONS.get(user.role, []),
    }


@router.get("/roles", summary="List supported RBAC roles and permission matrix")
def list_roles() -> dict[str, list[str]]:
    return ROLE_PERMISSIONS


@router.post("/signup", status_code=status.HTTP_201_CREATED, summary="Create user account")
def signup(payload: SignupRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    normalized = payload.email.strip().lower()
    if "@" not in normalized:
        raise HTTPException(status_code=400, detail="Valid email address required.")
    existing = db.execute(select(User).where(User.email == normalized)).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        email=normalized,
        full_name=payload.full_name.strip(),
        role=payload.role,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    log_audit_event(
        db,
        action="user_signup",
        entity_type="user",
        user_id=user.id,
        entity_id=str(user.id),
        details={"role": user.role},
    )
    token = create_access_token(user.id, user.email, user.role)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/login", summary="Authenticate user and issue HS256 JWT token")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    normalized = payload.email.strip().lower()
    user = db.execute(select(User).where(User.email == normalized)).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password."
        )
    log_audit_event(
        db,
        action="user_login",
        entity_type="user",
        user_id=user.id,
        entity_id=str(user.id),
    )
    token = create_access_token(user.id, user.email, user.role)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.get("/me", summary="Return authenticated user profile and permissions")
def me(user: User = Depends(get_current_user)) -> dict[str, Any]:
    return _serialize_user(user)


@router.get("/audit-logs", summary="Admin-only security audit log feed")
def get_audit_logs(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    rows = db.execute(select(AuditLog).order_by(AuditLog.id.desc()).limit(50)).scalars().all()
    return [
        {
            "id": r.id,
            "user_id": r.user_id,
            "action": r.action,
            "entity_type": r.entity_type,
            "entity_id": r.entity_id,
            "details": r.details_json,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
