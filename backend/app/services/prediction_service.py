"""Business logic for Yield Prediction, Demand Estimation, and SHAP Explainability."""

from typing import Dict, Any, List, Optional, Tuple
import uuid
from datetime import datetime, timezone
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

from app.schemas.prediction import (
    PredictionRequest,
    PredictionResponse,
    PredictionExplanationResponse,
    PredictionInterval,
    CropSimulationOption,
    SimulationResponse,
)
from app.services.supabase_client import get_supabase_client
from app.ml.shap_explainer import load_production_explainer, FarmShapExplainer

REPO_ROOT = Path(__file__).resolve().parents[3]
MODELS_LATEST_DIR = REPO_ROOT / "models" / "latest"
PROCESSED_DATA_PATH = REPO_ROOT / "data" / "processed" / "crop_yield_processed.csv"

SUPPORTED_CROPS = [
    "Paddy (Rice)",
    "Maize (Corn)",
    "Groundnut (Peanut)",
    "Blackgram (Urad)",
    "Greengram (Moong)",
    "Cotton",
]

# Cache model and conformal calibration in memory
_cached_payload: Optional[Dict[str, Any]] = None
_cached_conformal: Optional[Dict[str, Any]] = None
_cached_crop_lags: Optional[Dict[str, Dict[str, float]]] = None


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


def _conformal_quantile(abs_scores: np.ndarray, alpha: float = 0.10) -> float:
    """Finite-sample split-conformal quantile: ceil((n + 1)(1 - alpha)) / n."""
    n = len(abs_scores)
    level = min(1.0, float(np.ceil((n + 1) * (1.0 - alpha)) / n))
    return float(np.quantile(abs_scores, level, method="higher"))


def get_conformal_calibration(alpha: float = 0.10) -> Dict[str, Any]:
    """Calibrates 90% split-conformal intervals strictly on 2019-2020 validation residuals.

    Never reads 2021-2023 test observations and never retrains the served model.
    """
    global _cached_conformal
    if _cached_conformal is not None:
        return _cached_conformal

    bundle = get_production_model_bundle()
    model = bundle["model"]
    preprocessor = bundle["preprocessor"]

    if not PROCESSED_DATA_PATH.exists():
        _cached_conformal = {
            "global_q": 0.70,
            "global_n": 0,
            "per_crop": {},
        }
        return _cached_conformal

    df = pd.read_csv(PROCESSED_DATA_PATH)
    val_df = df[(df["crop_year"] >= 2019) & (df["crop_year"] <= 2020)].copy()
    if len(val_df) == 0:
        _cached_conformal = {"global_q": 0.70, "global_n": 0, "per_crop": {}}
        return _cached_conformal

    val_pred = model.predict(preprocessor.transform(val_df))
    val_df["abs_res"] = np.abs(val_df["yield_tonnes_per_ha"].values - val_pred)

    global_q = round(_conformal_quantile(val_df["abs_res"].values, alpha=alpha), 4)
    per_crop: Dict[str, Dict[str, Any]] = {}
    for crop_name, grp in val_df.groupby("crop"):
        scores = grp["abs_res"].values
        if len(scores) >= 10:
            per_crop[str(crop_name)] = {
                "q": round(_conformal_quantile(scores, alpha=alpha), 4),
                "n": int(len(scores)),
            }

    _cached_conformal = {
        "global_q": global_q,
        "global_n": int(len(val_df)),
        "per_crop": per_crop,
    }
    return _cached_conformal


