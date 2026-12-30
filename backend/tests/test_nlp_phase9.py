"""Phase 9 tests: NLP overview, emerging spikes, evaluation report, and live classifier."""

from fastapi.testclient import TestClient


def test_reviews_overview_and_spikes(client: TestClient) -> None:
    res = client.get("/api/v1/reviews/overview")
    assert res.status_code == 200
    d = res.json()
    assert d["total_reviews"] > 20_000
    assert len(d["aspects"]) >= 8
    assert len(d["brand_sentiment"]) == 6
    assert len(d["emerging_spikes"]) >= 1


def test_review_evidence_filtering(client: TestClient) -> None:
    res = client.get("/api/v1/reviews/evidence?aspect=size_fit_small&limit=5")
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 5
    assert all(i["aspect"] == "size_fit_small" for i in items)


def test_nlp_eval_and_live_classifier(client: TestClient) -> None:
    ev = client.get("/api/v1/reviews/nlp-evaluation")
    assert ev.status_code == 200
    ev_data = ev.json()
    assert len(ev_data["sentiment_models"]) == 2
    assert len(ev_data["aspect_models"]) == 2
    assert "synthetic" in ev_data["limitations"][0].lower()

    cls_res = client.post(
        "/api/v1/reviews/classify",
        json={"text": "Too tight around chest and shoulders, ordered usual size but runs small"},
    )
    assert cls_res.status_code == 200
    pred = cls_res.json()
    assert pred["aspect"] == "size_fit_small"
    assert pred["sentiment"] == "negative"
