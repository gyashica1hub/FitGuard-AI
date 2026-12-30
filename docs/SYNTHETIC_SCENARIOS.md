# FitGuard AI — Ground-Truth Planted Synthetic Scenarios

To make Root Cause Analysis (Module 4), Anomaly Detection (Module 8), NLP Intelligence (Module 9), Financial Impact (Module 10), Action Tracking (Module 11), and the AI Copilot (Module 12) **honestly testable**, the synthetic generator (`seed = 42`) injects **5 realistic operational scenarios**.

> These are **fictional demonstration scenarios** tagged `data_source = 'synthetic'`. They are documented here so every downstream analytical module can be verified against known ground truth.

| ID | Window | Affected Segment | Mechanism Planted in Generator | Expected Signal for FitGuard AI |
| :---: | :--- | :--- | :--- | :--- |
| **SC-01** | `2026-11-01` to `2026-12-28` | **Brand: UrbanSutra** · **Category: Kurtas & Trousers** · **Slim Fit, Sizes `M` & `L`** | Supplier batch revision silently made chest/waist cut ~1 size small → elevated `"Size too small"` return probability (~+19 pp) and negative sizing review text | RCA isolates *UrbanSutra* Slim-Fit `M`/`L` rate spike; Fit module & reviews corroborate tight-fit complaints |
| **SC-02** | `2026-10-15` to `2026-12-28` | **Warehouse: `WH-MUM` (West)** · **Carrier: SwiftRoute Express** | Carrier hub congestion adds `+2.5` to `+4.5` delay days → surge in late-delivery returns & COD doorstep refusals | Smart Alerts catch `WH-MUM` delay & return spike; Cost engine quantifies elevated reverse-shipping burn |
| **SC-03** | `2026-09-15` to `2026-11-30` | **Brand: Kaya Thread** · **Category: Dresses** (`batch B-2026-Q3`) | Fabric stitching/shrinkage defect on 3 target SKUs → surge in `"Fabric / Quality defect"` returns & `damaged`/`refurbish` QC grades | NLP flags fabric/stitching complaint cluster; Cost module shows lower resale recovery value |
| **SC-04** | `2026-10-01` to `2026-12-28` | **Brand: Deccan Drape** · **Category: Sarees & Ethnic Tops** | Low `description_clarity_score` (`0.35–0.48`) from studio color-grading mismatch → spike in `"Color / appearance mismatch"` returns | Review intelligence highlights color/photo expectation mismatch; Simulator recommends listing update |
| **SC-05** | `2026-10-01` to `2026-12-28` | **Brand: Mitti & Co.** · **Festival COD Promo** | Aggregate return rate rises **primarily from order-mix shift** (higher share of `COD` & heavy-discount `>40%` orders) rather than a product quality drop | Kitagawa mix-shift vs. rate-change decomposition separates **composition effect** from **within-segment rate change** |
