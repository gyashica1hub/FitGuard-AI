"""Security helpers: PBKDF2 password hashing, HS256 JWT tokens, RBAC, and audit logging."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from datetime import UTC, datetime
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import AuditLog, User

# Development fallback generated ephemerally if env var is unset (never hardcoded secret).
_DEV_EPHEMERAL_SECRET = secrets.token_urlsafe(48)
_PBKDF2_ITERATIONS = 210_000

ROLE_PERMISSIONS: dict[str, list[str]] = {
    "admin": ["read_all", "write_actions", "edit_costs", "manage_alerts", "view_audit_logs"],
    "business_analyst": ["read_all", "write_actions", "run_sql_sandbox", "use_copilot"],
    "cx_manager": ["read_dashboard", "read_reviews", "read_fit", "write_actions"],
    "product_manager": ["read_dashboard", "read_fit", "read_risk", "write_actions"],
    "supply_chain_manager": ["read_dashboard", "read_rca", "manage_alerts", "write_actions"],
    "brand_manager": ["read_dashboard", "read_reviews", "read_rca", "write_actions"],
}

bearer_scheme = HTTPBearer(auto_error=False)


def _get_jwt_secret() -> str:
    return os.getenv("JWT_SECRET_KEY") or _DEV_EPHEMERAL_SECRET


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def hash_password(password: str) -> str:
    """Hash password with per-user 16-byte CSPRNG salt using PBKDF2-HMAC-SHA256."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, _PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${_PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    """Verify password in constant time."""
    if not stored_hash or "$" not in stored_hash:
        return False
    try:
        algo, iter_str, salt_hex, digest_hex = stored_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def create_access_token(user_id: int, email: str, role: str, expires_minutes: int = 60) -> str:
    """Create a minimal RFC-7519 HS256 JWT token."""
    now = int(time.time())
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": str(user_id),
                "email": email,
                "role": role,
                "iat": now,
                "exp": now + expires_minutes * 60,
            }
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict[str, Any]:
    """Validate signature and expiration of an HS256 JWT token."""
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Malformed token.")
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = _b64url_encode(
        hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    )
    if not hmac.compare_digest(sig_b64, expected_sig):
        raise ValueError("Invalid token signature.")
    payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    if int(payload.get("exp", 0)) < int(time.time()):
        raise ValueError("Token expired.")
    return payload


def _password_fingerprint(password_hash: str) -> str:
    """Short HMAC hash fingerprint so reset tokens auto-invalidate after password change."""
    return hmac.new(
        _get_jwt_secret().encode("utf-8"),
        password_hash.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:16]


def create_password_reset_token(
    user_id: int,
    email: str,
    password_hash: str,
    expires_minutes: int = 15,
) -> str:
    """Create a short-lived, single-use HS256 password reset token (no extra DB column needed)."""
    now = int(time.time())
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": str(user_id),
                "email": email,
                "typ": "pwd_reset",
                "fp": _password_fingerprint(password_hash),
                "iat": now,
                "exp": now + expires_minutes * 60,
            }
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def verify_password_reset_token(token: str, current_password_hash: str) -> dict[str, Any]:
    """Validate signature, expiry, purpose claim, and single-use password hash fingerprint."""
    payload = decode_access_token(token)
    if payload.get("typ") != "pwd_reset":
        raise ValueError("Invalid reset token purpose.")
    expected_fp = _password_fingerprint(current_password_hash)
    if not hmac.compare_digest(str(payload.get("fp", "")), expected_fp):
        raise ValueError("Reset token has already been used or invalidated.")
    return payload


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Extract and verify authenticated user from Bearer token."""
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required."
        )
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token."
        ) from exc

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Account inactive or not found."
        )
    return user


def require_roles(*allowed_roles: str):
    """Build a FastAPI dependency enforcing role-based access control."""

    def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user.role}' is not authorized for this resource.",
            )
        return user

    return _checker


def log_audit_event(
    db: Session,
    *,
    action: str,
    entity_type: str,
    user_id: int | None = None,
    entity_id: str | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    """Persist an immutable audit log record."""
    db.add(
        AuditLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details_json=details,
            created_at=datetime.now(UTC),
        )
    )
    db.commit()
