"""Baseline ML Models Evaluation for FPO AI Crop Yield Regression.

Trains 5 standard candidate regressors:
1. Linear Regression (Ridge)
2. Random Forest Regressor
3. Extra Trees Regressor
4. Gradient Boosting Regressor
5. XGBoost Regressor

Evaluates performance using empirical MAE, RMSE, R2, and MAPE metrics on
strict time-aware validation and holdout test partitions.
"""

from typing import Dict, Any, List
import json
import sys
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))
import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor, ExtraTreesRegressor, GradientBoostingRegressor
from xgboost import XGBRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from app.ml.preprocessor import prepare_experiment_data, TARGET_COL

REPO_ROOT = Path(__file__).resolve().parents[3]
MODELS_V1_DIR = REPO_ROOT / "models" / "v1"
RESEARCH_METRICS_DIR = REPO_ROOT / "research_outputs" / "metrics"


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    """Calculates MAE, RMSE, R2, and MAPE."""
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    r2 = float(r2_score(y_true, y_pred))
    
    # Avoid zero division in MAPE
    non_zero = y_true > 1e-4
    if non_zero.any():
        mape = float(np.mean(np.abs((y_true[non_zero] - y_pred[non_zero]) / y_true[non_zero])) * 100.0)
    else:
        mape = 0.0

    return {
        "mae": round(mae, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4),
        "mape": round(mape, 2),
    }


def get_baseline_models() -> Dict[str, Any]:
    """Initializes the 5 baseline regressors with reproducible seeds."""
    return {
        "Linear Regression (Ridge)": Ridge(alpha=1.0, random_state=42),
        "Random Forest": RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
        "Extra Trees": ExtraTreesRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
        "Gradient Boosting": GradientBoostingRegressor(n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42),
        "XGBoost": XGBRegressor(n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42, n_jobs=-1),
    }


def train_and_evaluate_baselines(feature_group: str = "D") -> Dict[str, Any]:
    """Trains and rigorously evaluates all 5 baseline models on time-aware data."""
    MODELS_V1_DIR.mkdir(parents=True, exist_ok=True)
    RESEARCH_METRICS_DIR.mkdir(parents=True, exist_ok=True)

    data = prepare_experiment_data(feature_group_key=feature_group)
    X_train, y_train = data["X_train"], data["y_train"]
    X_val, y_val = data["X_val"], data["y_val"]
    X_test, y_test = data["X_test"], data["y_test"]

    models = get_baseline_models()
    results = {}
    fitted_models = {}

    for name, model in models.items():
        # Train strictly on time-aware X_train
        model.fit(X_train, y_train)
        fitted_models[name] = model

        # Evaluate on validation set
        val_pred = model.predict(X_val)
        val_metrics = compute_metrics(y_val, val_pred)

        # Evaluate on holdout test set
        test_pred = model.predict(X_test)
        test_metrics = compute_metrics(y_test, test_pred)

        results[name] = {
            "validation": val_metrics,
            "test": test_metrics,
        }

    # Identify champion based on lowest Test RMSE (do not assume XGBoost wins)
    champion_name = min(results, key=lambda m: results[m]["test"]["rmse"])
    champion_model = fitted_models[champion_name]

    # Save champion baseline artifact and preprocessor
    artifact_payload = {
        "model_name": champion_name,
        "feature_group": feature_group,
        "model": champion_model,
        "preprocessor": data["preprocessor"],
        "metrics": results[champion_name],
    }
    joblib.dump(artifact_payload, MODELS_V1_DIR / "baseline_champion.joblib")

    # Save summary metrics report
    metrics_summary_path = RESEARCH_METRICS_DIR / "baseline_metrics.json"
    with open(metrics_summary_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "feature_group": feature_group,
                "champion": champion_name,
                "models": results,
            },
            f,
            indent=2,
        )

    # Save comparison CSV
    summary_rows = []
    for name, m in results.items():
        summary_rows.append({
            "model": name,
            "val_mae": m["validation"]["mae"],
            "val_rmse": m["validation"]["rmse"],
            "val_r2": m["validation"]["r2"],
            "val_mape": m["validation"]["mape"],
            "test_mae": m["test"]["mae"],
            "test_rmse": m["test"]["rmse"],
            "test_r2": m["test"]["r2"],
            "test_mape": m["test"]["mape"],
            "is_champion": name == champion_name,
        })
    df_comparison = pd.DataFrame(summary_rows).sort_values("test_rmse")
    df_comparison.to_csv(RESEARCH_METRICS_DIR / "baseline_comparison.csv", index=False)

    return {
        "champion": champion_name,
        "results": results,
        "comparison_table": df_comparison,
    }


if __name__ == "__main__":
    out = train_and_evaluate_baselines()
    print("\nBaseline Regressors Evaluation Complete:")
    print(out["comparison_table"].to_string(index=False))
    print(f"\nChampion Model: {out['champion']}")
