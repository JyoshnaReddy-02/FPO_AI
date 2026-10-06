"""Business logic for Yield Prediction, Demand Estimation, and SHAP Explainability."""

from typing import Dict, Any, List, Optional
import uuid
from datetime import datetime, timezone
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

from app.schemas.prediction import PredictionRequest, PredictionResponse, PredictionExplanationResponse
from app.services.supabase_client import get_supabase_client
from app.ml.shap_explainer import load_production_explainer, FarmShapExplainer

MODELS_LATEST_DIR = Path(r"D:\FPO_AI\models\latest")

# Cache model in memory
_cached_payload: Optional[Dict[str, Any]] = None


def get_production_model_bundle() -> Dict[str, Any]:
    """Loads and caches production model artifact bundle."""
    global _cached_payload
    if _cached_payload is not None:
        return _cached_payload

    model_path = MODELS_LATEST_DIR / "model.pkl"
    if not model_path.exists():
        from app.ml.experiments import tune_and_export_production_model
        tune_and_export_production_model()

    _cached_payload = joblib.load(model_path)
    return _cached_payload


# District environmental defaults
DISTRICT_DEFAULTS = {
    "Thanjavur": {"ph": 6.8, "n": 240.0, "p": 18.0, "k": 280.0, "oc": 0.65, "rain": 980.0, "tmax": 33.5, "tmin": 23.2, "rh": 76.0, "hist_yield": 4.65},
    "Tiruvarur": {"ph": 6.9, "n": 235.0, "p": 17.0, "k": 275.0, "oc": 0.62, "rain": 960.0, "tmax": 33.3, "tmin": 23.4, "rh": 75.0, "hist_yield": 4.55},
    "Nagapattinam": {"ph": 7.2, "n": 220.0, "p": 16.0, "k": 260.0, "oc": 0.58, "rain": 940.0, "tmax": 33.6, "tmin": 24.1, "rh": 78.0, "hist_yield": 4.30},
    "Coimbatore": {"ph": 7.4, "n": 260.0, "p": 22.0, "k": 310.0, "oc": 0.72, "rain": 680.0, "tmax": 31.8, "tmin": 21.5, "rh": 65.0, "hist_yield": 4.80},
    "Madurai": {"ph": 7.1, "n": 230.0, "p": 19.0, "k": 270.0, "oc": 0.60, "rain": 720.0, "tmax": 34.2, "tmin": 23.8, "rh": 68.0, "hist_yield": 4.40},
    "Salem": {"ph": 6.7, "n": 245.0, "p": 20.0, "k": 290.0, "oc": 0.64, "rain": 790.0, "tmax": 32.5, "tmin": 22.1, "rh": 70.0, "hist_yield": 4.60},
    "East Godavari": {"ph": 6.6, "n": 250.0, "p": 21.0, "k": 300.0, "oc": 0.70, "rain": 1050.0, "tmax": 33.0, "tmin": 23.0, "rh": 77.0, "hist_yield": 4.70},
    "Anantapur": {"ph": 7.8, "n": 190.0, "p": 14.0, "k": 220.0, "oc": 0.45, "rain": 520.0, "tmax": 35.0, "tmin": 24.0, "rh": 55.0, "hist_yield": 2.10},
    "Mandya": {"ph": 6.5, "n": 240.0, "p": 19.0, "k": 280.0, "oc": 0.63, "rain": 760.0, "tmax": 30.5, "tmin": 20.2, "rh": 69.0, "hist_yield": 4.45},
}


def calculate_estimated_demand(crop: str, area_ha: float) -> float:
    """Calculates Estimated Demand based on HCES 2023-24 consumption benchmark.

    Designated strictly as 'Estimated Demand' in all interfaces and outputs.
    """
    # Baseline expected consumption benchmark per cultivated hectare allocation
    crop_demand_rate = {
        "Paddy (Rice)": 3.85,    # tonnes per hectare baseline demand benchmark
        "Maize (Corn)": 4.40,
        "Groundnut (Peanut)": 1.75,
        "Blackgram (Urad)": 0.85,
        "Greengram (Moong)": 0.78,
        "Cotton": 1.70,
    }
    rate = crop_demand_rate.get(crop, 2.5)
    return round(float(area_ha * rate), 2)


