"""Phase 10 tests: zero double-counting cost accounting and 3-scenario ROI invariants."""

from fastapi.testclient import TestClient


def test_cost_analytics_no_double_counting(client: TestClient) -> None:
    res = client.get("/api/v1/costs/analytics")
    assert res.status_code == 200
    d = res.json()
    recomputed = round(
        d["unrecovered_cogs_inr"]
        + d["forward_shipping_sunk_inr"]
        + d["packaging_sunk_inr"]
        + d["reverse_shipping_inr"]
        + d["processing_inr"]
        + d["restocking_inr"],
        2,
    )
    assert abs(d["net_economic_loss_inr"] - recomputed) <= 1.0
    split = d["cost_basis_split"]
    assert (
        split["actual_recorded_returns"] + split["estimated_assumption_returns"]
        == d["returned_items"]
    )
    assert "double-counting" in d["accounting_note"].lower()


def test_scenario_simulator_monotonic_bands(client: TestClient) -> None:
    res = client.post(
        "/api/v1/costs/simulate",
        json={
            "size_recommendation": 70,
            "size_chart_fix": 60,
            "listing_clarity": 50,
            "delivery_sla": 65,
            "quality_inspection": 40,
            "packaging_upgrade": 30,
        },
    )
    assert res.status_code == 200
    d = res.json()
    by_name = {s["scenario"]: s for s in d["scenarios"]}
    assert (
        by_name["conservative"]["avoided_returns"]
        <= by_name["expected"]["avoided_returns"]
        <= by_name["optimistic"]["avoided_returns"]
    )
    assert (
        by_name["conservative"]["net_benefit_inr"]
        <= by_name["expected"]["net_benefit_inr"]
        <= by_name["optimistic"]["net_benefit_inr"]
    )
    assert "not guaranteed" in d["disclaimer"].lower()
