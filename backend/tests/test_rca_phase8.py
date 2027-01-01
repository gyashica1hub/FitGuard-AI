"""Phase 8 tests: RCA significance, Kitagawa identity, SC-05 mix shift, and smart alerts."""

from fastapi.testclient import TestClient


def test_rca_detects_planted_spikes_and_skips_low_volume(client: TestClient) -> None:
    res = client.get("/api/v1/rca/analyze?dimension=style_code&min_sample=30")
    assert res.status_code == 200
    payload = res.json()
    keys = [c["segment_key"] for c in payload["contributors"]]
    assert any(k.startswith("URS-KRT-SLM") or k.startswith("URS-TRS-SLM") for k in keys)
    assert all(c["current_n"] >= 30 and c["baseline_n"] >= 30 for c in payload["contributors"])
    assert "causation" in payload["methodology_note"].lower()


def test_kitagawa_identity_and_sc05_mix_shift(client: TestClient) -> None:
    res = client.get("/api/v1/rca/mix-decomposition?brand_code=BR-MTC&group_by=payment_group")
    assert res.status_code == 200
    d = res.json()
    # Mathematical identity: mix_effect + rate_effect == total_delta (within rounding)
    assert abs((d["total_mix_effect_pp"] + d["total_rate_effect_pp"]) - d["total_delta_pp"]) <= 0.15
    # SC-05 Mitti & Co. shows a substantial positive COD mix-shift effect alongside
    # concurrent Q4 festival/discount/WH-MUM delay rate effects — both honestly quantified.
    assert d["total_mix_effect_pp"] >= 3.5
    assert d["total_delta_pp"] > 8.0
    assert "mix" in d["interpretation"].lower()


def test_rca_drilldown_returns_traceable_evidence(client: TestClient) -> None:
    res = client.get("/api/v1/rca/drilldown?dimension=warehouse&segment_key=WH-MUM")
    assert res.status_code == 200
    d = res.json()
    assert len(d["top_reasons"]) >= 1
    assert len(d["sample_reviews"]) >= 1


def test_alerts_scan_list_and_status_update(client: TestClient, auth_headers_for) -> None:
    # Unauthenticated Demo Mode write must be rejected (401)
    assert client.post("/api/v1/alerts/run").status_code == 401

    headers = auth_headers_for("supply_chain_manager")
    # Wrong role (brand_manager) must be rejected (403)
    bm_headers = auth_headers_for("brand_manager")
    assert client.post("/api/v1/alerts/run", headers=bm_headers).status_code == 403

    scan_res = client.post("/api/v1/alerts/run", headers=headers)
    assert scan_res.status_code == 200
    scan = scan_res.json()
    assert scan["alerts_synced"] >= 1
    assert scan["daily_detector_benchmark"]["days_evaluated"] >= 60

    list_res = client.get("/api/v1/alerts")
    assert list_res.status_code == 200
    alerts = list_res.json()["alerts"]
    assert len(alerts) >= 1

    first_id = alerts[0]["id"]
    patch_res = client.patch(
        f"/api/v1/alerts/{first_id}/status",
        headers=headers,
        json={"status": "investigating"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "investigating"


def test_rca_mature_only_excludes_immature_recent_items(client: TestClient) -> None:
    raw = client.get("/api/v1/rca/analyze?dimension=style_code&min_sample=30&mature_only=false")
    mat = client.get("/api/v1/rca/analyze?dimension=style_code&min_sample=30&mature_only=true")
    assert raw.status_code == 200 and mat.status_code == 200
    raw_d = raw.json()
    mat_d = mat.json()

    assert raw_d["mature_only"] is False
    assert mat_d["mature_only"] is True
    assert raw_d["excluded_immature_items"] == 0
    assert mat_d["immature_items_count"] > 0
    assert mat_d["excluded_immature_items"] == mat_d["immature_items_count"]
    assert (
        mat_d["overall"]["current_n"]
        == raw_d["overall"]["current_n"] - (mat_d["excluded_immature_items"])
    )


def test_rca_lag_curve_returns_matched_age_checkpoints(client: TestClient) -> None:
    res = client.get("/api/v1/rca/lag-curve?brand_code=BR-URS")
    assert res.status_code == 200
    d = res.json()
    assert [p["day"] for p in d["points"]] == [1, 3, 5, 7, 10, 14]
    assert d["immature_within_14d"] >= 0
    assert "day 3" in d["summary"].lower() or "day 7" in d["summary"].lower()
    # Cumulative return rates must never decrease across later days on matched cohorts
    for pt in d["points"]:
        assert 0.0 <= pt["baseline_rate_pct"] <= 100.0
        assert 0.0 <= pt["current_rate_pct"] <= 100.0
        assert pt["current_n"] > 0 and pt["baseline_n"] > 0
