"""Phase 13 tests: PBKDF2 hashing, JWT tamper protection, RBAC 401/403, and headers."""

import uuid

from fastapi.testclient import TestClient

from app.core.security import decode_access_token, hash_password, verify_password


def test_password_hash_and_constant_time_verify() -> None:
    h1 = hash_password("StrongPass123!")
    h2 = hash_password("StrongPass123!")
    assert h1 != h2  # unique per-user salt
    assert verify_password("StrongPass123!", h1) is True
    assert verify_password("WrongPass!", h1) is False


def test_signup_login_me_and_rbac_enforcement(client: TestClient) -> None:
    email = f"phase13_{uuid.uuid4().hex[:8]}@fitguard.test"
    signup = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "full_name": "Test Analyst",
            "password": "SecurePassword99!",
            "role": "business_analyst",
        },
    )
    assert signup.status_code == 201
    token = signup.json()["access_token"]
    assert decode_access_token(token)["role"] == "business_analyst"

    # Security headers attached
    assert signup.headers.get("X-Content-Type-Options") == "nosniff"
    assert signup.headers.get("X-Frame-Options") == "DENY"

    # Unauthenticated request rejected (401)
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/auth/audit-logs").status_code == 401

    # Valid token returns profile
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == email

    # Non-admin role blocked from admin-only audit logs (403)
    forbidden = client.get("/api/v1/auth/audit-logs", headers={"Authorization": f"Bearer {token}"})
    assert forbidden.status_code == 403

    # Tampered token rejected (401)
    bad = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}tamper"})
    assert bad.status_code == 401

    # Login works with real password
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "SecurePassword99!"},
    )
    assert login.status_code == 200


def test_forgot_and_reset_password_one_time_token(client: TestClient) -> None:
    email = f"reset_{uuid.uuid4().hex[:8]}@fitguard.test"
    # Anti-enumeration: unknown email returns generic 200 without demo_reset_token
    unknown = client.post("/api/v1/auth/forgot-password", json={"email": email})
    assert unknown.status_code == 200
    assert "demo_reset_token" not in unknown.json()

    signup = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "full_name": "Reset Tester",
            "password": "OldPassword123!",
            "role": "business_analyst",
        },
    )
    assert signup.status_code == 201

    req = client.post("/api/v1/auth/forgot-password", json={"email": email})
    assert req.status_code == 200
    assert req.json()["message"] == unknown.json()["message"]
    reset_token = req.json()["demo_reset_token"]

    # Normal login token cannot be abused as a reset token
    bad_purpose = client.post(
        "/api/v1/auth/reset-password",
        json={"token": signup.json()["access_token"], "new_password": "NewPassword456!"},
    )
    assert bad_purpose.status_code == 400

    # Valid reset updates password
    reset_ok = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token, "new_password": "NewPassword456!"},
    )
    assert reset_ok.status_code == 200

    # Replaying the exact same token fails immediately (fingerprint rotated)
    replay = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token, "new_password": "AnotherPassword789!"},
    )
    assert replay.status_code == 400

    # Old password fails, new password succeeds
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": email, "password": "OldPassword123!"}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": email, "password": "NewPassword456!"}
        ).status_code
        == 200
    )
