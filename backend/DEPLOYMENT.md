# PayWise AI — Complete Local, Integration & Deployment Guide

This repository combines all three team components:
- **`frontend/`** (Member 2): React + Vite + Tailwind CSS UI
- **`backend/app/`** (Member 3): FastAPI server, SQLAlchemy/Alembic DB, PDF extraction, PO matching, exceptions, resolutions
- **`backend/agent/` & `backend/data/`** (Member 1): Modular AI Agent, Groq + Hindsight integration, BPI Challenge 2019 & DocILE dataset pipelines

---

## 1. Environment Configuration (Local Development)

Create `backend/.env` from `backend/.env.example`:

```powershell
cd backend
Copy-Item .env.example .env
```

Fill in your keys inside `backend/.env` (never commit `.env`):

```env
GROQ_API_KEY=gsk_your_key_here
GROQ_MODEL=llama-3.3-70b-versatile

HINDSIGHT_ENABLED=true
# Both https://api.hindsight.ai and https://api.hindsight.vectorize.io are active Hindsight Cloud endpoints
HINDSIGHT_BASE_URL=https://api.hindsight.ai
HINDSIGHT_API_KEY=hs_your_key_here

CORS_ORIGINS=http://localhost:5173
```

Create `frontend/.env` from `frontend/.env.example`:

```powershell
cd frontend
Copy-Item .env.example .env
# VITE_API_BASE_URL=http://localhost:8000
```

---

## 2. Running Locally (Full Stack)

### Terminal 1 — Backend (FastAPI)
```powershell
cd backend
pip install -r requirements-dev.txt  # includes runtime requirements.txt + pytest + ruff
alembic upgrade head
python -m scripts.seed_database --force
uvicorn app.main:app --reload --port 8000
```

### Terminal 2 — Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`, go to **Settings**, switch to **Live FastAPI Mode**, and click **Test GET /api/invoices**.

### Verify Live Health & Credentials
- Basic health check: `http://localhost:8000/health`
- Detailed subsystem health (DB + Groq + Hindsight): `http://localhost:8000/health/details?live=true`
- Swagger UI: `http://localhost:8000/docs`

---

## 3. Ingesting Real-World Datasets (Member 1)

### BPI Challenge 2019
1. Download from `https://data.4tu.nl/articles/dataset/BPI_Challenge_2019/12715853` into `sample_invoices/`.
2. Run idempotent ingestion into Hindsight (also seeds default AP policies `AP-401..403`):
   ```powershell
   cd backend
   python -m data.hindsight_ingestion ../sample_invoices/BPI_Challenge_2019.csv --max-records 5000 --target-mode both --seed-policies
   ```

### DocILE
1. Request access at `https://docile.rossum.ai/` and download annotations into `sample_invoices/docile/`.
2. Load and normalize documents via `data.load_docile_annotations()` + `data.normalize_docile_document()`.

---

## 4. Production Deployment (Render + Vercel)

### A. Deploy Backend on Render
1. Push your merged branch to GitHub (`main`).
2. In [Render](https://render.com/), choose **New → Blueprint** and select this repository (uses root [`render.yaml`](../render.yaml) and [`backend/Dockerfile`](./Dockerfile)).
3. Fill in the prompted secret environment variables:
   - `PAYWISE_API_KEY` (required when `APP_ENV=production`; browser-held API keys are not truly secret—use proper user auth for real multi-user deployments)
   - `GROQ_API_KEY`
   - `HINDSIGHT_API_KEY`
   - `CORS_ORIGINS` (set to your Vercel frontend URL, e.g. `https://paywise-ai.vercel.app`)
4. *Database note:* `render.yaml` defaults to a persistent disk (`/var/data/paywise.db`, uploads in `/var/data/uploads`) so it does not shadow the Python package at `/app/data/`. If you attach a Render PostgreSQL database instead, set `DATABASE_URL` to your Postgres connection string (`database.py` and `alembic/env.py` automatically normalize `postgres://` and `postgresql://` to `postgresql+psycopg://`).
   > **Free-tier note:** Render free-tier web services do not support persistent disks and sleep after inactivity. Use Render Starter plan for the `/var/data` disk, or switch `DATABASE_URL` to external PostgreSQL (e.g., Supabase/Neon) on free tier.

### B. Deploy Frontend on Vercel
1. In [Vercel](https://vercel.com/), import the GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL=https://your-render-backend.onrender.com`
4. Deploy (`frontend/vercel.json` handles React Router SPA rewrites automatically).

### C. Post-Deploy Verification
1. Visit `https://your-render-backend.onrender.com/health/details?live=true` and confirm `application`, `database`, `groq`, and `hindsight` are all `healthy`.
2. Update `CORS_ORIGINS` on Render to match your exact Vercel production URL (`https://...vercel.app`).
3. Open your Vercel URL, switch to **Live FastAPI Mode** in Settings, upload a PDF from `backend/scripts/sample_pdfs/`, run **AI Analysis**, submit a **Reviewer Decision**, and re-test a second invoice for the same vendor to prove Hindsight memory influence live.
