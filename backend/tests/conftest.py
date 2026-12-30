"""Shared pytest fixtures for FitGuard AI backend tests."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def client() -> TestClient:
    """Provide an isolated FastAPI TestClient."""
    app = create_app()
    return TestClient(app)
