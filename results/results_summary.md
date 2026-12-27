# FPO Intelligence Hub – Machine Learning Evaluation & Research Results Report

**Generated Date:** 2026-12-26  
**Evaluation Script:** `scripts/evaluate_models.py` (reproducible standalone pipeline)  
**Primary Protocol:** Evaluation B – Rolling One-Year-Ahead Conditional Prediction Evaluation, Leakage-Free Training (`Train: 2006–2018`, `Val: 2019–2020`, `Test: 2021–2023`; uses realized prior-year yield lags and realized current-season weather/area)  
**Python Environment:** `D:\FPO_AI\.venv` (Python 3.12.8, scikit-learn 1.9.1, XGBoost 3.4.1, SHAP 0.49.1, Pandas 3.0.6, NumPy 2.5.3, Matplotlib 3.11.2, Seaborn 0.13.2)

---

## 1. Project Overview & Scope Audit

The **FPO Intelligence Hub (FPO AI)** is a full-stack agricultural decision-support and B2B marketplace platform built with FastAPI (backend), React 19 + Vite (frontend), and a Scikit-learn / XGBoost / SHAP machine learning pipeline.

An audit of the existing implementation established the exact scope of machine learning tasks present in the codebase:

| Expected Task | Actual Status in Existing Codebase | Target & Unit | Evaluated Here? |
| :--- | :--- | :--- | :---: |
| **Crop Yield Prediction** | **Implemented (ML Regression)** | `yield_tonnes_per_ha` (metric tonnes/ha) | **Yes** |
| **Crop Supply / Production Prediction** | **Derived formula** (`Predicted Yield × Cultivated Area`) | `production_tonnes` (metric tonnes) | **Yes (labeled derived)** |
| **Crop Demand Prediction** | **Rule-based only** (`area_ha × crop_demand_rate` in API; `population × per_capita_kg` in CSV) — **not ML** | `estimated_demand_tonnes` (tonnes) | **No (not ML)** |
| **Crop Price Prediction** | **Not implemented** (no price dataset, no price model, no forecasting endpoint; prices exist only as manual marketplace listing values) | — | **No (not implemented)** |
| **Risk Categorization** | **Deterministic rule** (±15% threshold comparing derived production vs. estimated demand) — **not ML classification** | `Potential Surplus Risk` / `Balanced` / `Shortage Risk` | **No (not ML)** |

Accordingly, **no Crop Price Prediction models, ML Demand models, or classification metrics were fabricated**.

---

## 2. Dataset Description & Provenance Disclosure

All datasets reside in `data/raw/` and `data/processed/` and contain **0 missing values** and **0 duplicate rows**.

| Dataset File | Dimensions | Year Horizon | Key Variables | Units / Notes |
| :--- | :---: | :---: | :--- | :--- |
| `data/raw/ogd_crop_production.csv` | 2,052 × 9 | 2005–2023 (19 yrs) | `state`, `district`, `crop`, `season`, `crop_year`, `cultivated_area_ha`, `raw_production`, `reported_unit` | Area: ha; Prod: `Tonnes` (1,881 rows), `Bales_170kg` for Cotton (171 rows) |
| `data/raw/imd_weather_series.csv` | 855 × 9 | 2005–2023 (19 yrs) | `rainfall_mm`, `temp_max_c`, `temp_min_c`, `humidity_pct` | mm, °C, % |
| `data/raw/soil_health_card.csv` | 9 × 9 | Static | `soil_ph`, `soil_nitrogen`, `soil_phosphorus`, `soil_potassium`, `soil_oc_pct` | pH, kg/ha (N/P/K), % (OC) |
| `data/raw/hces_demand_benchmarks.csv` | 54 × 7 | Static | `district_population`, `annual_per_capita_consumption_kg` | 1.8M / 2.4M; 105 kg (Paddy), 18 kg (Maize), 8.5 kg (others) |
| `data/processed/crop_yield_processed.csv` | **2,052 × 22** | 2005–2023 (19 yrs) | Merged inputs + `production_tonnes`, `yield_tonnes_per_ha`, `hist_yield_lag_mean`, `hist_yield_lag_std` | **Target**: `yield_tonnes_per_ha` (0.2000–7.4584 t/ha, mean 2.9248, 0 zeros); `production_tonnes` (617.50–92,782.90 t, mean 23,280.48) |

