"""Tests for ML Baseline Models Training and Metrics Verification."""

import pytest
import numpy as np
import pandas as pd
from pathlib import Path
import joblib
from app.ml.models_baseline import (
    compute_metrics,
    get_baseline_models,
    MODELS_V1_DIR,
    RESEARCH_METRICS_DIR,
)


def test_metric_computation_correctness():
    """Verify statistical metrics calculation."""
    y_true = np.array([4.0, 5.0, 3.0, 2.0])
    y_pred = np.array([4.2, 4.8, 3.1, 1.9])

    metrics = compute_metrics(y_true, y_pred)
    assert "mae" in metrics
    assert "rmse" in metrics
    assert "r2" in metrics
    assert "mape" in metrics

    assert metrics["mae"] > 0
    assert metrics["rmse"] >= metrics["mae"]
    assert metrics["r2"] > 0.90
    assert metrics["mape"] > 0


def test_baseline_models_initialization():
    """Verify all 5 required candidate regressors are configured."""
    models = get_baseline_models()
    expected_models = [
        "Linear Regression (Ridge)",
        "Random Forest",
        "Extra Trees",
        "Gradient Boosting",
        "XGBoost",
    ]
    for m in expected_models:
        assert m in models
        assert hasattr(models[m], "fit")
        assert hasattr(models[m], "predict")


def test_baseline_artifacts_exist():
    """Verify model versioning and metrics records exist on disk."""
    assert (MODELS_V1_DIR / "baseline_champion.joblib").exists()
    assert (RESEARCH_METRICS_DIR / "baseline_metrics.json").exists()
    assert (RESEARCH_METRICS_DIR / "baseline_comparison.csv").exists()

    df_comp = pd.read_csv(RESEARCH_METRICS_DIR / "baseline_comparison.csv")
    assert len(df_comp) == 5
    assert (df_comp["is_champion"] == True).sum() == 1


def test_champion_model_inference():
    """Verify loaded champion model makes valid inference."""
    payload = joblib.load(MODELS_V1_DIR / "baseline_champion.joblib")
    assert "model" in payload
    assert "preprocessor" in payload

    model = payload["model"]
    preprocessor = payload["preprocessor"]

    sample_input = pd.DataFrame([{
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "crop": "Paddy (Rice)",
        "season": "Kuruvai",
        "cultivated_area_ha": 3.0,
        "rainfall_mm": 950.0,
        "temp_max_c": 33.5,
        "temp_min_c": 23.2,
        "humidity_pct": 75.0,
        "soil_ph": 6.8,
        "soil_nitrogen": 240.0,
        "soil_phosphorus": 18.0,
        "soil_potassium": 280.0,
        "soil_oc_pct": 0.65,
        "hist_yield_lag_mean": 4.6,
        "hist_yield_lag_std": 0.5,
    }])

    X_proc = preprocessor.transform(sample_input)
    y_pred = model.predict(X_proc)

    assert len(y_pred) == 1
    assert 2.0 <= y_pred[0] <= 8.0, f"Predicted yield {y_pred[0]} outside plausible range"
