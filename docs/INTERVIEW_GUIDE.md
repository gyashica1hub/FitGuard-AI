# FitGuard AI — Interview Preparation Guide & Resume Pack

## 1. 30-Second Elevator Pitch
> *"FitGuard AI is an original full-stack AI decision-support SaaS I engineered to help fashion e-commerce teams reduce avoidable returns. Rather than stopping at a passive dashboard, it runs a closed loop across 10 modules—SQL-reconciled KPIs, Kitagawa root cause analysis, calibrated leakage-free ML with SHAP, empirical size/fit recommendations with a 3D fit envelope, aspect NLP, zero double-counting unit economics, a 3-scenario ROI simulator, an action tracker, and a SQL-guarded AI Copilot—verified with 41 automated tests on a reproducible 60,000-order dataset."*

## 2. Key Engineering Decisions & Real Bugs Solved (Great Interview Stories!)
1. **Why a Modular Monolith (FastAPI) over Microservices?**  
   For ~60k–100k orders, splitting into microservices/Kafka/Kubernetes adds latency and operational complexity with zero analytical gain. Clean domain packages (`analytics/`, `ml/`, `agents/`, `api/v1/`) give clear boundaries and effortless single-container deployment.
2. **Why Hybrid Vercel + Render instead of Vercel Python Serverless?**  
   `pandas + numpy + scipy + scikit-learn + xgboost + shap` exceed Vercel's ~250 MB serverless bundle limit and suffer cold-start timeouts. Hosting Next.js on Vercel and Dockerized FastAPI on Render keeps the UX fast on one public frontend URL.
3. **Why Random Forest Beat XGBoost on Holdout?**  
   Because Q4 2026 introduced real distribution shift (`25.56%` train → `34.32%` holdout from new anomalies `SC-01`/`SC-02`). Regularized `Random Forest` (`PR-AUC 0.4684`, `ROC-AUC 0.6384`) generalized better than deeper `XGBoost` (`PR-AUC 0.4317`).
4. **Honest Kitagawa Decomposition Discovery (`SC-05` Mitti & Co.):**  
   Our own Pytest caught an overly simplistic assumption! We initially expected COD mix shift to dominate 100%, but Kitagawa proved **both** `+4.89 pp` from COD mix shift **and** `+8.42 pp` from concurrent Q4 festival/discount/WH-MUM delays drove the spike. We kept the exact math and corrected the narrative!
5. **Preventing Target Leakage in Historical Return Rates:**  
   We used **strictly day-lagged expanding priors** (flushing daily outcomes only *after* scoring every item from that day), banned 22 post-order columns, and asserted `train.max_date < val.min_date < test.min_date` in tests.
6. **Zero Double-Counting Return Economics:**  
   Junior projects mistakenly add `refunds + lost COGS`. We separate **refunds** strictly as a cash top-line offset and define **Net Economic Loss** = `(COGS − recovery_value) + fwd_shipping + packaging + reverse_shipping + processing + restocking`.
7. **Windows DB Timeout Catch:**  
   Detected `psycopg` took `4.04s` when Postgres was offline on Windows (IPv6 `::1` + IPv4 `127.0.0.1` fallback). Reduced health probe `connect_timeout` to `1s` and tuned frontend client timeout to `8s`.
8. **Hardened Read-Only Copilot SQL Guard:**  
   Blocks DDL/DML (`DROP`, `DELETE`, `UPDATE`, `INSERT`, `UNION`), comments, stacked `;`, and restricted tables (`users`, `audit_logs`, `customer_measurements`), strictly allowlisting 3 read-only views with `LIMIT ≤ 100`.
9. **CI Reproducibility Fix:**  
   Caught that GitHub Actions failed because `.db` and `.joblib` are gitignored. Updated `.github/workflows/ci.yml` to run migrations, deterministic seeding, SQL views, and ML training automatically before `pytest`.

## 3. Ready-to-Use Resume Bullets
- **Architected & built FitGuard AI**, a full-stack fashion e-commerce return-prevention SaaS (Next.js 15, React 19, TypeScript, Three.js/R3F, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL/SQLite) spanning **25 routes, 20 normalized tables, and 10 integrated analytics/AI modules**.
- **Engineered a leakage-free ML pipeline** (chronological 70/15/15 split, day-lagged Bayesian priors, 22 banned post-order columns) comparing Logistic Regression, Decision Tree, Random Forest (**champion PR-AUC `0.4684`, ROC-AUC `0.6384`**), and XGBoost with **Platt recalibration** (`Brier 0.2456 → 0.2167`) and live per-order **SHAP** attributions.
- **Built a statistical Root Cause Analysis engine** implementing Wilson 95% confidence intervals, two-proportion z-tests (`n ≥ 30` guardrails), Pareto excess-loss ranking, and **Kitagawa mix-vs-rate decomposition** — isolating planted sizing drift (`30.06% → 54.79%, z = 12.54`) and carrier delays (`26.52% → 46.85%, z = 15.43`).
- **Delivered a SQL-guarded AI Analyst Copilot**, **size & fit engine with 3D fit envelope**, **CPU-safe TF-IDF review NLP**, **zero double-counting unit-economics simulator**, and **PBKDF2/HS256 JWT 6-role RBAC**, backed by **41 passing Pytest checks**, Ruff, ESLint, TypeScript, and GitHub Actions CI.
