#!/usr/bin/env bash
set -euo pipefail

cd /app/backend

echo "[FitGuard AI] Running Alembic database migrations..."
alembic upgrade head

echo "[FitGuard AI] Ensuring deterministic synthetic dataset is seeded..."
python /app/scripts/generate_and_seed.py --no-csv

echo "[FitGuard AI] Ensuring expanded 12-brand catalog is seeded..."
python /app/backend/scripts/seed_extra_brands.py

echo "[FitGuard AI] Applying analytical SQL views..."
python /app/scripts/apply_views.py

if [ ! -f /app/experiments/artifacts/return_risk_bundle.joblib ]; then
  echo "[FitGuard AI] Training return risk ML bundle (first boot only)..."
  python -m app.ml.train
fi

echo "[FitGuard AI] Starting FastAPI server on port ${PORT:-8000}..."
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
