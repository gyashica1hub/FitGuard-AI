"""Runtime inference and SHAP explainability service for Return Risk Prediction."""

from __future__ import annotations

import json
import math
from functools import lru_cache
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap

from app.ml.features import CATEGORICAL_FEATURES, GLOBAL_PRIOR_RETURN_RATE
from app.ml.train import BUNDLE_PATH, REPORT_JSON_PATH

FEATURE_FRIENDLY_NAMES: dict[str, str] = {
    "unit_price": "Item Price (INR)",
    "discount_pct": "Discount (%)",
    "quantity": "Quantity",
    "promised_delivery_days": "Promised Delivery SLA",
    "description_clarity_score": "Listing Clarity Score",
    "avg_rating": "Product Rating",
    "is_festival_sale": "Festival Sale Period",
    "order_month": "Season / Month",
    "order_dayofweek": "Day of Week",
    "customer_prior_items": "Customer Order History",
    "customer_prior_return_rate": "Customer Past Return Rate",
    "product_prior_items": "Product Volume History",
    "product_prior_return_rate": "Product Past Return Rate",
    "brand_code": "Brand",
    "category_code": "Category",
    "fit_type": "Fit Type",
    "selected_size": "Selected Size",
    "payment_method": "Payment Method",
    "customer_segment": "Customer Segment",
    "region": "Region",
    "sales_channel": "Sales Channel",
}


def _safe_logit(prob: float) -> np.ndarray:
    p = min(max(prob, 1e-5), 1.0 - 1e-5)
    return np.array([[math.log(p / (1.0 - p))]])


@lru_cache(maxsize=1)
def load_bundle() -> dict[str, Any]:
    if not BUNDLE_PATH.exists():
        raise FileNotFoundError(
            f"Trained model artifact not found at {BUNDLE_PATH}. "
            "Run `python -m app.ml.train` first."
        )
    return joblib.load(BUNDLE_PATH)


