# FitGuard AI — Dataset Inventory & License Audit

> **Data Integrity Policy:** FitGuard AI **never** merges incompatible public datasets row-by-row and **never** presents synthetic data as real Myntra, Flipkart, Amazon, AJIO, Nykaa, or Meesho records. Every record carries an explicit `data_source` provenance column.

---

## 1. Audited Public Reference Datasets (`data/real/`)

These public datasets were researched and license-verified as **independent domain references**. They are **not** downloaded or committed to Git automatically; they can be placed locally in `data/real/` for Phase 6–9 benchmarking where noted.

| Dataset | Source & Citation | License | Row Count | Available Fields | Key Limitations for FitGuard AI | Permitted Use |
| :--- | :--- | :--- | ---: | :--- | :--- | :--- |
| **Women's E-Commerce Clothing Reviews** | Kaggle (*nicapotato*) | **CC0: Public Domain** | 23,486 reviews | `Clothing ID`, `Age`, `Title`, `Review Text`, `Rating`, `Recommended IND`, `Positive Feedback Count`, `Division`, `Department`, `Class` | No orders, returns, refunds, prices, warehouses, deliveries, or customer measurements | NLP sentiment & review-aspect prototyping (`Phase 9`) |
| **ModCloth & RentTheRunway Clothing Fit Datasets** | UCSD McAuley Lab — *Misra, Wan & McAuley, ACM RecSys 2018* | **CC BY 4.0** (cite paper) | ModCloth ~82,790 · RentTheRunway ~192,544 | `user_id`, `item_id`, `weight`, `height`, `size`, `body type`, `fit` (`small`/`fit`/`large`), `rating`, `review text` | Self-reported fit feedback; no shipping costs, warehouses, payment method, or refund amounts; women's US sizing | Fit-skew distribution reference & optional fit-model validation (`Phase 7`) |
| **Brazilian E-Commerce Public Dataset by Olist** | Kaggle / Olist | **CC BY-NC-SA 4.0** | 9 tables (~99,441 orders; ~112,650 items) | Orders, statuses, delivery timestamps, sellers, payments, zip codes, ratings, Portuguese review comments, dimensions | Non-commercial license (`NC`); not apparel-size specific; no garment return reasons or body measurements | Empirical reference for delivery-delay skew & payment/fulfillment structure (`non-commercial only`) |

### Why We Do NOT Combine Them Row-by-Row
Joining a UCSD clothing fit review to an Olist Brazilian shipment or a Kaggle Women's review row would fabricate correlations that never occurred in reality. Instead, FitGuard AI keeps `real_public` datasets strictly for standalone NLP/fit benchmarking and uses a **single, internally consistent, seed-reproducible synthetic operational dataset** to power the unified relational platform.

---

## 2. FitGuard Synthetic Operational Dataset (`data/synthetic/`)

- **Generator:** `scripts/generate_synthetic_data.py` (fixed seed `random_seed = 42`, fully deterministic).
- **Market Framing:** Fictional Indian fashion e-commerce retailer (`INR ₹`, 6 fictional brands, 4 regional warehouses, Indian cities/states/PIN codes, `COD` / `UPI` / `Card` / `Wallet`).
- **Provenance Tag:** `data_source = 'synthetic'` on every order, product, and review row; clearly labeled as **Demonstration / Synthetic Data** in UI, API, and docs.
- **Scale:** **60,000 orders** (~75,000 order items) spanning **18 months** (`2025-07-01` to `2026-12-28`) — large enough for:
  - Chronological train / validation / holdout ML splits with zero leakage.
  - Meaningful seasonal peaks (Jun EOSS, Oct–Nov festive sale).
  - Statistically powered RCA segments (`n >= 30`) and Wilson confidence intervals.
  - Unit-economics accounting with `cost_basis` (`actual_recorded` vs `estimated_assumption`).
- **Data Limitations:** Synthetic relationships reflect realistic fashion e-commerce domain mechanics and **planted operational anomalies** (documented in [SYNTHETIC_SCENARIOS.md](SYNTHETIC_SCENARIOS.md)) rather than proprietary retailer telemetry. Model accuracy measured on this dataset **must not** be claimed as production accuracy on real company data.
