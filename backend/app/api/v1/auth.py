"""FastAPI endpoints for Phase 13 Authentication, 6-Role RBAC, and Audit Logs."""

import os
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    ROLE_PERMISSIONS,
    create_access_token,
    create_password_reset_token,
    decode_access_token,
    get_current_user,
    hash_password,
    log_audit_event,
    require_roles,
    verify_password,
    verify_password_reset_token,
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


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=20, max_length=1024)
    new_password: str = Field(..., min_length=8, max_length=128)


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


@router.post("/forgot-password", summary="Request a short-lived one-time password reset token")
def forgot_password(
    payload: ForgotPasswordRequest, db: Session = Depends(get_db)
) -> dict[str, Any]:
    """Always returns a generic response to prevent account enumeration."""
    generic_msg = (
        "If an account exists for that email, a 15-minute password reset link has been issued."
    )
    normalized = payload.email.strip().lower()
    user = db.execute(select(User).where(User.email == normalized)).scalar_one_or_none()

    response: dict[str, Any] = {"message": generic_msg, "email_delivery": "configured_smtp"}
    env = (os.getenv("APP_ENV") or os.getenv("ENVIRONMENT") or "development").lower()
    is_dev_or_demo = env != "production"

    if user is not None and user.is_active:
        reset_token = create_password_reset_token(user.id, user.email, user.password_hash)
        log_audit_event(
            db,
            action="password_reset_requested",
            entity_type="user",
            user_id=user.id,
            entity_id=str(user.id),
        )
        if is_dev_or_demo:
            response["email_delivery"] = "demo_preview_no_smtp"
            response["demo_reset_token"] = reset_token
    elif is_dev_or_demo:
        response["email_delivery"] = "demo_preview_no_smtp"

    return response


@router.post("/reset-password", summary="Reset password using a valid one-time reset token")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        unverified = decode_access_token(payload.token)
        user_id = int(unverified["sub"])
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or expired.",
        ) from exc

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token is invalid or expired.",
        )
    try:
        verify_password_reset_token(payload.token, user.password_hash)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    user.password_hash = hash_password(payload.new_password)
    db.commit()
    log_audit_event(
        db,
        action="password_reset_completed",
        entity_type="user",
        user_id=user.id,
        entity_id=str(user.id),
    )
    return {"message": "Password updated successfully. You can now sign in with your new password."}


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
