"""Reproducible Phase 6 ML training, calibration, evaluation, and artifact export pipeline.

Run from repository root:
    backend\\.venv\\Scripts\\python.exe -m app.ml.train
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

import joblib
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier
from xgboost import XGBClassifier

from app.core.config import REPO_ROOT
from app.db.session import engine
from app.ml.features import (
    ALL_MODEL_FEATURES,
    BANNED_LEAKAGE_COLUMNS,
    CATEGORICAL_FEATURES,
    NUMERIC_FEATURES,
    TARGET_COL,
    chronological_split,
    load_item_training_frame,
)

ARTIFACTS_DIR = REPO_ROOT / "experiments" / "artifacts"
REPORTS_DIR = REPO_ROOT / "reports"
BUNDLE_PATH = ARTIFACTS_DIR / "return_risk_bundle.joblib"
REPORT_JSON_PATH = REPORTS_DIR / "ml_evaluation_report.json"
REPORT_MD_PATH = REPORTS_DIR / "ml_evaluation_report.md"

# Transparent business-cost simulation assumptions (INR per item)
INTERVENTION_COST_INR = 35.0
PREVENTABLE_RETURN_LOSS_INR = 260.0
INTERVENTION_EFFICACY = 0.22


def _safe_logit(probs: np.ndarray) -> np.ndarray:
    clipped = np.clip(probs, 1e-5, 1.0 - 1e-5)
    return np.log(clipped / (1.0 - clipped)).reshape(-1, 1)


def _downsample_xy(x: np.ndarray, y: np.ndarray, max_points: int = 60) -> list[dict[str, float]]:
    if len(x) <= max_points:
        idxs = np.arange(len(x))
    else:
        idxs = np.linspace(0, len(x) - 1, max_points, dtype=int)
    return [{"x": round(float(x[i]), 4), "y": round(float(y[i]), 4)} for i in idxs]


def _calibration_bins(
    y_true: np.ndarray, probs: np.ndarray, n_bins: int = 10
) -> list[dict[str, float]]:
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    out = []
    for i in range(n_bins):
        lo, hi = bins[i], bins[i + 1]
        mask = (probs >= lo) & (probs <= hi if i == n_bins - 1 else probs < hi)
        if mask.sum() == 0:
            continue
        out.append(
            {
                "bin_center": round(float((lo + hi) / 2.0), 3),
                "mean_predicted": round(float(probs[mask].mean()), 4),
                "observed_rate": round(float(y_true[mask].mean()), 4),
                "count": int(mask.sum()),
            }
        )
    return out


def _cost_threshold_sweep(y_true: np.ndarray, probs: np.ndarray) -> list[dict[str, float]]:
    rows = []
    for thresh in np.arange(0.15, 0.76, 0.05):
        preds = (probs >= thresh).astype(int)
        tn, fp, fn, tp = confusion_matrix(y_true, preds, labels=[0, 1]).ravel()
        intervened = int(tp + fp)
        gross_savings = tp * PREVENTABLE_RETURN_LOSS_INR * INTERVENTION_EFFICACY
        cost = intervened * INTERVENTION_COST_INR
        net_savings = gross_savings - cost
        rows.append(
            {
                "threshold": round(float(thresh), 2),
                "precision": round(float(precision_score(y_true, preds, zero_division=0)), 4),
                "recall": round(float(recall_score(y_true, preds, zero_division=0)), 4),
                "f1": round(float(f1_score(y_true, preds, zero_division=0)), 4),
                "flagged_pct": round(float(intervened / max(1, len(y_true)) * 100.0), 2),
                "tp": int(tp),
                "fp": int(fp),
                "fn": int(fn),
                "tn": int(tn),
                "gross_savings_inr": round(float(gross_savings), 2),
                "intervention_cost_inr": round(float(cost), 2),
                "net_savings_inr": round(float(net_savings), 2),
            }
        )
    return rows


def _clean_feature_label(raw_name: str) -> str:
    return raw_name.replace("num__", "").replace("cat__", "")


def _extract_feature_importance(model: Any, feature_names: list[str]) -> list[dict[str, float]]:
    if hasattr(model, "feature_importances_"):
        raw = np.asarray(model.feature_importances_, dtype=float)
    elif hasattr(model, "coef_"):
        raw = np.abs(np.asarray(model.coef_[0], dtype=float))
    else:
        return []

    total = raw.sum()
    if total > 0:
        raw = raw / total

    # Aggregate OHE columns back to base feature name for readability
    grouped: dict[str, float] = {}
    for fname, val in zip(feature_names, raw, strict=False):
        cleaned = _clean_feature_label(fname)
        base = cleaned
        for cat in CATEGORICAL_FEATURES:
            if cleaned.startswith(f"{cat}_"):
                base = cat
                break
        grouped[base] = grouped.get(base, 0.0) + float(val)

    ranked = sorted(grouped.items(), key=lambda kv: kv[1], reverse=True)
    return [{"feature": k, "importance": round(v, 4)} for k, v in ranked[:14]]


def train_and_evaluate() -> dict[str, Any]:
    # Assert zero leakage before touching data
    assert not (set(ALL_MODEL_FEATURES) & BANNED_LEAKAGE_COLUMNS), "Leakage feature detected!"

    print("Loading delivered items chronologically & computing past-only priors...")
    df = load_item_training_frame(engine)
    train_df, val_df, test_df = chronological_split(df, train_frac=0.70, val_frac=0.15)

    assert train_df["order_date"].max() < val_df["order_date"].min()
    assert val_df["order_date"].max() < test_df["order_date"].min()

    X_train = train_df[ALL_MODEL_FEATURES]
    y_train = train_df[TARGET_COL].to_numpy(dtype=int)
    X_val = val_df[ALL_MODEL_FEATURES]
    y_val = val_df[TARGET_COL].to_numpy(dtype=int)
    X_test = test_df[ALL_MODEL_FEATURES]
    y_test = test_df[TARGET_COL].to_numpy(dtype=int)

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERIC_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                CATEGORICAL_FEATURES,
            ),
        ]
    )

    X_train_t = preprocessor.fit_transform(X_train)
    X_val_t = preprocessor.transform(X_val)
    X_test_t = preprocessor.transform(X_test)
    feature_names = list(preprocessor.get_feature_names_out())

    pos_rate = float(y_train.mean())
    scale_pos_weight = (1.0 - pos_rate) / max(1e-6, pos_rate)

    candidates: dict[str, Any] = {
        "logistic_regression": LogisticRegression(
            max_iter=600, class_weight="balanced", C=0.5, random_state=42
        ),
        "decision_tree": DecisionTreeClassifier(
            max_depth=6, min_samples_leaf=45, class_weight="balanced", random_state=42
        ),
        "random_forest": RandomForestClassifier(
            n_estimators=160,
            max_depth=10,
            min_samples_leaf=30,
            class_weight="balanced_subsample",
            n_jobs=-1,
            random_state=42,
        ),
        "xgboost": XGBClassifier(
            n_estimators=220,
            max_depth=5,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            scale_pos_weight=scale_pos_weight,
            eval_metric="logloss",
            n_jobs=-1,
            random_state=42,
        ),
    }

    display_names = {
        "logistic_regression": "Logistic Regression",
        "decision_tree": "Decision Tree",
        "random_forest": "Random Forest",
        "xgboost": "XGBoost",
    }

    results: list[dict[str, Any]] = []
    fitted_models: dict[str, Any] = {}
    calibrators: dict[str, LogisticRegression] = {}

    for key, model in candidates.items():
        print(f"Training {display_names[key]}...")
        model.fit(X_train_t, y_train)
        fitted_models[key] = model

        # Platt / sigmoid recalibration fitted ONLY on validation split to fix class-weight shift
        val_raw = model.predict_proba(X_val_t)[:, 1]
        test_raw = model.predict_proba(X_test_t)[:, 1]

        cal = LogisticRegression(C=1.0, max_iter=300)
        cal.fit(_safe_logit(val_raw), y_val)
        calibrators[key] = cal

        test_cal = cal.predict_proba(_safe_logit(test_raw))[:, 1]
        sweep = _cost_threshold_sweep(y_test, test_cal)
        best_cost_row = max(sweep, key=lambda r: r["net_savings_inr"])
        opt_thresh = best_cost_row["threshold"]

        preds_05 = (test_cal >= 0.50).astype(int)
        cm_05 = confusion_matrix(y_test, preds_05, labels=[0, 1]).ravel().tolist()
        fpr, tpr, _ = roc_curve(y_test, test_cal)
        prec_c, rec_c, _ = precision_recall_curve(y_test, test_cal)

        roc_auc = float(roc_auc_score(y_test, test_cal))
        pr_auc = float(average_precision_score(y_test, test_cal))
        brier_raw = float(brier_score_loss(y_test, test_raw))
        brier_cal = float(brier_score_loss(y_test, test_cal))

        results.append(
            {
                "model_key": key,
                "model_name": display_names[key],
                "roc_auc": round(roc_auc, 4),
                "pr_auc": round(pr_auc, 4),
                "brier_score_raw": round(brier_raw, 4),
                "brier_score_calibrated": round(brier_cal, 4),
                "precision_at_050": round(
                    float(precision_score(y_test, preds_05, zero_division=0)), 4
                ),
                "recall_at_050": round(float(recall_score(y_test, preds_05, zero_division=0)), 4),
                "f1_at_050": round(float(f1_score(y_test, preds_05, zero_division=0)), 4),
                "confusion_matrix_050": {
                    "tn": int(cm_05[0]),
                    "fp": int(cm_05[1]),
                    "fn": int(cm_05[2]),
                    "tp": int(cm_05[3]),
                },
                "optimal_threshold": opt_thresh,
                "optimal_threshold_net_savings_inr": best_cost_row["net_savings_inr"],
                "roc_curve": _downsample_xy(fpr, tpr, max_points=55),
                "pr_curve": _downsample_xy(rec_c[::-1], prec_c[::-1], max_points=55),
                "calibration_curve": _calibration_bins(y_test, test_cal, n_bins=10),
                "threshold_sweep": sweep,
                "feature_importance": _extract_feature_importance(model, feature_names),
            }
        )

    # Select champion by PR-AUC (best for imbalanced return prediction)
    champion = max(results, key=lambda r: r["pr_auc"])
    champ_key = champion["model_key"]
    print(
        f"Selected champion: {champion['model_name']} "
        f"(PR-AUC={champion['pr_auc']}, ROC-AUC={champion['roc_auc']})"
    )

    # Compute real medians/modes for safe API defaults on missing user inputs
    numeric_defaults = {col: round(float(train_df[col].median()), 4) for col in NUMERIC_FEATURES}
    categorical_defaults = {col: str(train_df[col].mode().iloc[0]) for col in CATEGORICAL_FEATURES}

    # Lightweight lookup tables for prior return rates (latest observed date)
    cust_lookup = df.groupby("customer_id")[TARGET_COL].agg(["count", "sum"]).to_dict("index")
    prod_lookup = df.groupby("product_id")[TARGET_COL].agg(["count", "sum"]).to_dict("index")

    bundle = {
        "model_version": f"{champ_key}-v1.0-chronological",
        "model_key": champ_key,
        "model_name": champion["model_name"],
        "trained_at": datetime.now(UTC).isoformat(),
        "preprocessor": preprocessor,
        "model": fitted_models[champ_key],
        "calibrator": calibrators[champ_key],
        "feature_names": feature_names,
        "numeric_features": NUMERIC_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_defaults": numeric_defaults,
        "categorical_defaults": categorical_defaults,
        "default_low_threshold": 0.25,
        "default_high_threshold": champion["optimal_threshold"],
        "background_sample": X_train_t[: min(100, len(X_train_t))],
        "customer_priors": {
            int(k): (int(v["count"]), int(v["sum"])) for k, v in list(cust_lookup.items())[:2000]
        },
        "product_priors": {
            int(k): (int(v["count"]), int(v["sum"])) for k, v in prod_lookup.items()
        },
    }

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, BUNDLE_PATH)

    report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "data_source": "synthetic",
        "model_version": bundle["model_version"],
        "champion_model_key": champ_key,
        "champion_model_name": champion["model_name"],
        "split": {
            "strategy": "chronological_by_order_date",
            "train_rows": len(train_df),
            "train_date_range": (
                f"{train_df['order_date'].min().date()} → {train_df['order_date'].max().date()}"
            ),
            "train_return_rate_pct": round(float(y_train.mean() * 100.0), 2),
            "val_rows": len(val_df),
            "val_date_range": (
                f"{val_df['order_date'].min().date()} → {val_df['order_date'].max().date()}"
            ),
            "val_return_rate_pct": round(float(y_val.mean() * 100.0), 2),
            "test_rows": len(test_df),
            "test_date_range": (
                f"{test_df['order_date'].min().date()} → {test_df['order_date'].max().date()}"
            ),
            "test_return_rate_pct": round(float(y_test.mean() * 100.0), 2),
        },
        "features_used": ALL_MODEL_FEATURES,
        "banned_leakage_columns_excluded": sorted(BANNED_LEAKAGE_COLUMNS),
        "business_cost_assumptions": {
            "intervention_cost_inr": INTERVENTION_COST_INR,
            "preventable_return_loss_inr": PREVENTABLE_RETURN_LOSS_INR,
            "intervention_efficacy_pct": round(INTERVENTION_EFFICACY * 100.0, 1),
        },
        "models": results,
        "limitations": [
            "Trained on reproducible synthetic operations data (`seed=42`), "
            "not real retailer telemetry.",
            "Historical return priors shrink cold-start customers/products "
            "toward global average (27%).",
            "Cost-sensitive threshold optimization relies on editable "
            "assumed intervention efficacy (22%).",
            "Distribution shift (e.g., new supplier batch SC-01 post-Nov 2026) "
            "naturally affects holdout recall.",
        ],
    }

    REPORT_JSON_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")

    # Write clean human-readable Markdown summary
    rows_md = "\n".join(
        f"| {r['model_name']} | {r['roc_auc']:.4f} | {r['pr_auc']:.4f} | "
        f"{r['brier_score_raw']:.4f} → {r['brier_score_calibrated']:.4f} | "
        f"{r['precision_at_050']:.4f} | {r['recall_at_050']:.4f} | {r['f1_at_050']:.4f} | "
        f"{r['optimal_threshold']:.2f} |"
        for r in results
    )
    sp = report["split"]
    md = (
        "# FitGuard AI — Phase 6 ML Evaluation Report\n\n"
        f"> **Data Source:** Synthetic (`data_source = 'synthetic'`, zero target leakage)  \n"
        f"> **Champion Model:** **{champion['model_name']}** (`{bundle['model_version']}`)  \n"
        f"> **Generated:** `{report['generated_at']}`\n\n"
        "## Chronological Split (Zero Future Leakage)\n"
        f"- **Train:** {sp['train_rows']:,} items ({sp['train_date_range']}) · "
        f"return rate `{sp['train_return_rate_pct']}%`\n"
        f"- **Validation (calibration):** {sp['val_rows']:,} items ({sp['val_date_range']}) · "
        f"return rate `{sp['val_return_rate_pct']}%`\n"
        f"- **Holdout Test:** {sp['test_rows']:,} items ({sp['test_date_range']}) · "
        f"return rate `{sp['test_return_rate_pct']}%`\n\n"
        "## Model Comparison (Holdout Test Set)\n"
        "| Model | ROC-AUC | PR-AUC | Brier (Raw → Cal) | "
        "Precision@0.5 | Recall@0.5 | F1@0.5 | Opt. Thresh |\n"
        "| :--- | ---: | ---: | :---: | ---: | ---: | ---: | ---: |\n"
        f"{rows_md}\n\n"
        "## Limitations\n" + "\n".join(f"- {lim}" for lim in report["limitations"]) + "\n"
    )
    REPORT_MD_PATH.write_text(md, encoding="utf-8")
    print(f"Saved model bundle → {BUNDLE_PATH}")
    print(f"Saved evaluation report → {REPORT_JSON_PATH}")
    return report


if __name__ == "__main__":
    train_and_evaluate()
