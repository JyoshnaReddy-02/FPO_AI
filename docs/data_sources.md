# FPO AI: Authoritative Data Sources & Provenance Documentation

## Overview
The FPO AI research platform is designed around public datasets from official Indian government and scientific repositories. In compliance with open research guidelines, all target source provenance, licensing, spatial-temporal levels, and transformations are documented here.

> **Transparency Note (Bundled Pilot Data):** The bundled CSV files currently stored under `data/raw/` (`ogd_crop_production.csv`, `imd_weather_series.csv`, `soil_health_card.csv`, and `hces_demand_benchmarks.csv`) are **synthetically generated pilot datasets** created by `backend/app/ml/data_pipeline.py` (`generate_authoritative_raw_datasets()`, `np.random.seed(42)`) to align with the public schemas below. Real AGMARKNET price arrival data is not yet bundled.

## 1. Crop Production & Area Statistics
* **Source Organization**: Directorate of Economics and Statistics (DES), Ministry of Agriculture and Farmers Welfare (DA&FW), Government of India.
* **Portal**: [data.gov.in (Open Government Data Platform India)](https://data.gov.in).
* **License**: Government Open Data License - India (GODL).
* **Coverage**: All districts across Tamil Nadu, Andhra Pradesh, Karnataka (1997–2023).
* **Key Attributes**: `state`, `district`, `crop`, `season`, `crop_year`, `area` (Hectares), `production`.
* **Transformations**:
  * Cotton bales of 170 kg lint converted to metric tonnes via `bales * 0.170`.
  * Target variable derived strictly as `yield_tonnes_per_ha = production_tonnes / area_ha`.

## 2. Weather & Agro-Climatic Data
* **Primary Source**: India Meteorological Department (IMD), National Data Centre, Pune.
* **Complementary Archive**: NASA POWER (Prediction of Worldwide Energy Resources) Agroclimatology API.
* **Spatial Resolution**: 0.25° × 0.25° gridded series aggregated to district boundaries.
* **Key Attributes**: `rainfall_mm` (cumulative season precipitation), `temp_max_c`, `temp_min_c`, `humidity_pct`.
* **Temporal Alignment**: Aligned to season sowing-to-harvest windows (e.g. Kuruvai: June–September, Samba: August–January, Kharif: June–October, Rabi: October–March).

## 3. Soil Fertility Chemistry
* **Source Organization**: Soil Health Card Scheme, Department of Agriculture & Farmers Welfare (DA&FW) / National Remote Sensing Centre (NRSC / ISRO Bhuvan).
* **Portal**: [soilhealth.dac.gov.in](https://soilhealth.dac.gov.in).
* **Parameters**: Soil pH, Available Nitrogen (N, kg/ha), Available Phosphorus (P, kg/ha), Available Potassium (K, kg/ha), Organic Carbon percentage (OC %).

## 4. Market Prices & Daily Arrivals
* **Source Organization**: AGMARKNET (Agricultural Marketing Information Network), Directorate of Marketing & Inspection (DMI).
* **Portal**: [agmarknet.gov.in](https://agmarknet.gov.in).
* **Parameters**: Daily market arrivals in tonnes, minimum, maximum, and modal wholesale prices in INR/quintal.

## 5. Consumption Demand Benchmarks
* **Source Organization**: National Sample Survey Office (NSSO), MoSPI.
* **Survey**: Household Consumption Expenditure Survey (HCES) 2023–24.
* **Designation**: Designated strictly as **"Estimated Demand"**.
* **Methodology**: Annual per-capita staple commodity consumption multiplied by district population census projections with a 15% regional buffering factor.

## 6. Leakage Prevention Protocol
1. **Zero Future Harvest Leaking**: Input feature vector at time $t$ contains exclusively environmental parameters up to harvest date and lagged historical yields up to $t-1$.
2. **Lag Calculation**: 3-year historical yield mean is computed using years in $[t-3, t-1]$.
3. **Time-Aware Evaluation**: Split protocol: Train ($\le 2018$), Validation ($2019-2020$), Holdout Test ($2021-2023$).
