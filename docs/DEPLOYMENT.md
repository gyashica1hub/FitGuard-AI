# FitGuard AI — Free-Tier Hybrid Deployment Guide (Vercel + Render)

> **Why Hybrid?** Next.js runs natively on **Vercel** (single public URL for recruiters), while Python + FastAPI + `scikit-learn` + `xgboost` + `shap` exceed Vercel serverless bundle limits. Hosting FastAPI as a Docker web service on **Render** (free tier) keeps both platforms clean, fast, and free.

*(Nothing has been auto-provisioned or charged—follow these steps whenever you're ready to publish live.)*

---

## Step 1: Deploy Backend API on Render (Free Tier)
1. Go to https://dashboard.render.com and sign in with GitHub.
2. Click **New → Blueprint** and select **`gyashica1hub/FitGuard-AI`**.
3. Render automatically reads [render.yaml](../render.yaml), builds [backend/Dockerfile](../backend/Dockerfile), auto-generates `JWT_SECRET_KEY`, and runs [backend/start.sh](../backend/start.sh) on first boot:
   - Migrates schema (`alembic upgrade head`)
   - Seeds the deterministic 60,000-order dataset (idempotent)
   - Applies SQL analytical views (`database/views.sql`)
   - Trains & caches the return risk ML bundle (`Random Forest + Platt + SHAP`)
4. Copy your live backend URL: `https://<your-service>.onrender.com`.
5. Probe `https://<your-service>.onrender.com/api/v1/health` → expect `"status": "ok"`.

> **Free-Tier Note:** Render free web services sleep after ~15 minutes of inactivity and take ~30–50s to wake on the first request.

### Optional: Persistent PostgreSQL (Neon or Supabase Free Tier)
To replace ephemeral SQLite on Render restarts:
1. Create a free PostgreSQL database on **Neon** (https://neon.tech) or **Supabase** (https://supabase.com).
2. Add `DATABASE_URL=postgresql+psycopg://<user>:<pass>@<host>/<db>?sslmode=require` in Render's **Environment** tab and redeploy.

---

## Step 2: Deploy Frontend on Vercel (Free Hobby Tier)
1. Go to https://vercel.com/new and import **`gyashica1hub/FitGuard-AI`**.
2. Set **Root Directory** to `frontend`.
3. Add **Environment Variable**:
   - `NEXT_PUBLIC_API_BASE_URL` = `https://<your-service>.onrender.com/api/v1`
   - `NEXT_PUBLIC_DEMO_MODE_ENABLED` = `true`
4. Click **Deploy** and copy your live public URL: `https://<your-app>.vercel.app`.

---

## Step 3: Lock CORS on Render
Back in Render → **Environment**, set:
- `CORS_ORIGINS` = `https://<your-app>.vercel.app,http://localhost:3000`

Save and allow Render to redeploy.

---

## Step 4: Live Smoke-Test Checklist
- [ ] `https://<your-service>.onrender.com/api/v1/health` returns `200` + `"status": "ok"`
- [ ] `https://<your-app>.vercel.app/` loads 3D hero & Pink-Orange aurora beams
- [ ] `https://<your-app>.vercel.app/app/demo` walks cleanly through all 8 live steps
- [ ] `https://<your-app>.vercel.app/app` loads Executive KPIs & filters
- [ ] `https://<your-app>.vercel.app/app/risk-prediction` returns calibrated score + SHAP
- [ ] `https://<your-app>.vercel.app/app/fit-recommendation` renders 3D Fit Envelope
- [ ] `https://<your-app>.vercel.app/app/copilot` blocks `SELECT * FROM users` with `400`
