# FPO AI: Feature & Data Dictionary

This document defines the schema, source provenance, physical units, data types, and transformation rules for all datasets utilized in the FPO AI crop yield prediction, demand estimation, and marketplace layers.

## Processed Dataset Feature Schema (`data/processed/crop_yield_processed.csv`)

| Feature Name | Type | Unit | Source | Description & Transformation |
| :--- | :--- | :--- | :--- | :--- |
| `state` | Categorical | String | India OGD | Indian State name (e.g. Tamil Nadu, Andhra Pradesh). |
| `district` | Categorical | String | India OGD | District name within State (e.g. Thanjavur, Coimbatore). |
| `crop` | Categorical | String | India OGD | Standardized crop name (Paddy, Maize, Groundnut, Blackgram, Greengram, Cotton). |
| `season` | Categorical | String | India OGD | Agro-climatic cropping season (Kharif, Rabi, Summer, Kuruvai, Samba). |
| `crop_year` | Numerical (Int) | Year | India OGD | Calendar crop year of sowing/harvest. |
| `area_ha` | Numerical (Float) | Hectares | India OGD | Total harvested cultivated area in hectares. |
| `production_tonnes` | Numerical (Float) | Metric Tonnes | India OGD | Total crop production converted to metric tonnes. Cotton bales converted via `bales * 0.170`. |
| `yield_tonnes_per_ha` | Numerical (Float) | Tonnes / Ha | **Target (y)** | Primary prediction target: `production_tonnes / area_ha`. |
| `rainfall_mm` | Numerical (Float) | Millimeters | IMD / NASA | Cumulative seasonal precipitation during crop cycle. |
| `temp_max_c` | Numerical (Float) | Celsius (°C) | IMD / NASA | Mean daily maximum temperature during season. |
| `temp_min_c` | Numerical (Float) | Celsius (°C) | IMD / NASA | Mean daily minimum temperature during season. |
| `humidity_pct` | Numerical (Float) | Percentage (%) | IMD / NASA | Mean seasonal relative humidity. |
| `soil_ph` | Numerical (Float) | pH Scale | Soil Health Card | District median soil pH level. |
| `soil_nitrogen` | Numerical (Float) | kg / Ha | Soil Health Card | Available Nitrogen content in soil. |
| `soil_phosphorus` | Numerical (Float) | kg / Ha | Soil Health Card | Available Phosphorus (P2O5) in soil. |
| `soil_potassium` | Numerical (Float) | kg / Ha | Soil Health Card | Available Potassium (K2O) in soil. |
| `soil_oc_pct` | Numerical (Float) | Percentage (%) | Soil Health Card | Organic carbon percentage. |
| `hist_yield_lag_mean` | Numerical (Float) | Tonnes / Ha | Derived (Lag) | **3-Year Trailing Mean Yield**: Average yield for same district & crop over years `[t-3, t-1]`. Zero future leakage. |
| `hist_yield_lag_std` | Numerical (Float) | Tonnes / Ha | Derived (Lag) | Standard deviation of historical yield over previous 3 years. |

## Units & Conversion Rules
* **Area**: Hectares (1 Hectare = 2.471 Acres = 10,000 m²).
* **Crop Production**: Metric Tonnes (1 Tonne = 1,000 Kilograms = 10 Quintals).
* **Cotton Special Handling**: Historical cotton in Indian statistics is reported in bales (1 bale = 170 kg lint). Conversion applied: `production_tonnes = cotton_bales * 0.170`.
* **Yield Target**: `yield_tonnes_per_ha = production_tonnes / area_ha`. Outlier boundary clipping: crops checked against biological bounds (e.g., Paddy: 0.8 to 8.5 t/ha; Blackgram: 0.2 to 2.2 t/ha).

## Temporal Split Convention
* **Training Partition**: `crop_year <= 2018`
* **Validation Partition**: `2019 <= crop_year <= 2020`
* **Test Holdout Partition**: `crop_year >= 2021`
