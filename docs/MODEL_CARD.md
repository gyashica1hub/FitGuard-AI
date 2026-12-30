# FitGuard AI — Return Risk Prediction Model Card

> **Model Version:** `random_forest-v1.0-chronological`  
> **Task:** Pre-purchase item-level return probability estimation (binary classification)  
> **Data Source:** Reproducible synthetic fashion e-commerce dataset (`data_source = 'synthetic'`, `seed = 42`)

---

## 1. Intended Use & Ethical Guardrails
- **Intended Use:** Estimate calibrated return risk **before dispatch** to trigger helpful, low-friction interventions (brand-specific size guidance, gentle prepaid incentives, color-accurate listing reviews, 1-tap size exchange prompts).
- **Prohibited Use:** **Never** use predictions to unfairly block orders, refuse Cash-on-Delivery access, or deny legitimate customer returns.

## 2. Training & Evaluation Split (Zero Leakage)
- **Strict chronological split** ordered by `order_date`:
  - **Train:** `36,246` items (`2025-07-02 → 2026-07-18`) · return rate `25.56%`
  - **Validation (Platt calibration):** `16,778` items (`2026-07-19 → 2026-10-07`) · return rate `24.76%`
  - **Holdout Test:** `22,462` items (`2026-10-08 → 2026-12-28`) · return rate `34.32%` *(temporal shift from Q4 anomalies)*
- **22 Banned Post-Order Leakage Columns Excluded:** `return_date`, `days_after_delivery`, `return_reason_code`, `qc_grade`, `fit_feedback`, `refund_amount`, `delay_days`, `delivered_date`, `review_text`, `nominal_size_offset_cm`, etc.
- **Historical Return Priors:** Computed strictly **day-lagged** (same-day and future outcomes never leak backward) with Bayesian shrinkage toward the global `27%` baseline.

## 3. Holdout Test Set Performance (Actual Measured Results)
| Model | ROC-AUC | PR-AUC | Brier (Raw → Calibrated) | Precision@0.50 | Recall@0.50 | F1@0.50 | Opt. Thresh |
| :--- | ---: | ---: | :---: | ---: | ---: | ---: | ---: |
| Logistic Regression | 0.6372 | 0.4659 | 0.2596 → 0.2156 | 0.5878 | 0.0512 | 0.0943 | 0.55 |
| Decision Tree | 0.6224 | 0.4422 | 0.2559 → 0.2192 | 0.5556 | 0.0052 | 0.0103 | 0.55 |
| **Random Forest *(Champion)*** | **0.6384** | **0.4684** | **0.2456 → 0.2167** | **0.6233** | **0.0236** | **0.0455** | **0.50** |
| XGBoost | 0.6025 | 0.4317 | 0.2611 → 0.2229 | 0.5513 | 0.0056 | 0.0110 | 0.60 |

*Platt recalibration runs on the validation split while keeping the underlying tree model intact for exact `shap.TreeExplainer` attributions.*

## 4. Known Limitations
1. Trained on synthetic operations data (`seed = 42`), **not** proprietary retailer data.
2. Cold-start customers and new SKUs shrink toward the `27%` global return prior.
3. Cost-sensitive threshold optimization relies on editable business assumptions (`₹35` intervention cost, `₹260` preventable loss, `22%` assumed efficacy).
4. Temporal distribution shifts (e.g., new supplier batch drift post-Nov 2026) lower recall at a fixed `0.50` threshold—reinforcing continuous drift monitoring and cost-sensitive thresholding.
