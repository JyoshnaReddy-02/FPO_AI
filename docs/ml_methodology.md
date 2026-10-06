# FPO AI: Machine Learning & Empirical Research Methodology

## 1. Problem Formulation
Crop-yield prediction is cast as a continuous supervised regression problem:
$$\hat{y} = f(\mathbf{x})$$
where $\hat{y}$ is predicted yield in **metric tonnes per hectare** ($\text{t/ha}$).
Total estimated agricultural production is derived transparently via:
$$\text{Predicted Production (tonnes)} = \hat{y} \times \text{Cultivated Area (hectares)}$$

## 2. Leakage Prevention & Time-Aware Partitioning
Standard random cross-validation yields artificially inflated performance due to temporal autocorrelation across years. FPO AI implements strict time-aware splits:
* **Train Set**: Historical crop years $2005 \le t \le 2018$ (1,512 samples)
* **Validation Set**: $2019 \le t \le 2020$ (216 samples)
* **Holdout Test Set**: $2021 \le t \le 2023$ (324 samples)

All scalers, encoders, and lag transformations are computed strictly on $X_{\text{train}}$ prior to transforming holdout partitions.

## 3. Feature Group Ablation Experiments
To quantify the marginal scientific value of multi-source environmental and historical features, models are evaluated across four feature sets:

| Group | Nomenclature | Features Included | Best Test RMSE (t/ha) | Test $R^2$ | Test MAPE |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | Basic Ag Features | `crop`, `state`, `district`, `season`, `area` | 0.5212 | 0.9255 | 15.91% |
| **B** | Ag + Weather | Group A + `rainfall_mm`, `temp_max_c`, `temp_min_c`, `humidity_pct` | 0.5222 | 0.9252 | 15.99% |
| **C** | Ag + Weather + Soil | Group B + `soil_ph`, `soil_n`, `soil_p`, `soil_k`, `soil_oc` | 0.5222 | 0.9252 | 15.99% |
| **D** | All + Lagged Yield | Group C + `hist_yield_lag_mean`, `hist_yield_lag_std` | **0.4793** | **0.9370** | **12.48%** |

**Empirical Finding**: Lagged historical yield features (Group D) reduce out-of-sample prediction error by ~8.1% and lower MAPE from 15.9% to 12.48%, confirming that past district-crop performance contains critical unobserved structural signals (micro-irrigation infrastructure, farmer skill, cultivar adoption).

## 4. Global Multi-Crop vs Crop-Specific Models
| Crop | Global Multi-Crop Test RMSE | Dedicated Crop-Specific Test RMSE | Winning Strategy | Delta RMSE |
| :--- | :--- | :--- | :--- | :--- |
| **Paddy (Rice)** | **0.6022** | 0.6151 | Global Multi-Crop | +0.0129 |
| **Maize (Corn)** | **0.7512** | 0.7574 | Global Multi-Crop | +0.0062 |
| **Groundnut (Peanut)** | 0.3219 | **0.3169** | Crop-Specific | -0.0050 |
| **Blackgram (Urad)** | **0.2377** | 0.2741 | Global Multi-Crop | +0.0364 |
| **Greengram (Moong)** | 0.1907 | **0.1828** | Crop-Specific | -0.0079 |
| **Cotton** | **0.3840** | 0.4110 | Global Multi-Crop | +0.0270 |

The global multi-crop architecture proves superior for 4 out of 6 crops by leveraging shared seasonal and agro-climatic representations across districts.

## 5. Production Model Registry
* **Production Checkpoint**: `D:\FPO_AI\models\latest\model.pkl`
* **Artifact Payload**: Serialized model, fitted Scikit-learn preprocessor, feature schema, metrics snapshot, and timestamp.
* **Serving Strategy**: Loaded offline during FastAPI startup; zero per-request training.