def _get_crop_default_lag(district: str, crop: str, fallback_yield: float) -> Tuple[float, float]:
    """Returns realistic pre-test (<=2020) historical lag mean/std for a district-crop pair."""
    global _cached_crop_lags
    if _cached_crop_lags is None:
        _cached_crop_lags = {"by_pair": {}, "by_crop": {}}
        if PROCESSED_DATA_PATH.exists():
            df = pd.read_csv(PROCESSED_DATA_PATH)
            hist = df[df["crop_year"] <= 2020]
            for (d_name, c_name), grp in hist.groupby(["district", "crop"]):
                recent = grp[grp["crop_year"] >= 2018]["yield_tonnes_per_ha"]
                series = recent if len(recent) > 0 else grp["yield_tonnes_per_ha"]
                _cached_crop_lags["by_pair"][f"{d_name}||{c_name}"] = (
                    round(float(series.mean()), 3),
                    round(float(series.std() if len(series) > 1 else 0.25), 3),
                )
            for c_name, grp in hist.groupby("crop"):
                recent = grp[grp["crop_year"] >= 2018]["yield_tonnes_per_ha"]
                series = recent if len(recent) > 0 else grp["yield_tonnes_per_ha"]
                _cached_crop_lags["by_crop"][str(c_name)] = (
                    round(float(series.mean()), 3),
                    round(float(series.std() if len(series) > 1 else 0.25), 3),
                )

    pair_key = f"{district}||{crop}"
    if pair_key in _cached_crop_lags["by_pair"]:
        return _cached_crop_lags["by_pair"][pair_key]
    if crop in _cached_crop_lags["by_crop"]:
        return _cached_crop_lags["by_crop"][crop]
    return (fallback_yield, 0.45)


def _build_prediction_interval(crop: str, predicted_yield: float, area_ha: float) -> PredictionInterval:
    """Computes a 90% split-conformal prediction interval for yield and derived production."""
    cal = get_conformal_calibration(alpha=0.10)
    if crop in cal["per_crop"]:
        half_w = float(cal["per_crop"][crop]["q"])
        n_cal = int(cal["per_crop"][crop]["n"])
        scope = "per-crop"
    else:
        half_w = float(cal["global_q"])
        n_cal = int(cal["global_n"])
        scope = "global"

    y_lo = max(0.2, round(predicted_yield - half_w, 2))
    y_hi = round(predicted_yield + half_w, 2)
    return PredictionInterval(
        confidence_level=0.90,
        yield_lower_t_per_ha=y_lo,
        yield_upper_t_per_ha=y_hi,
        half_width_t_per_ha=round(half_w, 3),
        production_lower_tonnes=round(y_lo * area_ha, 2),
        production_upper_tonnes=round(y_hi * area_ha, 2),
        scope=scope,
        calibration_samples=n_cal,
        method="Split Conformal (2019-2020 validation residuals)",
    )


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


def _compute_prediction_core(req: PredictionRequest, crop_override: Optional[str] = None, include_xai: bool = True) -> Dict[str, Any]:
    """Executes inference, conformal 90% interval, demand/risk assessment, and optional SHAP."""
    bundle = get_production_model_bundle()
    model = bundle["model"]
    preprocessor = bundle["preprocessor"]
    version_tag = bundle.get("version_tag", "v2.0-production")
    target_crop = crop_override or req.crop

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

    if crop_override is None and req.crop == "Paddy (Rice)":
        hist_mean, hist_std = dist_info["hist_yield"], 0.45
    else:
        hist_mean, hist_std = _get_crop_default_lag(req.district, target_crop, dist_info["hist_yield"])

    feature_dict = {
        "state": req.state,
        "district": req.district,
        "crop": target_crop,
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
        "hist_yield_lag_std": hist_std,
    }
    input_df = pd.DataFrame([feature_dict])

    # 1. ML Model Inference
    X_proc = preprocessor.transform(input_df)
    raw_yield = float(model.predict(X_proc)[0])
    predicted_yield = max(0.2, round(raw_yield, 2))

    # 2. 90% Split-Conformal Prediction Interval
    interval = _build_prediction_interval(target_crop, predicted_yield, req.cultivated_area_ha)

    # 3. Production Calculation (Production = Yield * Area)
    predicted_production = round(predicted_yield * req.cultivated_area_ha, 2)

    # 4. Estimated Demand Calculation
    estimated_demand = calculate_estimated_demand(target_crop, req.cultivated_area_ha)

    # 5. Risk Categorization (Potential Surplus Risk / Balanced / Shortage Risk)
    potential_surplus = round(predicted_production - estimated_demand, 2)
    diff_pct = round(((predicted_production - estimated_demand) / estimated_demand) * 100.0, 1)

    if diff_pct > 15.0:
        risk_status = "Potential Surplus Risk"
    elif diff_pct < -15.0:
        risk_status = "Shortage Risk"
    else:
        risk_status = "Balanced"

    explanation_resp = None
    if include_xai:
        explainer = load_production_explainer()
        local_xai = explainer.explain_local(input_df)
        explanation_resp = PredictionExplanationResponse(
            base_expected_yield_t_per_ha=local_xai["base_expected_yield_t_per_ha"],
            top_positive_features=local_xai["top_positive_features"],
            top_negative_features=local_xai["top_negative_features"],
            all_attributions=local_xai["all_attributions"],
            explanations=local_xai["explanations"],
        )

    return {
        "crop": target_crop,
        "predicted_yield": predicted_yield,
        "predicted_production": predicted_production,
        "estimated_demand": estimated_demand,
        "potential_surplus": potential_surplus,
        "risk_status": risk_status,
        "diff_pct": diff_pct,
        "version_tag": version_tag,
        "feature_dict": feature_dict,
        "interval": interval,
        "explanation": explanation_resp,
    }