> **Transparency Disclosure – Synthetic Data Origin:** Although `data/metadata/provenance.json` and `docs/data_sources.md` reference official public repositories (India OGD `data.gov.in`, IMD gridded data, Soil Health Card, and NSSO HCES 2023–24), inspecting `backend/app/ml/data_pipeline.py` confirms that all four raw CSVs are **synthetically generated** by `generate_authoritative_raw_datasets()` using `np.random.seed(42)`, hardcoded district soil tables, and analytical equations (including a linear technology trend term `0.025 × (year − 2005)` t/ha/year). Consequently, the empirical findings reported below evaluate model behavior on **public-schema-aligned simulated data**, not real-world official harvest observations.

- **Coverage:** 6 crops (`Paddy (Rice)`, `Maize (Corn)`, `Groundnut (Peanut)`, `Blackgram (Urad)`, `Greengram (Moong)`, `Cotton`), 9 districts across 3 states (Tamil Nadu, Andhra Pradesh, Karnataka), and 5 seasons (`Kharif`, `Rabi`, `Summer`, `Kuruvai`, `Samba`).

---

## 3. Data Preprocessing Methodology & Leakage Audit

### 3.1 Existing Pipeline Transformations
1. **Unit Standardization:** Cotton reported in 170 kg lint bales is converted via `production_tonnes = raw_production × 0.170`.
2. **Target Derivation:** `yield_tonnes_per_ha = production_tonnes / cultivated_area_ha`.
3. **Temporal Alignment & Joins:** Inner merges on `(state, district, crop_year, season)` with weather and on `(district)` with soil chemistry.
4. **Lagged Historical Yield Features:** For each `(district, crop, year t)`, `hist_yield_lag_mean` and `hist_yield_lag_std` aggregate prior yields in `[t − 3, t − 1]`.
5. **Encoding & Scaling (`preprocessor.py`):** `ColumnTransformer` applying `StandardScaler()` to numerical features and `OneHotEncoder(handle_unknown="ignore", sparse_output=False)` to categorical features (`state`, `district`, `crop`, `season`), fitted **strictly on the training partition** and applied to validation and test partitions. Total encoded dimensionality for Feature Group D is **35 features** (12 numerical + 23 one-hot).
6. **Temporal Variable Omission:** `crop_year` is used only for chronological splitting and lag construction; it is **not** passed as an input feature.

### 3.2 Confirmed Target Leakage in Year 2005
When no prior years existed (`crop_year == 2005`), the fallback in `backend/app/ml/data_pipeline.py` (lines 222–225) assigned:
```python
lag_means.append(round(float(row["yield_tonnes_per_ha"]), 3))
lag_stds.append(0.1)
```
Verification directly on `data/processed/crop_yield_processed.csv`:
- **Year 2005:** **108 / 108 rows (100%)** have `hist_yield_lag_mean == round(yield_tonnes_per_ha, 3)` — representing **7.1%** of the original 1,512-row training partition.
- **Years 2006–2023:** Only **2 / 1,944 rows (0.10%)** match by rounding coincidence.
- Step 6 ("Automated Temporal Leakage Verification") in `data_pipeline.py` is currently a no-op (`pass`) and always logs `leakage_passed: True`.

All original CSVs and saved model artifacts were left **completely untouched**. To address this rigorously, two isolated evaluations were run.

---

## 4. Machine Learning Models Evaluated

All five baseline models from `backend/app/ml/models_baseline.py` plus both tuned configurations from `backend/app/ml/experiments.py` were evaluated on the identical Group D feature set (`seed=42`):

| Model Name | Family | Key Hyperparameters | Role |
| :--- | :--- | :--- | :--- |
| **Linear Regression (Ridge)** | Regularized Linear | `alpha=1.0` | Primary Baseline |
| **Tuned Ridge** | Regularized Linear | Alpha selected on Val grid → Eval A: `alpha=0.01`, Eval B: `alpha=1.0` | Primary Tuned |
| **Random Forest** | Bagging Ensemble | `n_estimators=100, max_depth=12` | Primary Baseline |
| **XGBoost** | Gradient Boosted Trees | `n_estimators=100, max_depth=5, learning_rate=0.08` | Primary Baseline |
| **Tuned XGBoost** | Gradient Boosted Trees | `n_estimators=150, max_depth=4, learning_rate=0.06, subsample=0.85, colsample_bytree=0.85` | Primary Tuned |
| **Gradient Boosting** | Gradient Boosted Trees | `n_estimators=100, max_depth=5, learning_rate=0.08` | Additional Baseline |
| **Extra Trees** | Bagging Ensemble | `n_estimators=100, max_depth=12` | Additional Baseline |

*(Note: The codebase implements regularized Ridge Regression rather than unregularized OLS `LinearRegression`.)*

---

## 5. Prediction Targets

