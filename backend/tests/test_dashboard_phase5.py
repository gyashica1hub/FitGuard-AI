"""Phase 5 tests: Dashboard API contracts, SQL reconciliation, filters, and edge cases."""

from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db.session import engine


def test_dashboard_filters_endpoint(client: TestClient) -> None:
    res = client.get("/api/v1/dashboard/filters")
    assert res.status_code == 200
    payload = res.json()
    assert len(payload["brands"]) >= 6
    assert len(payload["categories"]) == 8
    assert len(payload["warehouses"]) == 4
    assert payload["sizes"] == ["XS", "S", "M", "L", "XL", "XXL"]
    assert len(payload["return_reasons"]) == 10


def test_dashboard_overview_reconciles_with_raw_sql(client: TestClient) -> None:
    res = client.get("/api/v1/dashboard/overview?start_date=2025-07-01&end_date=2026-12-31")
    assert res.status_code == 200
    data = res.json()
    curr = data["current"]

    with engine.connect() as conn:
        raw_orders = conn.execute(text("SELECT COUNT(*) FROM orders")).scalar_one()
        raw_delivered = conn.execute(
            text("SELECT COUNT(*) FROM orders WHERE order_status = 'delivered'")
        ).scalar_one()
        raw_returns = conn.execute(text("SELECT COUNT(*) FROM returns")).scalar_one()
        raw_refunds = conn.execute(text("SELECT SUM(refund_amount) FROM returns")).scalar_one()
        raw_items = conn.execute(
            text(
                "SELECT COUNT(*) FROM order_items oi "
                "JOIN orders o ON o.id = oi.order_id WHERE o.order_status = 'delivered'"
            )
        ).scalar_one()

    assert curr["total_orders"] == int(raw_orders)
    assert curr["delivered_orders"] == int(raw_delivered)
    assert curr["delivered_items"] == int(raw_items)
    assert curr["returned_items"] == int(raw_returns)
    assert round(curr["total_refunds_inr"], 2) == round(float(raw_refunds), 2)
    assert curr["return_rate_pct"] == round((int(raw_returns) / int(raw_items)) * 100.0, 2)
    assert curr["net_retained_revenue_inr"] == round(
        curr["delivered_revenue_inr"] - curr["total_refunds_inr"], 2
    )
    # Full historical span has no preceding orders, so previous must honestly be null
    assert data["previous"] is None


def test_dashboard_default_window_has_period_deltas(client: TestClient) -> None:
    res = client.get("/api/v1/dashboard/overview")
    assert res.status_code == 200
    payload = res.json()
    assert payload["previous"] is not None
    assert payload["deltas"]["return_rate_pp"] is not None
    assert payload["deltas"]["total_orders_pct"] is not None


def test_dashboard_filters_narrow_results_and_handle_empty(client: TestClient) -> None:
    all_res = client.get("/api/v1/dashboard/overview").json()
    urs_res = client.get("/api/v1/dashboard/overview?brand_code=BR-URS&payment_method=COD").json()
    assert 0 < urs_res["current"]["total_orders"] < all_res["current"]["total_orders"]

    # Non-existent PIN code returns safe zeros, never 500
    empty_res = client.get("/api/v1/dashboard/overview?pin_code=999999")
    assert empty_res.status_code == 200
    assert empty_res.json()["current"]["total_orders"] == 0
    assert empty_res.json()["current"]["return_rate_pct"] == 0.0
    assert empty_res.json()["current"]["avg_review_rating"] is None


def test_dashboard_trends_and_breakdowns(client: TestClient) -> None:
    trends_res = client.get("/api/v1/dashboard/trends?granularity=month")
    assert trends_res.status_code == 200
    points = trends_res.json()["points"]
    assert len(points) >= 3

    bd_res = client.get("/api/v1/dashboard/breakdowns")
    assert bd_res.status_code == 200
    bd = bd_res.json()
    assert len(bd["by_brand"]) >= 6
    assert len(bd["by_warehouse"]) == 4
    assert len(bd["by_return_reason"]) >= 5
    assert len(bd["top_risky_skus"]) > 0
