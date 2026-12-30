"""Phase 11 tests: Action Tracker seeding, creation, updates, and pre/post delta."""

from fastapi.testclient import TestClient


def test_actions_list_create_and_update(client: TestClient) -> None:
    list_res = client.get("/api/v1/actions")
    assert list_res.status_code == 200
    data = list_res.json()
    assert data["total"] >= 4

    create_res = client.post(
        "/api/v1/actions",
        json={
            "title": "Test Packaging Fix",
            "problem_summary": "Elevated damaged polybag returns in East region.",
            "priority": "medium",
            "suspected_root_cause": "Single-layer mailer tear rate.",
            "recommended_action": "Upgrade to double-seal tamper bags.",
            "assigned_team": "Supply Chain",
            "baseline_return_rate": 32.0,
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["status"] == "open"

    patch_res = client.patch(
        f"/api/v1/actions/{created['id']}",
        json={"status": "resolved", "post_return_rate": 24.5, "notes": "Pilot verified."},
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["status"] == "resolved"
    assert updated["delta_pp"] == -7.5
    assert updated["resolved_at"] is not None