1. **Primary ML Task – Crop Yield Prediction:** Continuous regression predicting `yield_tonnes_per_ha` (tonnes/hectare).
2. **Derived Task – Crop Production / Supply Prediction:** Computed post-inference as `Predicted Production = Predicted Yield × Cultivated Area` (metric tonnes), evaluated against actual `production_tonnes`.

---

## 6. Training & Testing Methodology

Strict chronological partitioning prevents future-to-past leakage:

| Partition | Evaluation A (Original, Leaked 2005) | Evaluation B (Leakage-Free – **Primary**) | Role |
| :--- | :---: | :---: | :--- |
| **Train** | 2005–2018 (`n = 1,512`, 73.7%) | **2006–2018 (`n = 1,404`, 72.2%)** | Model fitting & scaler/encoder fitting |
| **Validation** | 2019–2020 (`n = 216`, 10.5%) | **2019–2020 (`n = 216`, 11.1%)** | Hyperparameter selection (`Ridge alpha`) & learning curves |
| **Test (Holdout)** | 2021–2023 (`n = 324`, 15.8%) | **2021–2023 (`n = 324`, 16.7%)** | Final unbiased comparison & model selection |

All models are evaluated on the **exact same 324 held-out test records (2021–2023)**. Zero temporal overlap exists between partitions during model fitting (`model.fit()` sees only training rows).

> **Evaluation Regime – Rolling One-Year-Ahead Conditional Prediction:** Evaluation B is **not** a blind three-year-ahead forecast issued at the end of 2020 and **not** an operational pre-season forecast. Across all 324 test records, `hist_yield_lag_mean` and `hist_yield_lag_std` use **realized prior-year yields** over `[t − 3, t − 1]` (so 2022 inputs include actual 2021 test yields, and 2023 inputs include actual 2021 and 2022 test yields), and exogenous inputs (`rainfall_mm`, `temp_max_c`, `temp_min_c`, `humidity_pct`, `cultivated_area_ha`) are **realized current-season values**.

---

## 7. Evaluation Metrics & Definitions

All metrics are computed strictly from actual held-out values $y_i$ and predictions $\hat{y}_i$ ($n = 324$). Classification accuracy is **not** applicable to regression and is **not** computed; $R^2$ is never labeled as accuracy.

- **MAE** $= \frac{1}{n}\sum |y_i - \hat{y}_i|$ — average absolute error in original target units (`t/ha` or `tonnes`).
- **MSE** $= \frac{1}{n}\sum (y_i - \hat{y}_i)^2$ — mean squared error (`(t/ha)²` or `tonnes²`).
- **RMSE** $= \sqrt{\text{MSE}}$ — root mean squared error in original target units; penalizes larger errors.
- **$R^2$** $= 1 - \frac{\sum (y_i - \hat{y}_i)^2}{\sum (y_i - \bar{y})^2}$ — coefficient of determination (negative when predictions perform worse than predicting the test mean).
- **MAPE (%)** $= \frac{100}{n}\sum \left|\frac{y_i - \hat{y}_i}{y_i}\right|$ — percentage error. **Zero check:** 0 zero/near-zero actuals exist in Test (`min yield = 0.7338 t/ha`, `min production = 1,522.8 tonnes`), so MAPE is mathematically well-defined, though still sensitive to smaller-scale pulses (~0.8–1.2 t/ha).
- **WAPE (%)** $= \frac{\sum |y_i - \hat{y}_i|}{\sum |y_i|} \times 100$ — volume-weighted alternative that avoids small-denominator distortion.

---

## 8. Crop Yield Prediction Results (Evaluation B – Leakage-Free, Primary)

**Test Holdout (2021–2023, `n = 324`, Unit: `tonnes/ha`)** — *Six unique configurations shown. Validation tuning over `α ∈ [0.01, 0.1, 0.5, 1.0, 5.0, 10.0, 25.0, 50.0]` selected `Ridge α = 1.0`, identical to baseline Ridge; Tuned Ridge is retained separately only in Section 8.4 (Evaluation A vs. Evaluation B).*

### 8.1 Primary Model Comparison Table (Highlighted Families)

| Model Name | MAE (t/ha) | MSE ((t/ha)²) | RMSE (t/ha) | R² Score (Pooled) | MAPE (%) | WAPE (%) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Linear Regression (Ridge, α=1.0)** | **0.3644** | **0.2352** | **0.4849** | **0.9355** | **13.06%** | **11.62%** |
| **Random Forest** | 0.3934 | 0.2669 | 0.5166 | 0.9268 | 14.22% | 12.54% |
| **Tuned XGBoost** | 0.3911 | 0.2796 | 0.5287 | 0.9233 | 13.68% | 12.47% |
| **XGBoost (baseline)** | 0.3957 | 0.2848 | 0.5337 | 0.9219 | 13.97% | 12.61% |

