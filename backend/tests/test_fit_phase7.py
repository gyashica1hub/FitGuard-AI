"""Phase 7 tests: fit rule baseline, cold-start, empirical skew, and honest validation."""

from fastapi.testclient import TestClient


def test_fit_catalog_returns_products_with_signals(client: TestClient) -> None:
    res = client.get("/api/v1/fit/catalog")
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 40
    assert any(item["style_code"].startswith("URS-KRT") for item in items)


def test_fit_recommend_with_measurements_and_cold_start(client: TestClient) -> None:
    catalog = client.get("/api/v1/fit/catalog").json()
    baseline_prod = next(p for p in catalog if p["style_code"] == "VSL-KRT-REG1")

    # Measured profile
    r_meas = client.post(
        "/api/v1/fit/recommend",
        json={
            "product_id": baseline_prod["product_id"],
            "chest_cm": 96,
            "waist_cm": 80,
            "hip_cm": 102,
            "preferred_fit": "regular",
        },
    )
    assert r_meas.status_code == 200
    d_meas = r_meas.json()
    assert d_meas["recommended_size"] in {"M", "L"}
    assert d_meas["confidence_level"] == "high"
    assert len(d_meas["size_scores"]) == 6
    assert len(d_meas["fit_zones"]) == 3

    # Pure cold-start profile (no measurements, no usual size)
    r_cold = client.post(
        "/api/v1/fit/recommend",
        json={"product_id": baseline_prod["product_id"]},
    )
    assert r_cold.status_code == 200
    d_cold = r_cold.json()
    assert d_cold["confidence_level"] == "low"
    assert d_cold["used_measurements"] is False
    assert "cold-start" in " ".join(d_cold["reasons"]).lower()


def test_fit_validation_reports_honest_comparison(client: TestClient) -> None:
    res = client.get("/api/v1/fit/validation")
    assert res.status_code == 200
    payload = res.json()
    assert payload["evaluated_fit_returns"] > 100
    assert 0.0 <= payload["rule_baseline_alignment_pct"] <= 100.0
    assert 0.0 <= payload["feedback_adjusted_alignment_pct"] <= 100.0
