"""Shared pytest fixtures for FitGuard AI backend tests."""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.security import create_access_token, hash_password
from app.db.session import SessionLocal
from app.main import create_app
from app.models import User


@pytest.fixture
def client() -> TestClient:
    """Provide an isolated FastAPI TestClient."""
    app = create_app()
    return TestClient(app)


@pytest.fixture
def auth_headers_for():
    """Yield a factory creating temporary role-scoped JWT headers, cleaned up after test."""
    created_ids: list[int] = []

    def _factory(role: str = "business_analyst") -> dict[str, str]:
        uid = uuid.uuid4().hex[:8]
        with SessionLocal() as db:
            user = User(
                email=f"pytest_{role}_{uid}@fitguard.local",
                full_name=f"Pytest {role}",
                role=role,
                password_hash=hash_password("TestPass123!"),
                is_active=True,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            created_ids.append(user.id)
            token = create_access_token(user.id, user.email, user.role)
            return {"Authorization": f"Bearer {token}"}

    yield _factory

    if created_ids:
        with SessionLocal() as db:
            for user_id in created_ids:
                db.execute(text("DELETE FROM audit_logs WHERE user_id = :uid"), {"uid": user_id})
                db.execute(text("DELETE FROM users WHERE id = :uid"), {"uid": user_id})
            db.commit()
