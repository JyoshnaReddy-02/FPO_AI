"""Tests for ML Comparison Experiments, Feature Ablation, and Latest Model Artifacts."""

import pytest
import json
import pandas as pd
from pathlib import Path
import joblib
from app.ml.experiments import (
    MODELS_V2_DIR,
    MODELS_LATEST_DIR,
    RESEARCH_EXP_DIR,
    RESEARCH_METRICS_DIR,
)


def test_experiment_artifacts_exist():
    """Verify that all empirical research output tables and metrics files exist."""
    assert (RESEARCH_EXP_DIR / "feature_ablation.csv").exists()
    assert (RESEARCH_EXP_DIR / "global_vs_cropspecific.csv").exists()
    assert (RESEARCH_METRICS_DIR / "tuned_metrics.json").exists()
    assert (MODELS_V2_DIR / "model_v2.joblib").exists()
    assert (MODELS_LATEST_DIR / "model.pkl").exists()
    assert (MODELS_LATEST_DIR / "metadata.json").exists()


def test_feature_ablation_results_integrity():
    """Verify feature ablation contains entries for Groups A, B, C, D."""
    df_abl = pd.read_csv(RESEARCH_EXP_DIR / "feature_ablation.csv")
    assert len(df_abl) >= 12  # 4 groups * 3 models
    unique_groups = set(df_abl["feature_group"].unique())
    assert {"A", "B", "C", "D"}.issubset(unique_groups)

    # Group D with historical lag features should have lowest test RMSE
    best_d_rmse = df_abl[df_abl["feature_group"] == "D"]["test_rmse"].min()
    best_a_rmse = df_abl[df_abl["feature_group"] == "A"]["test_rmse"].min()
    assert best_d_rmse <= best_a_rmse


def test_global_vs_cropspecific_integrity():
    """Verify global vs crop-specific comparison table has all 6 target crops."""
    df_comp = pd.read_csv(RESEARCH_EXP_DIR / "global_vs_cropspecific.csv")
    assert len(df_comp) == 6
    expected_crops = {
        "Paddy (Rice)", "Maize (Corn)", "Groundnut (Peanut)",
        "Blackgram (Urad)", "Greengram (Moong)", "Cotton"
    }
    assert set(df_comp["crop"].unique()) == expected_crops


def test_latest_production_model_offline_loading_and_inference():
    """Verify models/latest/model.pkl loads offline and infers valid yields."""
    payload = joblib.load(MODELS_LATEST_DIR / "model.pkl")
    assert "model" in payload
    assert "preprocessor" in payload
    assert "validation_metrics" in payload
    assert "test_metrics" in payload

    model = payload["model"]
    preprocessor = payload["preprocessor"]

    # Verify metadata JSON matches
    with open(MODELS_LATEST_DIR / "metadata.json", "r", encoding="utf-8") as f:
        meta = json.load(f)
    assert meta["version_tag"] == payload["version_tag"]

    # Test single farm inference
    input_sample = pd.DataFrame([{
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "crop": "Paddy (Rice)",
        "season": "Kuruvai",
        "cultivated_area_ha": 2.5,
        "rainfall_mm": 980.0,
        "temp_max_c": 33.2,
        "temp_min_c": 23.5,
        "humidity_pct": 74.0,
        "soil_ph": 6.8,
        "soil_nitrogen": 240.0,
        "soil_phosphorus": 18.0,
        "soil_potassium": 280.0,
        "soil_oc_pct": 0.65,
        "hist_yield_lag_mean": 4.65,
        "hist_yield_lag_std": 0.45,
    }])

    X_transformed = preprocessor.transform(input_sample)
    prediction = model.predict(X_transformed)

    assert len(prediction) == 1
    assert 2.0 <= prediction[0] <= 7.5, f"Yield prediction {prediction[0]} outside plausible range"
