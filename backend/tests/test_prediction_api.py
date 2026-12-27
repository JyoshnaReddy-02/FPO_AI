"""Tests for Prediction API (POST /api/v1/predictions, GET /api/v1/predictions)."""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_post_prediction_success():
    """Verify POST /api/v1/predictions generates valid forecast and SHAP explanations."""
    payload = {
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
        "user_id": "usr_test_farmer",
    }

    response = client.post("/api/v1/predictions", json=payload)
    assert response.status_code == 200, f"Error: {response.text}"
    data = response.json()

    # Core mathematical formula validations
    assert "id" in data
    assert data["state"] == "Tamil Nadu"
    assert data["district"] == "Thanjavur"
    assert data["crop"] == "Paddy (Rice)"
    assert data["cultivated_area_ha"] == 3.0

    assert 2.0 <= data["predicted_yield_t_per_ha"] <= 7.5

    # Predicted Production = Predicted Yield * Area
    expected_prod = round(data["predicted_yield_t_per_ha"] * 3.0, 2)
    assert data["predicted_production_tonnes"] == expected_prod

    # Estimated Demand & Surplus validations
    assert data["estimated_demand_tonnes"] > 0
    assert data["demand_methodology_label"] == "Estimated Demand (HCES 2023-24)"
    assert data["risk_status"] in ["Potential Surplus Risk", "Balanced", "Shortage Risk"]

    # SHAP explanations & multilingual validations
    assert "explanation" in data
    expl = data["explanation"]
    assert "top_positive_features" in expl
    assert "top_negative_features" in expl
    assert "explanations" in expl
    assert "en" in expl["explanations"]
    assert "ta" in expl["explanations"]
    assert "hi" in expl["explanations"]
    assert len(expl["explanations"]["ta"]) > 20
    assert len(expl["explanations"]["hi"]) > 20


def test_post_prediction_validation_error():
    """Verify Pydantic validation rejects non-positive cultivated area."""
    invalid_payload = {
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "crop": "Paddy (Rice)",
        "season": "Kuruvai",
        "cultivated_area_ha": -2.0,  # Invalid
    }
    response = client.post("/api/v1/predictions", json=invalid_payload)
    assert response.status_code == 422


def test_get_predictions_list_and_detail():
    """Verify GET /api/v1/predictions listing and single record lookup."""
    # First create a prediction
    create_payload = {
        "state": "Tamil Nadu",
        "district": "Coimbatore",
        "crop": "Cotton",
        "season": "Kharif",
        "cultivated_area_ha": 4.0,
        "user_id": "usr_lookup_test",
    }
    post_res = client.post("/api/v1/predictions", json=create_payload)
    assert post_res.status_code == 200
    created_id = post_res.json()["id"]

    # Test list endpoint
    list_res = client.get("/api/v1/predictions?user_id=usr_lookup_test")
    assert list_res.status_code == 200
    list_data = list_res.json()
    assert "predictions" in list_data
    assert any(p["id"] == created_id for p in list_data["predictions"])

    # Test detail endpoint
    detail_res = client.get(f"/api/v1/predictions/{created_id}")
    assert detail_res.status_code == 200
    detail_data = detail_res.json()
    assert detail_data["id"] == created_id
    assert detail_data["user_id"] == "usr_lookup_test"


def test_prediction_interval_90_conformal_bounds():
    """Verify POST /api/v1/predictions returns valid 90% split-conformal interval."""
    payload = {
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "crop": "Paddy (Rice)",
        "season": "Kuruvai",
        "cultivated_area_ha": 3.0,
        "rainfall_mm": 980.0,
        "soil_nitrogen": 240.0,
    }
    res = client.post("/api/v1/predictions", json=payload)
    assert res.status_code == 200
    data = res.json()
    pi = data["prediction_interval"]
    assert pi is not None
    assert pi["confidence_level"] == 0.90
    assert pi["scope"] == "per-crop"
    assert pi["calibration_samples"] >= 10
    assert pi["yield_lower_t_per_ha"] <= data["predicted_yield_t_per_ha"] <= pi["yield_upper_t_per_ha"]
    assert pi["production_lower_tonnes"] == round(pi["yield_lower_t_per_ha"] * 3.0, 2)
    assert pi["production_upper_tonnes"] == round(pi["yield_upper_t_per_ha"] * 3.0, 2)


def test_simulate_prediction_stateless_and_six_crops():
    """Verify POST /api/v1/predictions/simulate returns 6 crop comparisons with zero DB writes."""
    before_count = client.get("/api/v1/predictions?limit=100").json()["count"]

    payload = {
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "crop": "Paddy (Rice)",
        "season": "Kuruvai",
        "cultivated_area_ha": 3.0,
        "rainfall_mm": 980.0,
        "soil_nitrogen": 240.0,
        "soil_ph": 6.8,
        "user_id": "usr_sim_test",
    }
    res = client.post("/api/v1/predictions/simulate", json=payload)
    assert res.status_code == 200, f"Error: {res.text}"
    data = res.json()

    # Zero DB persistence check
    after_count = client.get("/api/v1/predictions?limit=100").json()["count"]
    assert after_count == before_count

    # 6 distinct crop comparisons with realistic crop-specific lags (Blackgram < Paddy)
    comps = data["crop_comparisons"]
    assert len(comps) == 6
    assert sum(1 for c in comps if c["is_selected"]) == 1
    by_crop = {c["crop"]: c for c in comps}
    assert by_crop["Blackgram (Urad)"]["predicted_yield_t_per_ha"] < by_crop["Paddy (Rice)"]["predicted_yield_t_per_ha"]
    for c in comps:
        assert c["yield_lower_t_per_ha"] <= c["predicted_yield_t_per_ha"] <= c["yield_upper_t_per_ha"]

