#!/usr/bin/env bash
set -euo pipefail

cd /app/backend

echo "[FitGuard AI] Running Alembic database migrations..."
alembic upgrade head

# Run first-time seeding, views, and ML training in the background so uvicorn binds
# to $PORT immediately and never hits Render's 5-minute port scan timeout.
(
  echo "[FitGuard AI Bootstrap] Checking synthetic base dataset..."
  python /app/scripts/generate_and_seed.py --no-csv

  echo "[FitGuard AI Bootstrap] Applying analytical SQL views..."
  python /app/scripts/apply_views.py

  echo "[FitGuard AI Bootstrap] Ensuring expanded 12-brand catalog is seeded..."
  python /app/backend/scripts/seed_extra_brands.py

  if [ ! -f /app/experiments/artifacts/return_risk_bundle.joblib ]; then
    echo "[FitGuard AI Bootstrap] Training return risk ML bundle..."
    python -m app.ml.train
  fi

  echo "[FitGuard AI Bootstrap] Complete — FitGuard AI data & ML are ready!"
) 2>&1 &

echo "[FitGuard AI] Starting FastAPI server on port ${PORT:-8000}..."
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