### 8.2 Additional Implemented Baseline Models (Detailed Results)

| Model Name | MAE (t/ha) | MSE ((t/ha)²) | RMSE (t/ha) | R² Score (Pooled) | MAPE (%) | WAPE (%) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Gradient Boosting | 0.3929 | 0.2765 | 0.5259 | 0.9241 | 13.81% | 12.53% |
| Extra Trees | 0.4020 | 0.2798 | 0.5289 | 0.9233 | 14.39% | 12.82% |

### 8.3 Generalization Gap: Train vs. Validation vs. Test (Evaluation B, RMSE in t/ha)

| Model | Train RMSE (2006–18) | Val RMSE (2019–20) | Test RMSE (2021–23) | Train R² | Test R² | Generalization Diagnosis |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Linear Regression (Ridge, α=1.0)** | 0.4549 | 0.4323 | **0.4849** | 0.9449 | **0.9355** | Well-regularized; minimal gap (+0.030) |
| Random Forest | 0.2124 | 0.4671 | 0.5166 | 0.9880 | 0.9268 | Strong overfitting (+0.304 gap) |
| Extra Trees | 0.1447 | 0.4918 | 0.5289 | 0.9944 | 0.9233 | Severe overfitting (+0.384 gap) |
| Gradient Boosting | 0.2633 | 0.4937 | 0.5259 | 0.9816 | 0.9241 | Substantial overfitting (+0.263 gap) |
| Tuned XGBoost | 0.3215 | 0.4556 | 0.5287 | 0.9725 | 0.9233 | Moderate-high overfitting (+0.207 gap) |
| XGBoost (baseline) | 0.2809 | 0.4897 | 0.5337 | 0.9790 | 0.9219 | Substantial overfitting (+0.253 gap) |

### 8.4 Leakage Sensitivity Analysis: Evaluation A vs. Evaluation B (Test 2021–2023)

Removing the 108 leaked year-2005 training rows slightly worsens test RMSE across **all** models, with gradient-boosted tree ensembles showing larger drops (`+0.0148` to `+0.0215 t/ha`) than Ridge (`+0.0031` to `+0.0056 t/ha`):

| Model | Eval A RMSE (Leaked) | Eval B RMSE (Clean) | Δ RMSE (B − A) | Eval A R² | Eval B R² | Δ R² (B − A) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Linear Regression (Ridge)** | 0.4793 | **0.4849** | +0.0056 | 0.9370 | **0.9355** | −0.0015 |
| **Tuned Ridge** *(A: α=0.01, B: α=1.0)* | 0.4818 | **0.4849** | +0.0031 | 0.9363 | **0.9355** | −0.0008 |
| Random Forest | 0.5110 | 0.5166 | +0.0056 | 0.9284 | 0.9268 | −0.0016 |
| Gradient Boosting | 0.5044 | 0.5259 | +0.0215 | 0.9302 | 0.9241 | −0.0061 |
| Tuned XGBoost | 0.5139 | 0.5287 | +0.0148 | 0.9275 | 0.9233 | −0.0042 |
| Extra Trees | 0.5286 | 0.5289 | +0.0003 | 0.9234 | 0.9233 | −0.0001 |
| XGBoost (baseline) | 0.5148 | 0.5337 | +0.0189 | 0.9273 | 0.9219 | −0.0054 |

Evaluation A reproduced every previously recorded baseline metric in `research_outputs/metrics/baseline_comparison.csv` and `tuned_metrics.json` exactly to four decimal places. In Evaluation B, validation tuning naturally shifted optimal Ridge regularization from `alpha=0.01` to `alpha=1.0` (`Val RMSE = 0.4323 t/ha`).

### 8.5 Per-Crop Performance & Simpson's Paradox Diagnostic (Evaluation B, Test 2021–2023)

While pooled $R^2$ across all 6 crops is **0.9355** for Ridge, **within-crop $R^2$ is negative for 5 of 6 crops**:

