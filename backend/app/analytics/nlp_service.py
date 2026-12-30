"""Phase 9: Lightweight CPU-safe NLP Review Intelligence & Aspect Sentiment Engine."""

from __future__ import annotations

import json
import math
from datetime import UTC, datetime
from functools import lru_cache
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.naive_bayes import ComplementNB
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.core.config import REPO_ROOT

ASPECT_LABELS: dict[str, str] = {
    "size_fit_small": "Size & Fit (Too Small)",
    "size_fit_large": "Size & Fit (Too Large)",
    "fabric_quality": "Fabric Quality & Stitching",
    "product_appearance": "Color / Appearance Mismatch",
    "incorrect_item": "Incorrect Item Delivered",
    "damaged_item": "Damaged / Stained Item",
    "delivery_experience": "Delivery Delay Experience",
    "refund_experience": "Refund / COD Refusal Experience",
    "value_for_money": "Value for Money",
    "positive_fit": "Positive Fit & Quality",
}

NLP_REPORT_PATH = REPO_ROOT / "reports" / "nlp_evaluation_report.json"


def _two_prop_z(k1: int, n1: int, k2: int, n2: int) -> float:
    if n1 <= 0 or n2 <= 0:
        return 0.0
    p_pool = (k1 + k2) / (n1 + n2)
    denom = math.sqrt(max(1e-12, p_pool * (1.0 - p_pool) * (1.0 / n1 + 1.0 / n2)))
    return round((k2 / n2 - k1 / n1) / denom, 2)


