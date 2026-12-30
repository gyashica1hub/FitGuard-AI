"""Phase 6 tests: zero leakage, chronological splits, SHAP explanations, and risk APIs."""

from fastapi.testclient import TestClient

from app.ml.features import ALL_MODEL_FEATURES, BANNED_LEAKAGE_COLUMNS


def test_zero_target_leakage_in_feature_allowlist() -> None:
    overlap = set(ALL_MODEL_FEATURES) & BANNED_LEAKAGE_COLUMNS
    assert overlap == set(), f"Leakage columns found in model features: {overlap}"


def test_model_performance_report_has_4_real_models(client: TestClient) -> None:
    res = client.get("/api/v1/risk/models")
    assert res.status_code == 200
    payload = res.json()
    assert payload["split"]["strategy"] == "chronological_by_order_date"
    assert len(payload["models"]) == 4
    names = {m["model_key"] for m in payload["models"]}
    assert names == {"logistic_regression", "decision_tree", "random_forest", "xgboost"}
    for m in payload["models"]:
        assert 0.5 < m["roc_auc"] < 0.95  # realistic, non-leaked signal
        assert 0.25 < m["pr_auc"] < 0.95
        assert len(m["threshold_sweep"]) >= 10
        assert len(m["calibration_curve"]) >= 5


def test_predict_returns_calibrated_probability_and_shap(client: TestClient) -> None:
    high_risk_payload = {
        "unit_price": 2499,
        "discount_pct": 45,
        "payment_method": "COD",
        "fit_type": "slim",
        "brand_code": "BR-URS",
        "category_code": "CAT-KRT",
        "selected_size": "M",
        "customer_segment": "value_hunter",
        "customer_prior_return_rate": 0.55,
        "product_prior_return_rate": 0.48,
        "description_clarity_score": 0.45,
    }
    low_risk_payload = {
        "unit_price": 999,
        "discount_pct": 5,
        "payment_method": "CARD",
        "fit_type": "oversized",
        "brand_code": "BR-VSL",
        "category_code": "CAT-TSH",
        "selected_size": "L",
        "customer_segment": "loyal",
        "customer_prior_return_rate": 0.08,
        "product_prior_return_rate": 0.14,
        "description_clarity_score": 0.92,
    }

    r_high = client.post("/api/v1/risk/predict", json=high_risk_payload)
    r_low = client.post("/api/v1/risk/predict", json=low_risk_payload)
    assert r_high.status_code == 200
    assert r_low.status_code == 200

    p_high = r_high.json()
    p_low = r_low.json()

    assert p_high["return_probability"] > p_low["return_probability"]
    assert len(p_high["top_drivers"]) >= 5
    assert len(p_high["recommended_interventions"]) >= 1
    assert "never to deny" in p_high["note"].lower()