| Crop | `n_test` | Ridge RMSE (t/ha) | Ridge R² | Ridge MAPE (%) | RF RMSE | RF R² | XGB RMSE | XGB R² | Mean Yield Shift (Train→Test) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Blackgram (Urad)** | 54 | 0.2628 | **−0.8876** | 17.34% | 0.3111 | −1.6457 | 0.2420 | −0.6005 | +0.306 t/ha (**+35.6%**) |
| **Cotton** | 27 | 0.4016 | **−0.3395** | 14.07% | 0.4591 | −0.7511 | 0.6158 | −2.1500 | +0.324 t/ha (**+16.4%**) |
| **Greengram (Moong)** | 54 | 0.2135 | **−1.2470** | 17.11% | 0.2196 | −1.3779 | 0.2121 | −1.2181 | +0.265 t/ha (**+34.2%**) |
| **Groundnut (Peanut)** | 54 | 0.3354 | **−0.0636** | 11.09% | 0.3841 | −0.3951 | 0.3749 | −0.3293 | +0.283 t/ha (**+13.8%**) |
| **Maize (Corn)** | 54 | 0.7442 | **−0.2292** | 10.17% | 0.7818 | −0.3563 | 0.8428 | −0.5763 | +0.219 t/ha (+4.1%) |
| **Paddy (Rice)** | 81 | 0.6051 | **+0.0861** | 10.41% | 0.6284 | +0.0144 | 0.6136 | +0.0605 | +0.240 t/ha (+5.0%) |

**Critical Interpretation:** The high pooled $R^2$ (`0.9355`) is driven overwhelmingly by large yield-scale differences between crops (Greengram ~1.04 t/ha vs. Maize ~5.55 t/ha). Because the synthetic dataset embeds a positive trend (`+0.025 t/ha/year`) while `crop_year` is omitted from model features, every crop experienced a `+0.22` to `+0.32 t/ha` upward mean shift from Train (2006–2018) to Test (2021–2023). For low-yield pulses (`Blackgram`, `Greengram`), that drift equals **34–36%** of training mean yield — causing severe negative within-crop $R^2$.

---

## 9. Derived Crop Production / Supply Results (Evaluation B – Leakage-Free)

**Formula:** $\widehat{\text{Production}} = \widehat{\text{Yield}} \times \text{Cultivated Area}$ *(not a separately trained ML model)*  
**Test Holdout (2021–2023, `n = 324`, Unit: `metric tonnes`)** — *Six unique configurations shown (validation tuning selected `Ridge α = 1.0`, identical to baseline Ridge).*

| Model Name | MAE (tonnes) | MSE (tonnes²) | RMSE (tonnes) | R² Score | MAPE (%) | WAPE (%) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Linear Regression (Ridge, α=1.0)** | **2,857.87** | **1.6757 × 10⁷** | **4,093.57** | **0.9580** | **13.06%** | **11.55%** |
| **Tuned XGBoost** | 3,041.87 | 1.8976 × 10⁷ | 4,356.18 | 0.9525 | 13.68% | 12.29% |
| **Random Forest** | 3,115.45 | 1.9298 × 10⁷ | 4,392.90 | 0.9517 | 14.22% | 12.59% |
| **XGBoost (baseline)** | 3,071.86 | 1.9437 × 10⁷ | 4,408.72 | 0.9513 | 13.97% | 12.41% |
| Gradient Boosting | 3,096.14 | 1.9588 × 10⁷ | 4,425.83 | 0.9510 | 13.81% | 12.51% |
| Extra Trees | 3,185.23 | 2.0811 × 10⁷ | 4,561.96 | 0.9479 | 14.39% | 12.87% |

Multiplying yield predictions by known `cultivated_area_ha` scales the error in tonnes; MAPE remains identical to yield MAPE (`13.06%` for Ridge), while $R^2$ rises to **0.9580** because area varies over more than an order of magnitude (`1,200–15,000 ha`).

---

## 10. Demand Prediction & Price Prediction Results

- **Crop Price Prediction:** Not implemented in the codebase. No price dataset or forecasting model exists.
- **Crop Demand Estimation:** Implemented solely as a deterministic calculation (`area_ha × crop_demand_rate` in `backend/app/services/prediction_service.py`; `district_population × annual_per_capita_consumption_kg` in `data/raw/hces_demand_benchmarks.csv`). Because it is not a trained ML estimator and has no held-out ground-truth demand observations, regression error metrics do not apply.

---

## 11. Model Comparison & Feature Ablation (Evaluation B)

Feature group ablation on the leakage-free 2006–2018 training set (Test RMSE in `t/ha`):

