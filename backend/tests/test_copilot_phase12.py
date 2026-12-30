"""Phase 12 tests: SQL injection/DDL blocking and grounded Copilot tool responses."""

import pytest
from fastapi.testclient import TestClient

from app.agents.sql_guard import SqlGuardError, validate_readonly_sql


@pytest.mark.parametrize(
    "bad_sql",
    [
        "DROP TABLE orders",
        "DELETE FROM returns",
        "SELECT * FROM users",
        "SELECT * FROM vw_copilot_orders; DROP TABLE orders",
        "SELECT * FROM vw_copilot_orders -- comment",
        "SELECT * FROM customer_measurements",
        "UPDATE products SET mrp = 0",
    ],
)
def test_sql_guard_blocks_unsafe_queries(bad_sql: str) -> None:
    with pytest.raises(SqlGuardError):
        validate_readonly_sql(bad_sql)


def test_sql_guard_allows_safe_view_query(client: TestClient) -> None:
    res = client.post(
        "/api/v1/copilot/sql-preview",
        json={
            "sql": (
                "SELECT brand_name, COUNT(*) AS cnt FROM vw_copilot_orders "
                "GROUP BY brand_name ORDER BY cnt DESC"
            )
        },
    )
    assert res.status_code == 200
    d = res.json()
    assert d["row_count"] == 6
    assert "LIMIT" in d["validated_sql"]

    blocked = client.post("/api/v1/copilot/sql-preview", json={"sql": "SELECT * FROM users"})
    assert blocked.status_code == 400


def test_copilot_returns_structured_grounded_answer(client: TestClient) -> None:
    res = client.post(
        "/api/v1/copilot/ask",
        json={"question": "Why did the return rate increase recently?"},
    )
    assert res.status_code == 200
    d = res.json()
    assert d["direct_answer"]
    assert len(d["supporting_data"]) >= 3
    assert d["period"]
    assert d["evidence_source"]
    assert d["recommended_action"]
    assert len(d["limitations"]) >= 1
