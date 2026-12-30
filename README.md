# FitGuard AI

> **Predict Returns. Understand Customers. Prevent Losses.**

**FitGuard AI** is an original, full-stack AI decision-support SaaS platform designed for fashion e-commerce operations (addressing return challenges common to Myntra, AJIO, Flipkart, Amazon Fashion, Meesho, and Nykaa).

Instead of stopping at passive charts, FitGuard AI executes a **closed-loop decision workflow**:

**What is happening? → Why is it happening? → What is likely next? → What should we do? → Did it work?**

> **Data Transparency Note:** Demo metrics and fictional brands (`UrbanSutra`, `Kaya Thread`, `Deccan Drape`, `Mitti & Co.`, `Aarohi Ethnic`, `StridePulse`, etc.) come from a **seed-reproducible synthetic demonstration dataset** (`data_source = 'synthetic'`, `61,800` orders across `12` fictional brands), never real company data. Custom retailer CSV uploads are isolated cleanly via `data_source = 'user_upload'`. Audited public reference datasets are documented separately in [docs/DATASET_INVENTORY.md](docs/DATASET_INVENTORY.md).

---

## Product Screenshots

### Landing Hero — Interactive 3D Glass Parcel & Aurora Stage
![FitGuard AI Landing Hero](docs/screenshots/01-landing-hero.png)

### Executive Intelligence Dashboard (SQL-Verified KPIs, 11 Filters & Channel Breakdown)
![Executive Intelligence Dashboard](docs/screenshots/02-executive-dashboard.png)

### AI Size & Fit Recommendation — 3D Fit Envelope & Embeddable Storefront Widget
![AI Size & Fit Recommendation](docs/screenshots/03-fit-recommendation.png)

### Root Cause Analysis Engine — Wilson 95% CIs, Pareto Loss & Evidence Drill-Down
![Root Cause Analysis Engine](docs/screenshots/04-root-cause-analysis.png)

### Grounded AI Business Analyst Copilot (Read-Only SQL Guard & Deterministic Tools)
![AI Business Analyst Copilot](docs/screenshots/05-ai-copilot.png)

### Custom Brand & Smart CSV Importer (Column Mapper, 1-Click Sample & Export Channels)
![Custom Brand & CSV Importer](docs/screenshots/06-data-import.png)

### Zero-Flash 3D Logo Analysis Preloader (Light & Dark Mode Aware)
![FitGuard AI 3D Preloader](docs/screenshots/00-preloader-3d.png)

---

## Core Modules (All Built & Integrated)

| # | Module | Route | Highlights |
| :---: | :--- | :--- | :--- |
| 1 | **Executive Intelligence Dashboard** | `/app` | SQL-reconciled KPIs, PoP deltas, **11 filters (incl. Channel)**, Recharts trends & risky SKUs |
| 2 | **Return Risk Prediction & XAI** | `/app/risk-prediction` & `/app/model-performance` | Chronological holdout, zero leakage, Platt calibration, SHAP explanations |
| 3 | **AI Size & Fit Recommendation** | `/app/fit-recommendation` | Brand size charts, empirical feedback skew, cold-start fallback, **3D Fit Envelope + Storefront Widget** |
| 4 | **Root Cause Analysis Engine** *(Flagship)* | `/app/root-cause-analysis` | Wilson 95% CIs, z-tests, Pareto excess loss, **Kitagawa mix-vs-rate decomposition** |
| 5 | **Customer Review Intelligence (NLP)** | `/app/customer-feedback` | 10-aspect breakdown, TF-IDF keywords, Q4 spike detector, live text classifier |
| 6 | **Return Cost Analytics** | `/app/cost-analytics` | Zero double-counting unit economics, `actual` vs. `estimated`, editable RBAC-guarded assumptions |
| 7 | **What-If Scenario Simulator** | `/app/scenario-simulator` | 6 levers, Conservative / Expected / Optimistic ROI bands |
| 8 | **Anomaly Detection & Smart Alerts** | `/app/alerts` | Rolling Z-Score vs. IQR vs. Isolation Forest benchmark, RBAC-guarded alert lifecycle |
| 9 | **Business Action Tracker** | `/app/action-tracker` | 6-status ownership workflow with pre- vs. post-intervention `pp` deltas & audit logs |
| 10 | **AI Business Analyst Copilot** | `/app/copilot` | Hardened read-only SQL guard, 7 DB-backed tools, SQL Safety Sandbox, optional Groq LLM |
| 11 | **Custom Brand & Smart CSV Importer** | `/app/data-import` | Smart column mapper, 1-click sample loader, marketplace export tagging (`user_upload`) |
| 12 | **Reports & Boardroom Brief** | `/app/reports` | One-click CSV exports (Brand, Risky SKU, Channel) & printable PDF executive brief |
| — | **Guided Recruiter Demo (3 min)** | `/app/demo` | Unauthenticated **read-only** 8-step interactive story chaining live APIs |

Additional routes: `/` (3D Glass Parcel hero + zero-flash theme init + 3D analysis preloader), `/features`, `/how-it-works`, `/case-study`, `/about`, `/login`, `/signup`, `/system`, `/app/settings`.

---

## System Architecture