| Group | Description | Raw / Encoded | Ridge RMSE | RF RMSE | GB RMSE | XGB RMSE |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **A** | Basic Ag (`state, district, crop, season, area`) | 5 / 24 | 0.5173 | 0.5420 | 0.5228 | 0.5313 |
| **B** | Ag + Weather | 9 / 28 | 0.5176 | 0.5238 | 0.5327 | 0.5343 |
| **C** | Ag + Weather + Soil | 14 / 33 | 0.5176 | 0.5226 | 0.5300 | 0.5329 |
| **D** | Ag + Weather + Soil + Lagged Historical Yield | 16 / 35 | **0.4849** | **0.5166** | **0.5259** | **0.5337** |

Adding strictly lagged historical yield (`Group D`) reduces Ridge Test RMSE by **6.3%** (`0.5176 → 0.4849 t/ha`) and drops MAPE from **15.62%** to **13.06%**, confirming that the benefit holds even **after removing leaked year-2005 rows**.

---

## 12. Graph-by-Graph Interpretation

All 26 figures are saved at **300 DPI** under `results/graphs/`:

### `results/graphs/yield_prediction/`
1. `mae_comparison.png`, `mse_comparison.png`, `rmse_comparison.png`, `r2_comparison.png`, `mape_comparison.png`, `wape_comparison.png` — Ridge (`α=1.0`) consistently achieves the lowest error across every metric and highest pooled $R^2$ (`0.9355`). All tree ensembles cluster tightly behind it (`RMSE: 0.5166–0.5337 t/ha`).
2. `actual_vs_predicted.png` — Three distinct crop-scale clusters are visible (~0.8–1.4, ~2.0–2.9, ~4.0–7.5 t/ha). Predictions track the `y = x` diagonal across clusters, while within the high-yield cluster (Paddy/Maize) scatter spreads horizontally due to unmodeled variance and upward drift.
3. `residual_plot.png` — Heteroscedasticity is clearly visible: error variance widens with predicted yield magnitude (~±0.5 t/ha at 1 t/ha vs. ±1.5 t/ha at 5 t/ha). All three models sit slightly above the zero line (**mean bias +0.135 to +0.191 t/ha**), indicating systematic under-prediction.
4. `residual_distribution.png` — Unimodal, roughly symmetric bell-shaped distributions shifted slightly right of zero (`Ridge mean = +0.152`, `std = 0.461`, `skew = +0.119`), confirming mild systematic under-estimation rather than extreme outlier skew.
5. `time_series_forecast.png` — 2×3 chronological grid (2006–2023) clearly displays the upward yield trend across all 6 crops and shows how held-out predictions (2021–2023) lag below actuals — most acutely for Blackgram, Greengram, and Groundnut.
6. `feature_importance.png` — Built-in impurity/gain importances show `hist_yield_lag_mean` dominates both Random Forest (`0.9458`) and XGBoost (`0.7607`).
7. `permutation_importance.png` — Shuffling `hist_yield_lag_mean` on the held-out test set causes the largest RMSE increase across all models (`+0.61 t/ha` Ridge, `+2.18 t/ha` RF, `+1.92 t/ha` XGBoost), with `Crop` indicators (for Ridge) and `Rainfall` / `Crop: Maize` (for trees) playing secondary roles.
8. `shap_importance_ridge.png` — Linear SHAP values on Test 2021–2023 rank `hist_yield_lag_mean` (`0.6836 t/ha`), `Crop: Paddy` (`0.5317`), `Crop: Maize` (`0.4946`), `Crop: Greengram` (`0.2783`), `Crop: Blackgram` (`0.2587`), and `Rainfall` (`0.0705`) highest.
9. `learning_curve.png` — Expanding-window chronological curves (2006→2018 vs. fixed Val 2019–2020) reveal clean bias-variance convergence for Ridge (`0.4549` train vs. `0.4323` val RMSE) alongside persistent, large overfitting gaps for Random Forest (`0.2124` vs. `0.4671`) and XGBoost (`0.2809` vs. `0.4897`).
10. `per_crop_r2_rmse.png` — Directly exposes Simpson's Paradox, displaying all negative within-crop $R^2$ values honestly (worst: XGBoost Cotton `−2.15`, RF Blackgram `−1.65`).
11. `feature_ablation.png` — Shows clear Group D improvement for Ridge, with weather/soil alone offering minimal incremental gain on Ridge because crop/district dummies already capture static district averages.
12. `leakage_comparison.png` — Side-by-side Eval A vs. Eval B bar chart confirming modest but consistent optimism introduced by the leaked 2005 rows.

