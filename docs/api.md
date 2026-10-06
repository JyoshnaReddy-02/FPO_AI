# FPO AI: API Specification (`/api/v1`)

## Overview
All endpoints are versioned under `/api/v1`. Input validation is strictly enforced using Pydantic v2 schemas.

---

### 1. Health & Telemetry
`GET /api/v1/health`
* **Purpose**: System health check, Python runtime environment, and database connection mode.
* **Response**:
```json
{
  "status": "ok",
  "service": "fpo-ai-backend",
  "version": "0.1.0",
  "python_version": "3.12.8",
  "platform": "Windows-11",
  "database": {
    "connected": true,
    "mode": "local_emulation",
    "seed_crops_count": 6
  },
  "model_loaded": false
}
```

---

### 2. Crop Yield & Explainability Prediction
`POST /api/v1/predictions`

* **Request Body**:
```json
{
  "state": "Tamil Nadu",
  "district": "Thanjavur",
  "crop": "Paddy (Rice)",
  "season": "Kuruvai",
  "cultivated_area_ha": 3.0,
  "rainfall_mm": 980.0,
  "temp_max_c": 33.5,
  "temp_min_c": 23.2,
  "humidity_pct": 76.0,
  "soil_ph": 6.8,
  "soil_nitrogen": 240.0,
  "user_id": "usr_farmer_001"
}
```

* **Pipeline Flow**:
  1. Input validation via Pydantic (area > 0 ha).
  2. Preprocessor transformation via Scikit-learn ColumnTransformer.
  3. Production model regression ($\hat{y}$ in tonnes/ha).
  4. Total production estimation: $\text{Yield} \times \text{Cultivated Area}$.
  5. Consumption demand assessment: HCES 2023–24 per capita benchmark. Strictly labeled **"Estimated Demand"**.
  6. Potential surplus/shortage risk status:
     - `Potential Surplus Risk` ($> +15\%$)
     - `Balanced` ($\pm 15\%$)
     - `Shortage Risk` ($< -15\%$)
  7. Local SHAP game-theoretic feature attribution.
  8. Natural language narrative generation in English, Tamil, and Hindi.
  9. Database persistence in Supabase `predictions`, `prediction_explanations`, and `activity_logs`.

* **Response Body**:
```json
{
  "id": "pred_a1b2c3d4e5f6",
  "user_id": "usr_farmer_001",
  "crop_cycle_id": null,
  "state": "Tamil Nadu",
  "district": "Thanjavur",
  "crop": "Paddy (Rice)",
  "season": "Kuruvai",
  "cultivated_area_ha": 3.0,
  "predicted_yield_t_per_ha": 4.52,
  "predicted_production_tonnes": 13.56,
  "estimated_demand_tonnes": 11.55,
  "potential_surplus_tonnes": 2.01,
  "risk_status": "Potential Surplus Risk",
  "risk_percentage": 17.4,
  "demand_methodology_label": "Estimated Demand (HCES 2023-24)",
  "model_version": "v2.0-production",
  "feature_snapshot": { ... },
  "explanation": {
    "base_expected_yield_t_per_ha": 3.08,
    "top_positive_features": [
      { "feature": "crop_Paddy (Rice)", "shap_impact_t_per_ha": 0.8039, "is_positive": true },
      { "feature": "hist_yield_lag_mean", "shap_impact_t_per_ha": 0.7688, "is_positive": true }
    ],
    "top_negative_features": [ ... ],
    "explanations": {
      "en": "Your predicted Paddy (Rice) yield is 4.52 tonnes/ha...",
      "ta": "உங்கள் Paddy (Rice) பயிரின் கணிக்கப்பட்ட விளைச்சல் 4.52 டன்கள்/ஹெக்டேர்...",
      "hi": "आपकी Paddy (Rice) फ़सल की अनुमानित उपज 4.52 टन/हेक्टेयर है..."
    }
  },
  "created_at": "2026-10-06T19:07:00Z"
}
```

---

### 3. Retrieve Historical Predictions
* `GET /api/v1/predictions?user_id=usr_farmer_001&limit=50`
* `GET /api/v1/predictions/{prediction_id}`
