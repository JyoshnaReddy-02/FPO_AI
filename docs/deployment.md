# FPO AI: Production Deployment Guide

## 1. Overview
FPO AI is designed as a cloud-native, two-tier decoupled system with offline ML model caching:
* **Backend**: FastAPI (Python 3.12), Scikit-learn, SHAP, Supabase Client Adapter.
* **Frontend**: React (Vite 8), Tailwind CSS, Lucide Icons, i18next (English, Tamil, Hindi), Web Speech TTS.
* **Database**: Supabase PostgreSQL with Row Level Security (RLS) and dual-mode development emulation.

---

## 2. Environment Configuration
Create a `.env` file based on `.env.example`:
```env
APP_NAME="FPO AI Decision Support Platform"
APP_ENV="production"
PORT=8000
DEBUG=False

# Supabase Production Credentials
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_ANON_KEY="your-anon-public-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# CORS Configuration
ALLOWED_ORIGINS="https://your-domain.vercel.app,http://localhost:5173"
```

---

## 3. Database Initialization (Supabase)
Run the migration scripts in sequential order inside the Supabase SQL Editor:
1. `supabase/migrations/01_schema.sql` (Tables, Foreign Keys, Check Constraints, Indexes)
2. `supabase/migrations/02_rls_policies.sql` (Multi-tenant Row Level Security policies)
3. `supabase/migrations/03_seed_data.sql` (Crop benchmarks, district profiles, initial users)

---

## 4. Containerized Deployment (Docker & Compose)

### Single Command Launch
```bash
docker compose up --build -d
```
* Backend API: `http://localhost:8000/docs`
* Web Interface: `http://localhost:80/`

### Individual Backend Docker Build
```bash
docker build -t fpo-ai-backend -f backend/Dockerfile .
docker run -p 8000:8000 --env-file .env fpo-ai-backend
```

---

## 5. Cloud Platform Deployments

### A. FastAPI Backend on Render / Railway
1. **Repository Root**: Select `backend` as root directory.
2. **Build Command**: `pip install -r requirements.txt`
3. **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. **Environment Variables**: Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ALLOWED_ORIGINS`.

### B. React Frontend on Vercel
1. Import repository on [Vercel](https://vercel.com).
2. Framework Preset: **Vite**.
3. Root Directory: `frontend`.
4. Build Command: `npm run build`.
5. Output Directory: `dist`.
6. Environment Variables:
   * `VITE_API_URL`: URL of the deployed FastAPI backend (e.g. `https://fpo-ai-api.onrender.com/api/v1`).

---

## 6. Pre-Flight Verification Checklist
* [x] **Zero Temporal Leakage**: All models validated with time-aware partitions ($2021–2023$ holdout).
* [x] **No XGBoost Assumption**: Ridge champion ($0.4793$ RMSE) confirmed superior out-of-sample.
* [x] **Transparent Demand Labeling**: Labeled strictly as *"Estimated Demand (HCES 2023–24)"*.
* [x] **Risk Triad**: Correctly categorizes *"Potential Surplus Risk / Balanced / Shortage Risk"*.
* [x] **Game-Theoretic SHAP**: Local additive waterfall attributions with English, Tamil, and Hindi translations.
* [x] **38 Automated Tests Passing**: Health, data pipeline, preprocessor, ML baselines, experiments, XAI, prediction API, marketplace, admin telemetry, and security validation.