### `results/graphs/supply_production_derived/`
13. `mae_comparison.png`, `mse_comparison.png`, `rmse_comparison.png`, `r2_comparison.png`, `mape_comparison.png` — Consistent ranking with Ridge lowest error (`RMSE = 4,093.57 t`, `R² = 0.9580`, `MAPE = 13.06%`); Tuned XGBoost ranks second (`4,356.18 t`).
14. `actual_vs_predicted.png`, `residual_plot.png`, `residual_distribution.png`, `time_series_forecast.png` — Annual aggregate production tracks year-to-year swings across 2019–2023, with annual actual-minus-predicted differences of **56.36–195.50 thousand tonnes** across all plotted models and years (Ridge specifically: **102.17–174.28 thousand tonnes** annually), reflecting the underlying yield under-prediction bias.

---

## 13. Residual Analysis Summary

| Task | Model | Mean Residual (`Actual − Pred`) | Median | Std Dev (`ddof=0`) | Skewness |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Yield (`t/ha`) | Ridge (α=1.0) | **+0.1517** | +0.1695 | **0.4606** | +0.119 |
| Yield (`t/ha`) | Random Forest | +0.1914 | +0.1978 | 0.4799 | +0.004 |
| Yield (`t/ha`) | XGBoost (base) | +0.1351 | +0.1689 | 0.5163 | −0.358 |
| Yield (`t/ha`) | Tuned XGBoost | +0.1375 | +0.1643 | 0.5105 | +0.080 |
| Derived Production (`t`) | Ridge (α=1.0) | +1,204.6 | +1,032.8 | **3,912.3** | +0.082 |
| Derived Production (`t`) | Random Forest | +1,536.6 | +1,269.6 | 4,115.4 | +0.069 |
| Derived Production (`t`) | Tuned XGBoost | +1,135.0 | +888.8 | 4,205.7 | +0.043 |

*Note: Residual standard deviations above use population standard deviation (`ddof=0`, matching `np.std`), satisfying $\text{RMSE}^2 = \text{Mean}^2 + \text{Std}^2$.*

Positive mean bias across every model indicates systematic under-prediction on 2021–2023 test years caused by the unmodeled upward yield trend (`+0.025 t/ha/year`) and trailing 3-year lag window. Although XGBoost shows slightly lower mean bias (`+0.135 t/ha`), its residual variance is substantially higher (`std = 0.516` vs. `0.461`), yielding worse overall RMSE and MAE.

---

## 14. Feature Importance Findings

All three attribution methods (built-in tree importance, held-out permutation importance, and Linear SHAP) converge on the same conclusion:
- **`hist_yield_lag_mean`** is the single strongest predictor across all models.
- **Crop identity dummies** (`Maize`, `Paddy`, `Greengram`, `Blackgram`) rank next for Ridge, capturing baseline scale differences.
- **Rainfall (`rainfall_mm`)** is the leading environmental variable across all methods.
- **Static soil features** carry low importance in the multi-district model because district one-hot indicators are collinear with fixed district-level soil tables.

*Important caveat:* Feature importance reflects predictive association inside a simulated dataset and must **not** be interpreted as proof of agronomic causation.

---

## 15. Best-Performing Model Selection

| Prediction Task | Selected Best Model (Evaluation B) | Justification |
| :--- | :--- | :--- |
| **Crop Yield Prediction (`t/ha`)** | **Linear Regression (`Ridge, α=1.0`)** | Best on **all six metrics** (MAE `0.3644`, MSE `0.2352`, RMSE `0.4849`, R² `0.9355`, MAPE `13.06%`, WAPE `11.62%`), smallest train→test generalization gap (`+0.030 t/ha`), lowest leakage sensitivity, and naturally selected by validation tuning. |
| **Derived Production / Supply (`tonnes`)** | **Linear Regression (`Ridge, α=1.0`)** | Best on **all six metrics** (MAE `2,857.87 t`, MSE `1.6757×10⁷ t²`, RMSE `4,093.57 t`, R² `0.9580`, MAPE `13.06%`, WAPE `11.55%`). |

XGBoost and Random Forest achieve higher *training* scores (`R² = 0.979–0.988`) but generalize *worse* on held-out future years (`R² = 0.922–0.927`), making Ridge the clear, statistically justified winner.

---

## 16. Existing Codebase Discrepancies Documented (Not Modified)

Per instructions, the following existing files were **not** altered during this evaluation:
1. **`backend/app/services/admin_service.py` (lines 33–104):** Hardcodes mixed metrics across model versions:
   - `exp_D` labels itself `Ridge(alpha=0.01)` but mixes `alpha=0.01` MAE (`0.3605`) with `alpha=1.0` RMSE/R²/MAPE (`0.4793`, `0.9370`, `12.48%`).
   - `exp_xgb` mixes tuned XGB MAE/R²/MAPE (`0.3791`, `0.9275`, `13.15%`) with baseline XGB RMSE (`0.5148` instead of `0.5139`).
   - `exp_A` is labeled `Ridge Regressor` but displays `GradientBoosting` RMSE/R²/MAPE (`0.5212`, `0.9255`, `15.91%`).
