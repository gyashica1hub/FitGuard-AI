"""Smoke and contract tests for system endpoints."""

from fastapi.testclient import TestClient

from app.api.v1 import health as health_module
from app.core.config import Settings


def test_root_returns_service_metadata(client: TestClient) -> None:
    response = client.get("/")
    assert response.status_code == 200
    payload = response.json()
    assert payload["service"] == "FitGuard AI"
    assert payload["health"] == "/api/v1/health"
    assert "Predict Returns" in payload["tagline"]


def test_health_reports_ok_when_db_connected(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(health_module, "check_database_connection", lambda: ("connected", None))
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"]["status"] == "connected"
    assert payload["database"]["detail"] is None


def test_health_reports_degraded_when_db_unavailable(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(
        health_module,
        "check_database_connection",
        lambda: ("unavailable", "OperationalError: database not reachable"),
    )
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "degraded"
    assert payload["database"]["status"] == "unavailable"


def test_meta_returns_expected_modules(client: TestClient) -> None:
    response = client.get("/api/v1/meta")
    assert response.status_code == 200
    payload = response.json()
    assert payload["app_name"] == "FitGuard AI"
    assert payload["market_currency"] == "INR"
    assert payload["demo_mode_enabled"] is True
    assert len(payload["modules"]) == 10
    assert {m["id"] for m in payload["modules"]} >= {"executive", "risk", "fit", "rca", "copilot"}


def test_cors_origin_parsing() -> None:
    cfg = Settings(cors_origins="http://localhost:3000, https://fitguard-ai.vercel.app , ")
    assert cfg.cors_origin_list == [
        "http://localhost:3000",
        "https://fitguard-ai.vercel.app",
    ]