def process_prediction(req: PredictionRequest) -> PredictionResponse:
    """Executes end-to-end prediction, demand estimation, XAI explanation, and persistence."""
    bundle = get_production_model_bundle()
    model = bundle["model"]
    preprocessor = bundle["preprocessor"]
    version_tag = bundle.get("version_tag", "v2.0-production")

    # Resolve environmental and soil values with fallback to district medians
    dist_info = DISTRICT_DEFAULTS.get(req.district, DISTRICT_DEFAULTS["Thanjavur"])
    rain = req.rainfall_mm if req.rainfall_mm is not None else dist_info["rain"]
    tmax = req.temp_max_c if req.temp_max_c is not None else dist_info["tmax"]
    tmin = req.temp_min_c if req.temp_min_c is not None else dist_info["tmin"]
    rh = req.humidity_pct if req.humidity_pct is not None else dist_info["rh"]
    sph = req.soil_ph if req.soil_ph is not None else dist_info["ph"]
    sn = req.soil_nitrogen if req.soil_nitrogen is not None else dist_info["n"]
    sp = req.soil_phosphorus if req.soil_phosphorus is not None else dist_info["p"]
    sk = req.soil_potassium if req.soil_potassium is not None else dist_info["k"]
    soc = req.soil_oc_pct if req.soil_oc_pct is not None else dist_info["oc"]
    hist_mean = dist_info["hist_yield"]

    # Assemble feature snapshot DataFrame
    feature_dict = {
        "state": req.state,
        "district": req.district,
        "crop": req.crop,
        "season": req.season,
        "cultivated_area_ha": req.cultivated_area_ha,
        "rainfall_mm": rain,
        "temp_max_c": tmax,
        "temp_min_c": tmin,
        "humidity_pct": rh,
        "soil_ph": sph,
        "soil_nitrogen": sn,
        "soil_phosphorus": sp,
        "soil_potassium": sk,
        "soil_oc_pct": soc,
        "hist_yield_lag_mean": hist_mean,
        "hist_yield_lag_std": 0.45,
    }
    input_df = pd.DataFrame([feature_dict])

    # 1. ML Model Inference
    X_proc = preprocessor.transform(input_df)
    raw_yield = float(model.predict(X_proc)[0])
    predicted_yield = max(0.2, round(raw_yield, 2))

    # 2. Production Calculation (Production = Yield * Area)
    predicted_production = round(predicted_yield * req.cultivated_area_ha, 2)

    # 3. Estimated Demand Calculation
    estimated_demand = calculate_estimated_demand(req.crop, req.cultivated_area_ha)

    # 4. Risk Categorization (Potential Surplus Risk / Balanced / Shortage Risk)
    potential_surplus = round(predicted_production - estimated_demand, 2)
    diff_pct = round(((predicted_production - estimated_demand) / estimated_demand) * 100.0, 1)

    if diff_pct > 15.0:
        risk_status = "Potential Surplus Risk"
    elif diff_pct < -15.0:
        risk_status = "Shortage Risk"
    else:
        risk_status = "Balanced"

    # 5. SHAP Explainability Engine
    explainer = load_production_explainer()
    local_xai = explainer.explain_local(input_df)

    pred_id = f"pred_{uuid.uuid4().hex[:12]}"
    now_iso = datetime.now(timezone.utc).isoformat()

    explanation_resp = PredictionExplanationResponse(
        base_expected_yield_t_per_ha=local_xai["base_expected_yield_t_per_ha"],
        top_positive_features=local_xai["top_positive_features"],
        top_negative_features=local_xai["top_negative_features"],
        all_attributions=local_xai["all_attributions"],
        explanations=local_xai["explanations"],
    )

    response = PredictionResponse(
        id=pred_id,
        user_id=req.user_id or "usr_farmer_001",
        crop_cycle_id=req.crop_cycle_id,
        state=req.state,
        district=req.district,
        crop=req.crop,
        season=req.season,
        cultivated_area_ha=req.cultivated_area_ha,
        predicted_yield_t_per_ha=predicted_yield,
        predicted_production_tonnes=predicted_production,
        estimated_demand_tonnes=estimated_demand,
        potential_surplus_tonnes=potential_surplus,
        risk_status=risk_status,
        risk_percentage=diff_pct,
        demand_methodology_label="Estimated Demand (HCES 2023-24)",
        model_version=version_tag,
        feature_snapshot=feature_dict,
        explanation=explanation_resp,
        created_at=now_iso,
    )

    # 6. Database Persistence via Supabase client
    db = get_supabase_client()
    try:
        db.table("predictions").insert({
            "id": pred_id,
            "user_id": response.user_id,
            "crop_cycle_id": response.crop_cycle_id,
            "state_id": "a0000000-0000-0000-0000-000000000001",
            "district_id": "b0000000-0000-0000-0000-000000000001",
            "crop_id": "d0000000-0000-0000-0000-000000000001",
            "season_id": "c0000000-0000-0000-0000-000000000001",
            "cultivated_area_ha": response.cultivated_area_ha,
            "predicted_yield_t_per_ha": response.predicted_yield_t_per_ha,
            "predicted_production_tonnes": response.predicted_production_tonnes,
            "estimated_demand_tonnes": response.estimated_demand_tonnes,
            "potential_surplus_tonnes": response.potential_surplus_tonnes,
            "risk_status": response.risk_status,
            "risk_percentage": response.risk_percentage,
            "feature_snapshot": feature_dict,
            "created_at": now_iso,
        }).execute()

        db.table("activity_logs").insert({
            "action_type": "PREDICTION_GENERATED",
            "entity_type": "PREDICTION",
            "entity_id": pred_id,
            "details": {
                "crop": req.crop,
                "district": req.district,
                "predicted_yield": predicted_yield,
                "risk_status": risk_status,
            },
        }).execute()
    except Exception as e:
        # Graceful logging if DB temporarily disconnected
        print(f"Warning: Failed to persist prediction to DB: {e}")

    return response