2. **`models/latest/metrics.json` vs. `models/latest/metadata.json`:** `metrics.json` reports `test_rmse = 0.4886` (`r2 = 0.9345`) whereas `metadata.json` reports `test_rmse = 0.4818` (`r2 = 0.9363`).
3. **`models/latest/shap_explainer.joblib`:** 2-byte corrupt/empty file (`EOFError` if loaded directly); backend works around this by recreating `FarmShapExplainer` from `model.pkl` and `background_X.npy`.
4. **`backend/tests/test_marketplace_api.py::test_buyer_request_and_transaction_flow`:** Fails (`assert 201 == 400`) because `submit_buyer_request()` in `marketplace_service.py` checks `quantity <= 0` rather than `< min_order_quantity_tonnes`.
5. **`backend/requirements.txt`:** Pins `numpy>=1.26.0,<2.0.0` (while `.venv` has `numpy 2.5.3`) and omits `matplotlib`, `seaborn`, and `scipy`.

---

## 17. Limitations & Future Improvements

### Limitations
1. **Synthetic data:** Datasets are simulated rather than raw government records; absolute accuracy metrics cannot be generalized to live agricultural markets without retraining on verified OGD/IMD/SHC observations.
2. **No temporal trend feature:** Omitting `crop_year` causes systematic under-prediction (`+0.15 t/ha` mean bias) and negative within-crop $R^2$ on 5/6 crops.
3. **Static soil table & collinearity:** One static row per district makes soil features collinear with district dummies.
4. **Missing price & ML demand modules:** Crop Price Prediction is absent, and Demand Estimation is rule-based.
5. **Small single-split sample:** Only 324 test rows (2021–2023) without rolling-origin cross-validation.
6. **Year-2005 leakage in original pipeline:** Needs proper handling (drop year 2005 or impute with training-fold crop median only) if retraining production artifacts.
7. **Conditional one-year-ahead inputs:** Evaluation B uses realized prior-year yields (2022 includes actual 2021; 2023 includes actual 2021 & 2022) and realized current-season weather/area, so it represents a rolling one-year-ahead conditional evaluation rather than a blind three-year or operational pre-season forecast.

### Future Improvements
1. Replace synthetic generators with verified, real-world `data.gov.in`, IMD/NASA POWER, Soil Health Card, and **AGMARKNET** daily market arrival/price datasets.
2. Include detrending or explicit time-trend features (`crop_year` or linear drift component) and evaluate **rolling-origin cross-validation** across multiple future test windows.
3. Implement genuine ML models for **Crop Price Prediction** (e.g., SARIMAX / LightGBM / XGBoost with lagged mandi prices and arrivals) and empirical **Demand Forecasting**.
4. Fix the year-2005 fallback and implement a real automated leakage assertion in `data_pipeline.py`.
5. Tune regularization / depth of tree models (`max_depth`, `min_samples_leaf`, `reg_lambda`) to reduce overfitting.
6. Replace hardcoded telemetry arrays in `admin_service.py` with dynamic reads from evaluation artifacts.

---

## 18. Overall Conclusion

Under strict, leakage-free training with **rolling one-year-ahead conditional evaluation** (**Evaluation B**, Train 2006–2018, Val 2019–2020, Test 2021–2023 using realized prior-year yield lags and realized current-season weather/area; **not** a blind three-year or pre-season forecast), **`Linear Regression (Ridge, α=1.0)`** outperforms Random Forest, Extra Trees, Gradient Boosting, and both baseline and tuned XGBoost on **every evaluation metric** for both genuinely implemented tasks: **Crop Yield Prediction** (`RMSE = 0.4849 t/ha`, `MAE = 0.3644 t/ha`, `R² = 0.9355`, `MAPE = 13.06%`, `WAPE = 11.62%`) and **Derived Production / Supply** (`RMSE = 4,093.57 tonnes`, `R² = 0.9580`, `WAPE = 11.55%`). Removing the 108 leaked year-2005 training records lowered test performance modestly across all models, demonstrating why automated leakage auditing is essential. Finally, within-crop diagnostics highlight that pooled $R^2$ overstates within-crop explanatory power due to inter-crop scale differences and an unmodeled upward yield trend — insights that directly guide future work on real-world, detrended, and price-integrated agricultural forecasting.
