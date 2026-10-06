"""Tests for SHAP Explainability Engine, Global Importance, and Local Explanations."""

import pytest
import json
import pandas as pd
from pathlib import Path
import joblib
from app.ml.shap_explainer import (
    RESEARCH_SHAP_DIR,
    MODELS_LATEST_DIR,
    FarmShapExplainer,
)


def test_shap_artifacts_exist():
    """Verify global importance exports exist."""
    assert (RESEARCH_SHAP_DIR / "global_importance.csv").exists()
    assert (RESEARCH_SHAP_DIR / "global_feature_importance.json").exists()

    df_imp = pd.read_csv(RESEARCH_SHAP_DIR / "global_importance.csv")
    assert len(df_imp) > 10
    assert "feature" in df_imp.columns
    assert "mean_abs_shap_t_per_ha" in df_imp.columns


def test_shap_local_explanation_and_additive_property():
    """Verify local attribution breakdown and additive efficiency property."""
    from app.ml.shap_explainer import load_production_explainer
    explainer: FarmShapExplainer = load_production_explainer()

    sample_farm = pd.DataFrame([{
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
        "soil_phosphorus": 18.0,
        "soil_potassium": 280.0,
        "soil_oc_pct": 0.65,
        "hist_yield_lag_mean": 4.65,
        "hist_yield_lag_std": 0.50,
    }])

    local_res = explainer.explain_local(sample_farm)

    # Structure checks
    assert "predicted_yield_t_per_ha" in local_res
    assert "base_expected_yield_t_per_ha" in local_res
    assert "top_positive_features" in local_res
    assert "top_negative_features" in local_res
    assert "explanations" in local_res

    # Multilingual narratives check
    assert "en" in local_res["explanations"]
    assert "ta" in local_res["explanations"]
    assert "hi" in local_res["explanations"]

    assert "Paddy" in local_res["explanations"]["en"]
    assert len(local_res["explanations"]["ta"]) > 50
    assert len(local_res["explanations"]["hi"]) > 50

    # Additive attribution property: expected_value + sum(shap_values) == prediction
    shap_sum = sum(f["shap_impact_t_per_ha"] for f in local_res["all_attributions"])
    reconstructed_pred = local_res["base_expected_yield_t_per_ha"] + shap_sum
    assert abs(reconstructed_pred - local_res["predicted_yield_t_per_ha"]) < 0.05