@lru_cache(maxsize=1)
def load_evaluation_report() -> dict[str, Any]:
    if not REPORT_JSON_PATH.exists():
        raise FileNotFoundError(
            f"Evaluation report not found at {REPORT_JSON_PATH}. "
            "Run `python -m app.ml.train` first."
        )
    return json.loads(REPORT_JSON_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _get_explainer() -> shap.Explainer:
    bundle = load_bundle()
    model = bundle["model"]
    if bundle["model_key"] in ("xgboost", "random_forest", "decision_tree"):
        return shap.TreeExplainer(model)
    return shap.LinearExplainer(model, bundle["background_sample"])


def _group_shap_contributions(
    shap_vec: np.ndarray,
    feature_names: list[str],
    top_k: int = 8,
) -> list[dict[str, Any]]:
    grouped: dict[str, float] = {}
    for raw_name, val in zip(feature_names, shap_vec, strict=False):
        cleaned = raw_name.replace("num__", "").replace("cat__", "")
        base = cleaned
        for cat in CATEGORICAL_FEATURES:
            if cleaned.startswith(f"{cat}_"):
                base = cat
                break
        grouped[base] = grouped.get(base, 0.0) + float(val)

    ranked = sorted(grouped.items(), key=lambda kv: abs(kv[1]), reverse=True)[:top_k]
    return [
        {
            "feature": k,
            "label": FEATURE_FRIENDLY_NAMES.get(k, k),
            "impact": round(v, 4),
            "direction": "increases_risk" if v > 0 else "reduces_risk",
        }
        for k, v in ranked
    ]


def _recommend_interventions(
    risk_tier: str,
    drivers: list[dict[str, Any]],
    payload: dict[str, Any],
) -> list[str]:
    """Generate helpful, non-punitive pre-purchase interventions (never block shoppers)."""
    if risk_tier == "low":
        return ["No friction needed — proceed with standard fulfillment and order confirmation."]

    actions: list[str] = []
    top_keys = {d["feature"] for d in drivers[:4] if d["direction"] == "increases_risk"}

    if (
        "fit_type" in top_keys
        or "selected_size" in top_keys
        or "product_prior_return_rate" in top_keys
    ):
        actions.append(
            "Display brand-specific FitGuard size guidance comparing garment specs to usual fit."
        )
    if "payment_method" in top_keys or payload.get("payment_method") == "COD":
        actions.append(
            "Offer a gentle prepaid incentive (e.g., priority dispatch or small UPI cashback) "
            "plus order-confirmation SMS — never block COD."
        )
    if (
        "description_clarity_score" in top_keys
        or float(payload.get("description_clarity_score", 1.0)) < 0.65
    ):
        actions.append(
            "Flag listing for color-accurate photos and clearer fabric/drape description review."
        )
    if "discount_pct" in top_keys or float(payload.get("discount_pct", 0.0)) >= 35:
        actions.append(
            "Add an easy 'Exchange Size in 1 Tap' prompt to retain revenue instead of full refund."
        )
    if not actions:
        actions.append(
            "Include accurate delivery-date communication and post-delivery fit check-in message."
        )
    return actions


def predict_order_risk(
    payload: dict[str, Any],
    *,
    low_threshold: float | None = None,
    high_threshold: float | None = None,
) -> dict[str, Any]:
    """Predict calibrated return probability with per-prediction SHAP explanations."""
    bundle = load_bundle()
    low_t = low_threshold if low_threshold is not None else float(bundle["default_low_threshold"])
    high_t = (
        high_threshold if high_threshold is not None else float(bundle["default_high_threshold"])
    )
    if low_t >= high_t:
        low_t = max(0.05, high_t - 0.1)

    row: dict[str, Any] = {}
    for col in bundle["numeric_features"]:
        val = payload.get(col)
        row[col] = bundle["numeric_defaults"][col] if val is None else float(val)
    for col in bundle["categorical_features"]:
        val = payload.get(col)
        row[col] = bundle["categorical_defaults"][col] if not val else str(val)

    # Default cold-start customer/product priors if omitted
    if payload.get("customer_prior_return_rate") is None:
        row["customer_prior_return_rate"] = GLOBAL_PRIOR_RETURN_RATE
    if payload.get("product_prior_return_rate") is None:
        row["product_prior_return_rate"] = GLOBAL_PRIOR_RETURN_RATE

    X_df = pd.DataFrame([row])
    X_t = bundle["preprocessor"].transform(X_df)

    raw_prob = float(bundle["model"].predict_proba(X_t)[0, 1])
    cal_prob = float(bundle["calibrator"].predict_proba(_safe_logit(raw_prob))[0, 1])

    if cal_prob >= high_t:
        tier = "high"
    elif cal_prob >= low_t:
        tier = "medium"
    else:
        tier = "low"

    explainer = _get_explainer()
    shap_values = explainer.shap_values(X_t)
    # Handle both binary array shapes across XGBoost / RF / DT / Linear SHAP versions
    if isinstance(shap_values, list):
        vec = np.asarray(shap_values[1][0], dtype=float)
    else:
        arr = np.asarray(shap_values, dtype=float)
        vec = arr[0, :, 1] if arr.ndim == 3 else arr[0]

    drivers = _group_shap_contributions(vec, bundle["feature_names"], top_k=8)
    interventions = _recommend_interventions(tier, drivers, row)

    return {
        "model_version": bundle["model_version"],
        "model_name": bundle["model_name"],
        "return_probability": round(cal_prob, 4),
        "return_probability_pct": round(cal_prob * 100.0, 2),
        "risk_tier": tier,
        "thresholds": {"low_max": round(low_t, 2), "high_min": round(high_t, 2)},
        "top_drivers": drivers,
        "recommended_interventions": interventions,
        "note": (
            "Calibrated pre-purchase estimate from synthetic training data. "
            "Use for helpful guidance, never to deny purchases or returns."
        ),
    }