def get_reviews_overview(
    engine: Engine,
    *,
    brand_code: str | None = None,
) -> dict[str, Any]:
    """Compute sentiment mix, 10-aspect breakdown, brand sentiment, spikes, and keywords."""
    b_filter = "AND b.code = :brand_code" if brand_code else ""
    params: dict[str, Any] = {"brand_code": brand_code} if brand_code else {}

    with engine.connect() as conn:
        sent_rows = (
            conn.execute(
                text(
                    f"""
                    SELECT
                        COALESCE(rv.sentiment_label, 'neutral') AS sentiment,
                        COUNT(*) AS count,
                        ROUND(AVG(rv.rating), 2) AS avg_rating
                    FROM reviews rv
                    JOIN products p ON p.id = rv.product_id
                    JOIN brands b ON b.id = p.brand_id
                    WHERE 1=1 {b_filter}
                    GROUP BY sentiment
                    """
                ),
                params,
            )
            .mappings()
            .all()
        )

        aspect_rows = (
            conn.execute(
                text(
                    f"""
                    SELECT
                        COALESCE(rv.complaint_aspect, 'other') AS aspect,
                        COUNT(*) AS count,
                        ROUND(AVG(rv.rating), 2) AS avg_rating,
                        SUM(CASE WHEN rv.sentiment_label = 'negative' THEN 1 ELSE 0 END) AS neg_cnt
                    FROM reviews rv
                    JOIN products p ON p.id = rv.product_id
                    JOIN brands b ON b.id = p.brand_id
                    WHERE 1=1 {b_filter}
                    GROUP BY aspect
                    ORDER BY count DESC
                    """
                ),
                params,
            )
            .mappings()
            .all()
        )

        brand_rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        b.code AS brand_code,
                        b.name AS brand_name,
                        COUNT(*) AS total_reviews,
                        ROUND(AVG(rv.rating), 2) AS avg_rating,
                        SUM(CASE WHEN rv.sentiment_label = 'positive' THEN 1 ELSE 0 END) AS pos,
                        SUM(CASE WHEN rv.sentiment_label = 'neutral' THEN 1 ELSE 0 END) AS neu,
                        SUM(CASE WHEN rv.sentiment_label = 'negative' THEN 1 ELSE 0 END) AS neg
                    FROM reviews rv
                    JOIN products p ON p.id = rv.product_id
                    JOIN brands b ON b.id = p.brand_id
                    GROUP BY b.code, b.name
                    ORDER BY neg * 1.0 / COUNT(*) DESC
                    """
                )
            )
            .mappings()
            .all()
        )

        # Emerging complaint detection: baseline Q3 vs current Q4 2026
        spike_rows = (
            conn.execute(
                text(
                    f"""
                    SELECT
                        CASE
                            WHEN rv.review_date BETWEEN '2026-07-01' AND '2026-09-30' THEN 'base'
                            WHEN rv.review_date BETWEEN '2026-10-01' AND '2026-12-28' THEN 'curr'
                        END AS win,
                        COALESCE(rv.complaint_aspect, 'other') AS aspect,
                        COUNT(*) AS cnt
                    FROM reviews rv
                    JOIN products p ON p.id = rv.product_id
                    JOIN brands b ON b.id = p.brand_id
                    WHERE rv.review_date >= '2026-07-01' {b_filter}
                    GROUP BY win, aspect
                    """
                ),
                params,
            )
            .mappings()
            .all()
        )

        kw_rows = (
            conn.execute(
                text(
                    f"""
                    SELECT
                        COALESCE(rv.complaint_aspect, 'other') AS aspect,
                        rv.title || ' ' || rv.review_text AS full_text
                    FROM reviews rv
                    JOIN products p ON p.id = rv.product_id
                    JOIN brands b ON b.id = p.brand_id
                    WHERE rv.sentiment_label = 'negative' {b_filter}
                    LIMIT 4000
                    """
                ),
                params,
            )
            .mappings()
            .all()
        )

    total_reviews = sum(int(r["count"]) for r in sent_rows)
    sentiment_dist = {
        str(r["sentiment"]): {
            "count": int(r["count"]),
            "pct": round(int(r["count"]) / max(1, total_reviews) * 100.0, 2),
            "avg_rating": float(r["avg_rating"] or 0.0),
        }
        for r in sent_rows
    }

    # Build emerging complaint spikes
    base_tot = sum(int(r["cnt"]) for r in spike_rows if r["win"] == "base")
    curr_tot = sum(int(r["cnt"]) for r in spike_rows if r["win"] == "curr")
    by_asp: dict[str, dict[str, int]] = {}
    for r in spike_rows:
        if not r["win"]:
            continue
        by_asp.setdefault(str(r["aspect"]), {"base": 0, "curr": 0})[str(r["win"])] = int(r["cnt"])

    emerging_spikes = []
    for asp, counts in by_asp.items():
        if asp == "positive_fit" or counts["curr"] < 20:
            continue
        b_pct = counts["base"] / max(1, base_tot) * 100.0
        c_pct = counts["curr"] / max(1, curr_tot) * 100.0
        delta_pp = round(c_pct - b_pct, 2)
        z = _two_prop_z(counts["base"], base_tot, counts["curr"], curr_tot)
        emerging_spikes.append(
            {
                "aspect": asp,
                "label": ASPECT_LABELS.get(asp, asp),
                "baseline_count": counts["base"],
                "current_count": counts["curr"],
                "baseline_share_pct": round(b_pct, 2),
                "current_share_pct": round(c_pct, 2),
                "delta_pp": delta_pp,
                "z_score": z,
            }
        )
    emerging_spikes.sort(key=lambda r: r["delta_pp"], reverse=True)

    # Extract real TF-IDF top keywords per negative complaint aspect
    keywords_by_aspect: dict[str, list[str]] = {}
    if kw_rows:
        docs_by_asp: dict[str, list[str]] = {}
        for r in kw_rows:
            docs_by_asp.setdefault(str(r["aspect"]), []).append(str(r["full_text"]))
        asp_names = list(docs_by_asp.keys())
        joined_docs = [" ".join(docs_by_asp[a]) for a in asp_names]
        if len(joined_docs) >= 2:
            vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=300)
            mat = vec.fit_transform(joined_docs)
            vocab = np.array(vec.get_feature_names_out())
            for i, asp in enumerate(asp_names):
                row_vec = mat[i].toarray().ravel()
                top_idx = row_vec.argsort()[::-1][:6]
                keywords_by_aspect[asp] = [str(vocab[j]) for j in top_idx if row_vec[j] > 0]

    return {
        "total_reviews": total_reviews,
        "sentiment_distribution": sentiment_dist,
        "aspects": [
            {
                "aspect": str(r["aspect"]),
                "label": ASPECT_LABELS.get(str(r["aspect"]), str(r["aspect"])),
                "count": int(r["count"]),
                "share_pct": round(int(r["count"]) / max(1, total_reviews) * 100.0, 2),
                "avg_rating": float(r["avg_rating"] or 0.0),
                "negative_count": int(r["neg_cnt"] or 0),
                "top_keywords": keywords_by_aspect.get(str(r["aspect"]), []),
            }
            for r in aspect_rows
        ],
        "brand_sentiment": [
            {
                "brand_code": str(r["brand_code"]),
                "brand_name": str(r["brand_name"]),
                "total_reviews": int(r["total_reviews"]),
                "avg_rating": float(r["avg_rating"] or 0.0),
                "positive_pct": round(int(r["pos"]) / max(1, int(r["total_reviews"])) * 100.0, 1),
                "neutral_pct": round(int(r["neu"]) / max(1, int(r["total_reviews"])) * 100.0, 1),
                "negative_pct": round(int(r["neg"]) / max(1, int(r["total_reviews"])) * 100.0, 1),
            }
            for r in brand_rows
        ],
        "emerging_spikes": emerging_spikes[:6],
        "data_source": "synthetic",
    }


def get_review_evidence(
    engine: Engine,
    *,
    aspect: str | None = None,
    sentiment: str | None = None,
    brand_code: str | None = None,
    limit: int = 12,
) -> list[dict[str, Any]]:
    """Return representative anonymized review snippets matching filters."""
    clauses = ["1=1"]
    params: dict[str, Any] = {"row_limit": min(max(limit, 1), 40)}
    if aspect:
        clauses.append("rv.complaint_aspect = :aspect")
        params["aspect"] = aspect
    if sentiment:
        clauses.append("rv.sentiment_label = :sentiment")
        params["sentiment"] = sentiment
    if brand_code:
        clauses.append("b.code = :brand_code")
        params["brand_code"] = brand_code

    where_sql = " AND ".join(clauses)
    with engine.connect() as conn:
        rows = (
            conn.execute(
                text(
                    f"""
                    SELECT
                        rv.id,
                        b.name AS brand_name,
                        p.name AS product_name,
                        rv.rating,
                        rv.title,
                        rv.review_text,
                        rv.sentiment_label,
                        rv.complaint_aspect,
                        rv.review_date
                    FROM reviews rv
                    JOIN products p ON p.id = rv.product_id
                    JOIN brands b ON b.id = p.brand_id
                    WHERE {where_sql}
                    ORDER BY rv.review_date DESC, rv.id DESC
                    LIMIT :row_limit
                    """
                ),
                params,
            )
            .mappings()
            .all()
        )
    return [
        {
            "id": int(r["id"]),
            "brand_name": str(r["brand_name"]),
            "product_name": str(r["product_name"]),
            "rating": int(r["rating"]),
            "title": str(r["title"]),
            "review_text": str(r["review_text"]),
            "sentiment": str(r["sentiment_label"] or "neutral"),
            "aspect": str(r["complaint_aspect"] or "other"),
            "aspect_label": ASPECT_LABELS.get(
                str(r["complaint_aspect"] or "other"), str(r["complaint_aspect"] or "other")
            ),
            "review_date": str(r["review_date"]),
        }
        for r in rows
    ]


@lru_cache(maxsize=1)
def get_nlp_bundle_and_eval() -> dict[str, Any]:
    """Train lightweight TF-IDF models on chronological holdout & cache in memory (~0.4s)."""
    from app.db.session import engine

    with engine.connect() as conn:
        rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        title || ' ' || review_text AS full_text,
                        sentiment_label,
                        complaint_aspect,
                        review_date
                    FROM reviews
                    WHERE sentiment_label IS NOT NULL AND complaint_aspect IS NOT NULL
                    ORDER BY review_date ASC, id ASC
                    """
                )
            )
            .mappings()
            .all()
        )

    texts = [str(r["full_text"]) for r in rows]
    y_sent = [str(r["sentiment_label"]) for r in rows]
    y_asp = [str(r["complaint_aspect"]) for r in rows]

    split = int(len(texts) * 0.75)
    vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=1200)
    X_train = vec.fit_transform(texts[:split])
    X_test = vec.transform(texts[split:])

    # Compare Logistic Regression vs Complement Naive Bayes on Sentiment
    sent_lr = LogisticRegression(max_iter=300, random_state=42).fit(X_train, y_sent[:split])
    sent_nb = ComplementNB().fit(X_train, y_sent[:split])
    p_sent_lr = sent_lr.predict(X_test)
    p_sent_nb = sent_nb.predict(X_test)

    # Compare on 10-class Aspect classification
    asp_lr = LogisticRegression(max_iter=300, random_state=42).fit(X_train, y_asp[:split])
    asp_nb = ComplementNB().fit(X_train, y_asp[:split])
    p_asp_lr = asp_lr.predict(X_test)
    p_asp_nb = asp_nb.predict(X_test)

    eval_report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "total_labeled_reviews": len(texts),
        "train_size": split,
        "test_size": len(texts) - split,
        "split_strategy": "chronological_75_25",
        "sentiment_models": [
            {
                "model": "TF-IDF + Logistic Regression",
                "accuracy": round(float(accuracy_score(y_sent[split:], p_sent_lr)), 4),
                "macro_f1": round(float(f1_score(y_sent[split:], p_sent_lr, average="macro")), 4),
            },
            {
                "model": "TF-IDF + Complement Naive Bayes",
                "accuracy": round(float(accuracy_score(y_sent[split:], p_sent_nb)), 4),
                "macro_f1": round(float(f1_score(y_sent[split:], p_sent_nb, average="macro")), 4),
            },
        ],
        "aspect_models": [
            {
                "model": "TF-IDF + Logistic Regression",
                "accuracy": round(float(accuracy_score(y_asp[split:], p_asp_lr)), 4),
                "macro_f1": round(float(f1_score(y_asp[split:], p_asp_lr, average="macro")), 4),
            },
            {
                "model": "TF-IDF + Complement Naive Bayes",
                "accuracy": round(float(accuracy_score(y_asp[split:], p_asp_nb)), 4),
                "macro_f1": round(float(f1_score(y_asp[split:], p_asp_nb, average="macro")), 4),
            },
        ],
        "limitations": [
            "Synthetic reviews are generated from structured templates, causing near-ceiling F1 "
            "compared with noisy real-world text.",
            "Benchmark against the audited public Women's E-Commerce Clothing Reviews dataset "
            "(CC0) before deploying to production traffic.",
        ],
    }

    NLP_REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    NLP_REPORT_PATH.write_text(json.dumps(eval_report, indent=2), encoding="utf-8")

    return {
        "vectorizer": vec,
        "sent_model": sent_lr,
        "asp_model": asp_lr,
        "evaluation": eval_report,
    }


def classify_review_text(review_text: str) -> dict[str, Any]:
    """Classify arbitrary review text into sentiment & aspect using TF-IDF + LogisticRegression."""
    bundle = get_nlp_bundle_and_eval()
    X = bundle["vectorizer"].transform([review_text])
    sent_probs = bundle["sent_model"].predict_proba(X)[0]
    sent_classes = list(bundle["sent_model"].classes_)
    s_idx = int(np.argmax(sent_probs))

    asp_probs = bundle["asp_model"].predict_proba(X)[0]
    asp_classes = list(bundle["asp_model"].classes_)
    a_idx = int(np.argmax(asp_probs))

    asp_key = asp_classes[a_idx]
    return {
        "sentiment": sent_classes[s_idx],
        "sentiment_confidence": round(float(sent_probs[s_idx]), 3),
        "aspect": asp_key,
        "aspect_label": ASPECT_LABELS.get(asp_key, asp_key),
        "aspect_confidence": round(float(asp_probs[a_idx]), 3),
        "note": (
            "Classified using lightweight TF-IDF + Logistic Regression baseline trained on "
            "synthetic fashion reviews."
        ),
    }
