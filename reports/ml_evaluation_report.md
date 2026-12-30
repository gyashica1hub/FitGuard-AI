# FitGuard AI — Phase 6 ML Evaluation Report

> **Data Source:** Synthetic (`data_source = 'synthetic'`, zero target leakage)  
> **Champion Model:** **Random Forest** (`random_forest-v1.0-chronological`)  
> **Generated:** `2026-12-30T10:13:55.408143+00:00`

## Chronological Split (Zero Future Leakage)
- **Train:** 36,246 items (2025-07-02 → 2026-07-18) · return rate `25.56%`
- **Validation (calibration):** 16,778 items (2026-07-19 → 2026-10-07) · return rate `24.76%`
- **Holdout Test:** 22,462 items (2026-10-08 → 2026-12-28) · return rate `34.32%`

## Model Comparison (Holdout Test Set)
| Model | ROC-AUC | PR-AUC | Brier (Raw → Cal) | Precision@0.5 | Recall@0.5 | F1@0.5 | Opt. Thresh |
| :--- | ---: | ---: | :---: | ---: | ---: | ---: | ---: |
| Logistic Regression | 0.6372 | 0.4659 | 0.2596 → 0.2156 | 0.5878 | 0.0512 | 0.0943 | 0.55 |
| Decision Tree | 0.6224 | 0.4422 | 0.2559 → 0.2192 | 0.5556 | 0.0052 | 0.0103 | 0.55 |
| Random Forest | 0.6384 | 0.4684 | 0.2456 → 0.2167 | 0.6233 | 0.0236 | 0.0455 | 0.50 |
| XGBoost | 0.6025 | 0.4317 | 0.2611 → 0.2229 | 0.5513 | 0.0056 | 0.0110 | 0.60 |

## Limitations
- Trained on reproducible synthetic operations data (`seed=42`), not real retailer telemetry.
- Historical return priors shrink cold-start customers/products toward global average (27%).
- Cost-sensitive threshold optimization relies on editable assumed intervention efficacy (22%).
- Distribution shift (e.g., new supplier batch SC-01 post-Nov 2026) naturally affects holdout recall.