def simulate_prediction(req: PredictionRequest) -> SimulationResponse:
    """Runs What-If simulation with 90% conformal interval & 6-crop comparison (zero DB writes)."""
    core = _compute_prediction_core(req, include_xai=True)

    comparisons: List[CropSimulationOption] = []
    for crop_name in SUPPORTED_CROPS:
        if crop_name == req.crop:
            c_res = core
        else:
            c_res = _compute_prediction_core(req, crop_override=crop_name, include_xai=False)
        comparisons.append(CropSimulationOption(
            crop=crop_name,
            predicted_yield_t_per_ha=c_res["predicted_yield"],
            yield_lower_t_per_ha=c_res["interval"].yield_lower_t_per_ha,
            yield_upper_t_per_ha=c_res["interval"].yield_upper_t_per_ha,
            predicted_production_tonnes=c_res["predicted_production"],
            estimated_demand_tonnes=c_res["estimated_demand"],
            risk_status=c_res["risk_status"],
            risk_percentage=c_res["diff_pct"],
            is_selected=(crop_name == req.crop),
        ))

    comparisons.sort(key=lambda c: c.predicted_yield_t_per_ha, reverse=True)

    return SimulationResponse(
        state=req.state,
        district=req.district,
        crop=req.crop,
        season=req.season,
        cultivated_area_ha=req.cultivated_area_ha,
        predicted_yield_t_per_ha=core["predicted_yield"],
        predicted_production_tonnes=core["predicted_production"],
        estimated_demand_tonnes=core["estimated_demand"],
        potential_surplus_tonnes=core["potential_surplus"],
        risk_status=core["risk_status"],
        risk_percentage=core["diff_pct"],
        model_version=core["version_tag"],
        feature_snapshot=core["feature_dict"],
        prediction_interval=core["interval"],
        explanation=core["explanation"],
        crop_comparisons=comparisons,
    )


def process_prediction(req: PredictionRequest) -> PredictionResponse:
    """Executes end-to-end prediction, 90% conformal interval, demand estimation, XAI, and persistence."""
    core = _compute_prediction_core(req, include_xai=True)
    predicted_yield = core["predicted_yield"]
    predicted_production = core["predicted_production"]
    estimated_demand = core["estimated_demand"]
    potential_surplus = core["potential_surplus"]
    risk_status = core["risk_status"]
    diff_pct = core["diff_pct"]
    version_tag = core["version_tag"]
    feature_dict = core["feature_dict"]
    explanation_resp = core["explanation"]

    pred_id = f"pred_{uuid.uuid4().hex[:12]}"
    now_iso = datetime.now(timezone.utc).isoformat()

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
        prediction_interval=core["interval"],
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