```mermaid
flowchart LR
    U["Users & Recruiters"] --> NEXT["Next.js 15 + TypeScript<br/>(Vercel · 26 Routes · R3F 3D)"]
    NEXT -->|HTTPS + REST| API["FastAPI Modular Monolith<br/>(Render Docker · PBKDF2/JWT RBAC)"]
    API --> ANA["Analytics Engine<br/>(Dashboard, RCA, Kitagawa, Costs, Simulator)"]
    API --> ML["ML & Fit Engine<br/>(Random Forest, Platt, SHAP, Fit Rules, NLP)"]
    API --> COP["AI Copilot<br/>(Read-Only SQL Guard + 7 Tools)"]
    ANA --> DB["SQLAlchemy 2.0 + Alembic<br/>(20 Tables · 4 Views · SQLite Dev / Postgres Prod)"]
    ML --> DB
    COP -->|SELECT Only| DB
```

---

## Measured Results (Honest, Reproducible)

### Dataset Footprint (`reports/data_quality_report.md`)
- **60,000 orders** (`57,536` delivered · `2,464` cancelled) · `2025-07-02 → 2026-12-28`
- **75,486 delivered items** · **21,127 returns** (`27.99%`) · **28,287 linked reviews**
- **All 7 automated integrity checks:** `0` violations
- **Verified planted signals:**
  - `SC-01` (*UrbanSutra Slim M/L*): `30.06% → 54.79%` (`z = 12.539, p < 0.0001`)
  - `SC-02` (*WH-MUM + SwiftRoute*): `26.52% (0.37d delay) → 46.85% (3.51d delay)` (`z = 15.428, p < 0.0001`)
  - `SC-05` (*Mitti & Co.* Kitagawa): `+4.89 pp` COD mix shift + `+8.42 pp` concurrent Q4 promo/delay rate change

### Return Risk ML — Chronological Holdout (`docs/MODEL_CARD.md`)
| Model | ROC-AUC | PR-AUC | Brier (Raw → Cal) |
| :--- | ---: | ---: | :---: |
| Logistic Regression | 0.6372 | 0.4659 | 0.2596 → 0.2156 |
| Decision Tree | 0.6224 | 0.4422 | 0.2559 → 0.2192 |
| **Random Forest *(Champion)*** | **0.6384** | **0.4684** | **0.2456 → 0.2167** |
| XGBoost | 0.6025 | 0.4317 | 0.2611 → 0.2229 |

---

## Tech Stack
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, Framer Motion, Three.js / React Three Fiber v9, Recharts, Zod, Lucide Icons
- **Backend:** Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, `psycopg` 3
- **ML / Stats / NLP:** Pandas, NumPy, SciPy, Scikit-learn, XGBoost, SHAP, Isolation Forest, TF-IDF
- **Security:** PBKDF2-HMAC-SHA256 (`210k` iter), HS256 JWT, 6-role RBAC (read-only Demo Mode, auth-enforced writes), immutable `audit_logs`, rate limiter, security headers, read-only SQL allowlist validator
- **Quality & CI:** Pytest (**46/46 passing**), Ruff (**69/69 clean**), ESLint, Prettier, TypeScript, GitHub Actions

---

## Quick Start (Local)

```powershell
# 1. Backend setup (zero-setup SQLite default; set DATABASE_URL in .env for PostgreSQL)
cd backend
uv venv .venv
uv pip install --python .venv\Scripts\python.exe -e ".[dev]"
.\.venv\Scripts\alembic.exe upgrade head
cd ..
backend\.venv\Scripts\python.exe scripts\generate_and_seed.py --reset
backend\.venv\Scripts\python.exe scripts\apply_views.py
cd backend
.\.venv\Scripts\python.exe -m app.ml.train
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

```powershell
# 2. Frontend setup (new terminal)
cd frontend
npm install
npm run dev
```
- Web App: `http://localhost:3000`
- Guided Demo: `http://localhost:3000/app/demo`
- Swagger API Docs: `http://localhost:8000/docs`

### Run All Checks
```powershell
# Backend
cd backend; .\.venv\Scripts\ruff.exe check app tests; .\.venv\Scripts\ruff.exe format --check app tests; .\.venv\Scripts\pytest.exe

# Frontend
cd frontend; npm run lint; npm run format:check; npm run typecheck; npm run build
```

---

## Deployment (Free-Tier Hybrid)
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the turnkey **Render (`render.yaml`) + Vercel (`frontend/vercel.json`)** guide (plus optional Neon/Supabase PostgreSQL).

## Documentation Index
- [System Progress Tracker](docs/PROGRESS.md)
- [Dataset Inventory & License Audit](docs/DATASET_INVENTORY.md)
- [Planted Synthetic Scenarios](docs/SYNTHETIC_SCENARIOS.md)
- [Executive KPI Dictionary](docs/KPI_DICTIONARY.md)
- [ML Model Card](docs/MODEL_CARD.md)
- [Interview Guide & Resume Bullets](docs/INTERVIEW_GUIDE.md)
- [SQL Analytics Pack](database/analytics_queries.sql) & [BI Case Study](bi_case_study/README.md)

## Known Limitations
- Powered by reproducible synthetic data (`seed=42`) — metrics are **not** real retailer performance.
- Render free-tier web services sleep after ~15 minutes idle (~30–50s wake-up latency).
- Optional Groq LLM polish requires a server-side `GROQ_API_KEY`; deterministic grounded tools work with zero API key.

## License
MIT — see [LICENSE](LICENSE).
