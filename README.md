# FPO AI: Explainable AI Agricultural Decision Support & Marketplace

FPO AI is a research-grade, full-stack, explainable AI platform designed for Farmer Producer Organizations (FPOs), individual farmers, agricultural researchers, and institutional crop buyers.

## Key Capabilities
- **Crop-Yield Prediction**: High-precision regression predicting yield in **tonnes/hectare** across Indian agro-climatic zones, seasons, and soil-weather conditions.
- **Production Estimation**: Transparent calculation of `Predicted Production = Predicted Yield × Cultivated Area`.
- **Demand Estimation**: Rigorous methodology combining per-capita consumption (HCES 2023–24) and demographic benchmarks, clearly designated as **"Estimated Demand"**.
- **Risk Assessment**: Dynamic categorization into **Potential Surplus Risk**, **Balanced**, or **Shortage Risk**.
- **Explainability (XAI)**: SHAP-based global feature attribution and local waterfall/force breakdowns translated into actionable, farmer-friendly natural language recommendations.
- **Agricultural Marketplace**: B2B agricultural trading layer connecting FPOs/farmers directly with buyers (crop listings, purchase inquiries, order fulfillment tracking).
- **Multilingual Support**: First-class internationalization (`en`, `ta`, `hi`) designed for mobile-first rural accessibility.

## Technology Stack
- **Backend**: Python 3.12, FastAPI, Pydantic v2, Uvicorn, Supabase Python Client
- **Machine Learning & XAI**: Scikit-learn, XGBoost, SHAP, Pandas, NumPy, Joblib
- **Frontend**: React, Vite, Tailwind CSS, Lucide Icons, Recharts, i18next
- **Database & Auth**: Supabase PostgreSQL with Row Level Security (RLS) & RBAC
- **Testing**: Pytest, Vitest

## Repository Layout
```
D:\FPO_AI\
├── backend/               # FastAPI backend & test suites
│   ├── app/
│   │   ├── api/v1/        # Versioned API routers
│   │   ├── core/          # Settings, security, configs
│   │   ├── ml/            # Preprocessors, inference, SHAP explainers
│   │   ├── models/        # Domain entities
│   │   ├── schemas/       # Pydantic schemas
│   │   └── services/      # Business logic & Supabase client
│   └── tests/             # Backend unit & integration tests
├── frontend/              # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── i18n/          # Multilingual locales (en, ta, hi)
│   │   └── pages/         # Farmer, Buyer, Admin views
├── data/
│   ├── raw/               # Immutable raw government datasets
│   ├── processed/         # Cleaned, validated, temporal-aligned data
│   └── metadata/          # Provenance, schemas, data dictionary
├── models/
│   ├── v1/                # Experimented baseline artifacts
│   ├── v2/                # Feature-augmented models
│   └── latest/            # Production model checkpoint
├── research_outputs/      # Empirical experiment results, SHAP plots, metrics
├── docs/                  # Architecture, database schema, ML methodology
└── notebooks/             # Exploratory analysis & validation notebooks
```

## Quick Start
### 1. Backend Environment Setup
```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\activate
pip install -r backend/requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
