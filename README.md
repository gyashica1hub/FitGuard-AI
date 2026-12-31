<div align="center">

# FitGuard AI

**Predict Returns. Understand Customers. Prevent Losses.**

An enterprise-oriented, full-stack return prevention and customer experience intelligence platform built for fashion e-commerce teams.

[![Live Demo](https://img.shields.io/badge/Live_Demo-fitguardai.vercel.app-F43F8C?style=flat-square&logo=vercel&logoColor=white)](https://fitguardai.vercel.app)
[![CI](https://github.com/gyashica1hub/FitGuard-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/gyashica1hub/FitGuard-AI/actions)
![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.11-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-1A1012?style=flat-square&logo=postgresql&logoColor=white)
![Tests](https://img.shields.io/badge/Pytest-47_passing-10B981?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-EA580C?style=flat-square)

**[Live Demo](https://fitguardai.vercel.app)** · [Product Preview](#product-preview) · [Capabilities](#platform-capabilities) · [Architecture](#system-architecture) · [Results](#measured-results) · [Quick Start](#quick-start) · [Documentation](#documentation)

</div>

---

## Overview

> **Live Deployment:** Explore the interactive app at **[fitguardai.vercel.app](https://fitguardai.vercel.app)** (Frontend on Vercel · FastAPI + ML API on Render · Persistent PostgreSQL on Neon). *(First request after 15 minutes of inactivity may take ~30–50s while the free-tier API wakes up.)*

High apparel return rates erode margin across forward shipping, reverse logistics, inspection, and inventory depreciation. **FitGuard AI** is a B2B decision-support platform designed for fashion marketplaces, D2C brands, and multi-brand retailers to close the loop from detection to action:

> **What is happening?** → **Why is it happening?** → **What is likely next?** → **What should we do?** → **Did it work?**

Key engineering principles:
- **Zero target leakage** — chronological train/holdout splits and day-lagged historical priors for pre-purchase risk scoring.
- **Statistical discipline** — minimum sample guardrails (`n >= 30`), Wilson 95% confidence intervals, two-proportion z-tests, and Kitagawa mix-vs-rate decomposition.
- **No double-counting** — unit economics separate cash refunds, unrecovered COGS, sunk shipping/packaging, and incremental handling costs, distinguishing actual vs. estimated records.
- **Read-only demo & RBAC writes** — recruiters can explore every analytical view without signing in; all mutating APIs enforce HS256 JWT authentication, 6-role RBAC, and immutable audit logs.
- **Data provenance** — synthetic demo records (`data_source = 'synthetic'`) are strictly separated from retailer-uploaded CSV data (`data_source = 'user_upload'`). No real company metrics are fabricated.

---

## Product Preview

![FitGuard AI Landing Page](docs/screenshots/01-landing-hero.png)

![Executive Intelligence Dashboard](docs/screenshots/02-executive-dashboard.png)

| AI Size & Fit Recommendation | Root Cause Analysis Engine |
| :---: | :---: |
| ![AI Size & Fit Recommendation](docs/screenshots/03-fit-recommendation.png) | ![Root Cause Analysis Engine](docs/screenshots/04-root-cause-analysis.png) |

| AI Business Analyst Copilot | Custom Brand & Smart CSV Importer |
| :---: | :---: |
| ![AI Business Analyst Copilot](docs/screenshots/05-ai-copilot.png) | ![Custom Brand & CSV Importer](docs/screenshots/06-data-import.png) |

---

## Platform Capabilities

| Module | Route | Key Capabilities |
| :--- | :--- | :--- |
| **Executive Intelligence Dashboard** | `/app` | SQL-reconciled KPIs, period-over-period deltas, 11 filters (brand, category, size, region, warehouse, payment, segment, channel, reason, dates), Recharts trends, top risky SKUs |
| **Return Risk Prediction & Model Card** | `/app/risk-prediction` | Pre-purchase scoring with configurable thresholds, Platt probability calibration, and per-order SHAP attributions |
| **AI Size & Fit Recommendation** | `/app/fit-recommendation` | Brand-calibrated size charts, fit ease rules (`slim` / `regular` / `oversized`), cold-start fallback, empirical return-feedback skew, interactive 3D fit envelope, and illustrative storefront embed snippet |
| **Root Cause Analysis Engine** | `/app/root-cause-analysis` | Automated anomaly ranking by excess returns, Wilson 95% CIs, two-proportion z-tests, Pareto loss share, Kitagawa mix-vs-rate decomposition, and review drill-down evidence |
| **Customer Review Intelligence (NLP)** | `/app/customer-feedback` | Sentiment distribution, 10-aspect complaint classification, TF-IDF keywords, Q4 spike detection, and live text classifier |
| **Return Cost & Financial Impact** | `/app/cost-analytics` | Zero double-counting economic loss waterfall, brand/warehouse/region/reason breakdowns, actual vs. estimated basis split, RBAC-protected editable assumptions |
| **What-If Scenario Simulator** | `/app/scenario-simulator` | Six operational levers producing conservative, expected, and optimistic ROI bands with transparent assumptions |
| **Anomaly Detection & Smart Alerts** | `/app/alerts` | Daily benchmark comparing Rolling Z-Score, IQR, and Isolation Forest with persisted alert lifecycle management |
| **Business Action Tracker** | `/app/action-tracker` | Six-status issue ownership workflow (`open` through `monitoring` / `resolved`), baseline vs. post-intervention `pp` delta tracking |
| **AI Business Analyst Copilot** | `/app/copilot` | Natural-language queries backed by 7 deterministic SQL tools, AST read-only query guard, and an interactive SQL safety sandbox (optional Groq LLM synthesis) |
| **Custom Brand & CSV Importer** | `/app/data-import` | Drag-and-drop CSV onboarding (5 MB / 10k rows), smart header auto-mapping for Shopify/marketplace exports, marketplace source tagging, duplicate skipping, and one-click sample loader |
| **Reports & Boardroom Brief** | `/app/reports` | Filtered CSV exports (brand summary, risky SKUs, channel performance) and print-optimized PDF executive brief |
| **Guided Interactive Demo** | `/app/demo` | Unauthenticated 8-step walkthrough chaining live backend APIs end to end |

---

## System Architecture

```mermaid
flowchart LR
    U["Business Users & Recruiters"] --> WEB["Next.js 15 + TypeScript<br/>(26 Routes · Tailwind · R3F 3D)"]
    WEB -->|REST / HTTPS| API["FastAPI Modular Monolith<br/>(JWT · 6-Role RBAC · Rate Limit)"]
    API --> ANA["Analytics Layer<br/>(Dashboard · RCA · Costs · Simulator)"]
    API --> ML["ML & NLP Layer<br/>(Random Forest · SHAP · Fit · TF-IDF)"]
    API --> AI["Copilot Guard Layer<br/>(7 Typed Tools · Read-Only SQL Validator)"]
    ANA --> DB["SQLAlchemy 2.0 + Alembic<br/>(20 Tables · 4 Views · SQLite / PostgreSQL)"]
    ML --> DB
    AI -->|SELECT Only| DB
```

---

## Measured Results

### Dataset & Integrity (`reports/data_quality_report.md`)

- **Base synthetic dataset (`seed = 42`):** `60,000` orders (`57,536` delivered, `2,464` cancelled) · `75,486` delivered items · `21,127` returns (`27.99%`) · `28,287` linked reviews across `2025-07-02 → 2026-12-28`
- **Expanded multi-brand catalog:** `scripts/seed_extra_brands.py` appends `6` additional fictional brands (`1,800` orders) for a total of `12` synthetic brands (`61,800` synthetic orders), keeping the base anomalies intact
- **Automated integrity checks:** `7 / 7` passed (`0` violations)
- **Verified planted operational scenarios:**
  - `SC-01` (*UrbanSutra Slim M/L*): `30.06% → 54.79%` return rate (`z = 12.539, p < 0.0001`)
  - `SC-02` (*WH-MUM + SwiftRoute*): `26.52% (0.37d avg delay) → 46.85% (3.51d avg delay)` (`z = 15.428, p < 0.0001`)
  - `SC-05` (*Mitti & Co.* Kitagawa): `+4.89 pp` COD order-mix shift alongside `+8.42 pp` concurrent Q4 promo/delay rate change

### Return Risk ML — Chronological Holdout (`docs/MODEL_CARD.md`)

| Model | ROC-AUC | PR-AUC | Brier Score (Raw → Calibrated) |
| :--- | ---: | ---: | :---: |
| Logistic Regression | 0.6372 | 0.4659 | 0.2596 → 0.2156 |
| Decision Tree | 0.6224 | 0.4422 | 0.2559 → 0.2192 |
| **Random Forest (Champion)** | **0.6384** | **0.4684** | **0.2456 → 0.2167** |
| XGBoost | 0.6025 | 0.4317 | 0.2611 → 0.2229 |

*Models are evaluated on a strict chronological holdout split without post-order features. Scores reflect realistic noisy e-commerce signal rather than synthetic overfitting.*

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, Recharts, React Three Fiber / Three.js, Framer Motion, Zod, Lucide Icons |
| **Backend** | Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, `psycopg` 3 |
| **Data & ML** | Pandas, NumPy, SciPy, Scikit-learn, XGBoost, SHAP, Isolation Forest, TF-IDF |
| **Security** | PBKDF2-HMAC-SHA256 (`210,000` iterations), HS256 JWT, 6-role RBAC, immutable `audit_logs`, security headers, rate limiting, read-only SQL allowlist |
| **Quality & CI** | Pytest (`47/47`), Ruff (`69/69`), ESLint, Prettier, TypeScript (`tsc --noEmit`), GitHub Actions |
| **Deployment** | Docker, Render blueprint (`render.yaml`), Vercel (`frontend/vercel.json`) |

---

## Repository Structure

```text
FitGuard-AI/
├── backend/
│   ├── app/
│   │   ├── agents/          # Read-only SQL guard & analyst copilot tools
│   │   ├── analytics/       # Dashboard SQL, RCA, Kitagawa, anomaly, NLP & cost engines
│   │   ├── api/v1/          # Versioned REST routers (health, auth, imports, modules)
│   │   ├── core/            # Security, JWT, RBAC, middleware, audit logging
│   │   ├── ml/              # Leakage-free feature pipeline, training, SHAP & fit engine
│   │   ├── models/          # 20 normalized SQLAlchemy 2.0 tables
│   │   └── services/        # Smart CSV importer & validation layer
│   ├── scripts/             # Extra fictional brands seed & helper scripts
│   └── tests/               # 47 automated API, SQL, ML, NLP, RBAC & importer tests
├── frontend/
│   └── src/
│       ├── app/             # Next.js App Router public & /app routes (26 total)
│       ├── components/      # Modular SaaS UI, 3D stages, CustomSelect, widgets
│       └── lib/             # Typed API clients & auth header helpers
├── database/                # Portable analytical SQL views & BI case-study queries
├── docs/                    # Architecture, KPI dictionary, model card, screenshots
├── reports/                 # Reproducible data quality, ML & NLP evaluation reports
├── render.yaml              # Free-tier Docker backend blueprint
└── docker-compose.yml       # Local multi-service container setup
```

---

## Quick Start

### Prerequisites
- Python `3.11+` (`uv` recommended)
- Node.js `20+` and `npm`

### 1. Backend API (SQLite by default; set `DATABASE_URL` for PostgreSQL)

```powershell
cd backend
uv venv .venv
uv pip install --python .venv\Scripts\python.exe -e ".[dev]"
.\.venv\Scripts\alembic.exe upgrade head
cd ..
backend\.venv\Scripts\python.exe scripts\generate_and_seed.py --reset
backend\.venv\Scripts\python.exe scripts\apply_views.py
backend\.venv\Scripts\python.exe backend\scripts\seed_extra_brands.py
cd backend
.\.venv\Scripts\python.exe -m app.ml.train
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Frontend App

```powershell
cd frontend
npm install
npm run dev
```

- Web App: `http://localhost:3000`
- Executive Dashboard: `http://localhost:3000/app`
- Guided Demo (no login required): `http://localhost:3000/app/demo`
- Interactive OpenAPI Docs: `http://localhost:8000/docs`

### 3. Verification Commands

```powershell
# Backend lint, formatting & tests
cd backend
.\.venv\Scripts\ruff.exe check app tests
.\.venv\Scripts\ruff.exe format --check app tests
.\.venv\Scripts\pytest.exe

# Frontend lint, formatting, types & production build
cd frontend
npm run lint
npm run format:check
npm run typecheck
npm run build
```

---

## Security & Demo Access Model

| Operation | Demo Mode (Signed Out) | Authenticated Roles |
| :--- | :---: | :--- |
| Dashboard, RCA, ML Risk, Fit, NLP, Simulator, Copilot, Reports, Guided Demo | Read-only | All roles |
| Create / update action items (`/api/v1/actions`) | `401` Blocked | All 6 authenticated roles |
| Run alert scan / update alert status (`/api/v1/alerts/*`) | `401` Blocked | `admin`, `business_analyst`, `supply_chain_manager` |
| Edit cost assumptions (`/api/v1/costs/assumptions`) | `401` Blocked | `admin`, `business_analyst`, `supply_chain_manager` |
| Upload CSV / load sample brands (`/api/v1/import/*`) | `401` Blocked | `admin`, `business_analyst`, `brand_manager`, `product_manager` |

---

## Deployment

Production deployment blueprints are prepared for a hybrid free-tier setup (**Vercel** for Next.js + **Render Docker** for FastAPI, with optional managed **PostgreSQL** via Neon or Supabase). Step-by-step instructions live in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Limitations & Transparency

- **Synthetic demonstration data:** Metrics, brands, and customer reviews do not belong to any real retailer; public datasets are documented separately.
- **Conceptual CDN embed:** The storefront `<script>` snippet on `/app/fit-recommendation` illustrates the proposed PDP integration calling `POST /api/v1/fit/recommend`; no third-party CDN domain is provisioned.
- **Ephemeral dev JWT secret:** Set `JWT_SECRET_KEY` explicitly in production environments so tokens persist across server restarts.
- **Observational attribution:** Root cause analysis reports statistical associations and excess returns relative to baseline; true causal claims require controlled A/B experiments.

---

## Documentation

- [Deployment Guide](docs/DEPLOYMENT.md)
- [KPI Dictionary](docs/KPI_DICTIONARY.md)
- [Dataset Inventory & Licenses](docs/DATASET_INVENTORY.md)
- [ML Model Card](docs/MODEL_CARD.md)
- [Interview & Resume Guide](docs/INTERVIEW_GUIDE.md)
- [Synthetic Scenarios](docs/SYNTHETIC_SCENARIOS.md)

## License

Released under the [MIT License](LICENSE).
