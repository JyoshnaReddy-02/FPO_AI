"""Standalone Research Evaluation & Publication-Grade Graph Generator for FPO AI.

Preserves all existing datasets, model artifacts, and production code untouched.
Performs two strictly isolated evaluations on the implemented ML pipeline:

  - Evaluation A (Original Pipeline Reproduction, Leakage-Affected):
      Train: 2005-2018 (n=1,512; includes 108 leaked year-2005 rows where
             hist_yield_lag_mean == round(yield_tonnes_per_ha, 3)).
      Val:   2019-2020 (n=216)
      Test:  2021-2023 (n=324)

  - Evaluation B (Leakage-Free Sensitivity Evaluation -- PRIMARY):
      Train: 2006-2018 (n=1,404; excludes affected year-2005 rows).
      Val:   2019-2020 (n=216)
      Test:  2021-2023 (n=324)

Tasks evaluated (only genuinely implemented tasks):
  1. Crop Yield Prediction (actual ML regression, unit: t/ha).
  2. Derived Crop Production / Supply (predicted_yield * cultivated_area_ha, unit: tonnes).

Not implemented (explicitly NOT fabricated):
  - Crop Price Prediction (no dataset, no model).
  - ML Demand Prediction (deterministic HCES benchmark / rule-based lookup).
  - Classification tasks (risk status is a deterministic +/-15% threshold rule).

All outputs are saved under D:/FPO_AI/results/.
"""

from __future__ import annotations

import json
import sys
import warnings
from pathlib import Path
from typing import Any, Dict, List, Tuple

warnings.filterwarnings("ignore", category=FutureWarning)
warnings.filterwarnings("ignore", category=UserWarning)

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker
import numpy as np
import pandas as pd
import seaborn as sns
import shap
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    ExtraTreesRegressor,
    GradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "processed" / "crop_yield_processed.csv"
RESULTS_DIR = BASE_DIR / "results"
METRICS_DIR = RESULTS_DIR / "metrics"
YIELD_GRAPH_DIR = RESULTS_DIR / "graphs" / "yield_prediction"
SUPPLY_GRAPH_DIR = RESULTS_DIR / "graphs" / "supply_production_derived"

TARGET_YIELD = "yield_tonnes_per_ha"
TARGET_PROD = "production_tonnes"
AREA_COL = "cultivated_area_ha"

FEATURE_GROUPS: Dict[str, Dict[str, Any]] = {
    "A": {
        "name": "Basic Ag Features",
        "categorical": ["state", "district", "crop", "season"],
        "numerical": ["cultivated_area_ha"],
    },
    "B": {
        "name": "Ag + Weather",
        "categorical": ["state", "district", "crop", "season"],
        "numerical": [
            "cultivated_area_ha",
            "rainfall_mm",
            "temp_max_c",
            "temp_min_c",
            "humidity_pct",
        ],
    },
    "C": {
        "name": "Ag + Weather + Soil",
        "categorical": ["state", "district", "crop", "season"],
        "numerical": [
            "cultivated_area_ha",
            "rainfall_mm",
            "temp_max_c",
            "temp_min_c",
            "humidity_pct",
            "soil_ph",
            "soil_nitrogen",
            "soil_phosphorus",
            "soil_potassium",
            "soil_oc_pct",
        ],
    },
    "D": {
        "name": "Ag + Weather + Soil + Historical Yield",
        "categorical": ["state", "district", "crop", "season"],
        "numerical": [
            "cultivated_area_ha",
            "rainfall_mm",
            "temp_max_c",
            "temp_min_c",
            "humidity_pct",
            "soil_ph",
            "soil_nitrogen",
            "soil_phosphorus",
            "soil_potassium",
            "soil_oc_pct",
            "hist_yield_lag_mean",
            "hist_yield_lag_std",
        ],
    },
}

PRIMARY_FAMILIES = [
    "Linear Regression (Ridge)",
    "Tuned Ridge",
    "Random Forest",
    "XGBoost",
    "Tuned XGBoost",
]

# Publication colorblind-safe palette (Okabe-Ito inspired)
MODEL_COLORS = {
    "Linear Regression (Ridge)": "#0072B2",
    "Tuned Ridge": "#56B4E9",
    "Random Forest": "#009E73",
    "Extra Trees": "#CC79A7",
    "Gradient Boosting": "#E69F00",
    "XGBoost": "#D55E00",
    "Tuned XGBoost": "#8C2D04",
}

MODEL_SHORT = {
    "Linear Regression (Ridge)": "Ridge\n(α=1.0)",
    "Tuned Ridge": "Tuned\nRidge",
    "Random Forest": "Random\nForest",
    "Extra Trees": "Extra\nTrees",
    "Gradient Boosting": "Gradient\nBoosting",
    "XGBoost": "XGBoost\n(base)",
    "Tuned XGBoost": "Tuned\nXGBoost",
}

# ---------------------------------------------------------------------------
# Styling
# ---------------------------------------------------------------------------
def configure_plot_style() -> None:
    sns.set_theme(style="whitegrid", context="paper")
    plt.rcParams.update({
        "figure.dpi": 150,
        "savefig.dpi": 300,
        "font.family": "DejaVu Sans",
        "font.size": 10,
        "axes.titlesize": 12.5,
        "axes.titleweight": "bold",
        "axes.labelsize": 10.5,
        "axes.labelweight": "bold",
        "xtick.labelsize": 9.2,
        "ytick.labelsize": 9.2,
        "legend.fontsize": 9.0,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.edgecolor": "#444444",
        "grid.alpha": 0.35,
        "grid.linestyle": "--",
    })


def save_fig(fig: plt.Figure, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=300, bbox_inches="tight", pad_inches=0.18, facecolor="white")
    plt.close(fig)


# ---------------------------------------------------------------------------
# Preprocessing & Metrics
# ---------------------------------------------------------------------------
def build_preprocessor(group_key: str = "D") -> ColumnTransformer:
    cfg = FEATURE_GROUPS[group_key]
    return ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), cfg["numerical"]),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cfg["categorical"]),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )


def get_feature_cols(group_key: str = "D") -> List[str]:
    cfg = FEATURE_GROUPS[group_key]
    return cfg["categorical"] + cfg["numerical"]


def clean_feature_name(raw_name: str) -> str:
    replacements = {
        "hist_yield_lag_mean": "Hist. Yield 3-Yr Lag Mean",
        "hist_yield_lag_std": "Hist. Yield 3-Yr Lag Std",
        "cultivated_area_ha": "Cultivated Area (ha)",
        "rainfall_mm": "Rainfall (mm)",
        "temp_max_c": "Max Temp (°C)",
        "temp_min_c": "Min Temp (°C)",
        "humidity_pct": "Humidity (%)",
        "soil_ph": "Soil pH",
        "soil_nitrogen": "Soil Nitrogen (kg/ha)",
        "soil_phosphorus": "Soil Phosphorus (kg/ha)",
        "soil_potassium": "Soil Potassium (kg/ha)",
        "soil_oc_pct": "Soil Organic Carbon (%)",
    }
    if raw_name in replacements:
        return replacements[raw_name]
    for prefix, label in [
        ("crop_", "Crop: "),
        ("season_", "Season: "),
        ("district_", "District: "),
        ("state_", "State: "),
    ]:
        if raw_name.startswith(prefix):
            return label + raw_name[len(prefix):]
    return raw_name


def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, Any]:
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    mae = float(mean_absolute_error(y_true, y_pred))
    mse = float(mean_squared_error(y_true, y_pred))
    rmse = float(np.sqrt(mse))
    r2 = float(r2_score(y_true, y_pred))

    zero_mask = np.abs(y_true) <= 1e-4
    non_zero = ~zero_mask
    if non_zero.any():
        mape = float(np.mean(np.abs((y_true[non_zero] - y_pred[non_zero]) / y_true[non_zero])) * 100.0)
    else:
        mape = float("nan")

    denom = float(np.sum(np.abs(y_true)))
    wape = float(np.sum(np.abs(y_true - y_pred)) / denom * 100.0) if denom > 0 else float("nan")

    return {
        "n": int(len(y_true)),
        "zeros_excluded_mape": int(zero_mask.sum()),
        "mae": round(mae, 4),
        "mse": round(mse, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4),
        "mape_pct": round(mape, 2),
        "wape_pct": round(wape, 2),
    }


def make_models(tuned_alpha: float) -> Dict[str, Any]:
    return {
        "Linear Regression (Ridge)": Ridge(alpha=1.0, random_state=42),
        "Tuned Ridge": Ridge(alpha=tuned_alpha, random_state=42),
        "Random Forest": RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
        "Extra Trees": ExtraTreesRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
        "Gradient Boosting": GradientBoostingRegressor(
            n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42
        ),
        "XGBoost": XGBRegressor(
            n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42, n_jobs=-1, verbosity=0
        ),
        "Tuned XGBoost": XGBRegressor(
            n_estimators=150,
            max_depth=4,
            learning_rate=0.06,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            n_jobs=-1,
            verbosity=0,
        ),
    }


def split_dataset(df: pd.DataFrame, exclude_2005: bool) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    work = df.copy()
    if exclude_2005:
        work = work[work["crop_year"] >= 2006].copy()

    train_df = work[work["crop_year"] <= 2018].copy().reset_index(drop=True)
    val_df = work[(work["crop_year"] >= 2019) & (work["crop_year"] <= 2020)].copy().reset_index(drop=True)
    test_df = work[work["crop_year"] >= 2021].copy().reset_index(drop=True)

    assert len(train_df) > 0 and len(val_df) > 0 and len(test_df) > 0
    assert train_df["crop_year"].max() < val_df["crop_year"].min()
    assert val_df["crop_year"].max() < test_df["crop_year"].min()
    return train_df, val_df, test_df


def tune_ridge_alpha(X_train: np.ndarray, y_train: np.ndarray, X_val: np.ndarray, y_val: np.ndarray) -> Tuple[float, List[Dict[str, float]]]:
    grid = [0.01, 0.1, 0.5, 1.0, 5.0, 10.0, 25.0, 50.0]
    best_alpha = 1.0
    best_rmse = float("inf")
    records = []
    for alpha in grid:
        m = Ridge(alpha=alpha, random_state=42).fit(X_train, y_train)
        pred_val = m.predict(X_val)
        rmse = float(np.sqrt(mean_squared_error(y_val, pred_val)))
        records.append({"alpha": alpha, "val_rmse": round(rmse, 4)})
        if rmse < best_rmse:
            best_rmse = rmse
            best_alpha = alpha
    return best_alpha, records


def run_evaluation_protocol(
    df: pd.DataFrame,
    eval_label: str,
    exclude_2005: bool,
    feature_group: str = "D",
) -> Dict[str, Any]:
    train_df, val_df, test_df = split_dataset(df, exclude_2005=exclude_2005)
    cols = get_feature_cols(feature_group)

    prep = build_preprocessor(feature_group)
    X_train = prep.fit_transform(train_df[cols])
    X_val = prep.transform(val_df[cols])
    X_test = prep.transform(test_df[cols])
    feature_names = list(prep.get_feature_names_out())

    y_train = train_df[TARGET_YIELD].values
    y_val = val_df[TARGET_YIELD].values
    y_test = test_df[TARGET_YIELD].values

    area_train = train_df[AREA_COL].values
    area_val = val_df[AREA_COL].values
    area_test = test_df[AREA_COL].values

    prod_train = train_df[TARGET_PROD].values
    prod_val = val_df[TARGET_PROD].values
    prod_test = test_df[TARGET_PROD].values

    # In Eval A, use exact experiments.py grid [0.01, 0.1, 0.5, 1.0, 5.0, 10.0] to verify reproduction
    if not exclude_2005:
        grid = [0.01, 0.1, 0.5, 1.0, 5.0, 10.0]
        best_alpha, best_rmse = 1.0, float("inf")
        alpha_curve = []
        for a in grid:
            r = Ridge(alpha=a, random_state=42).fit(X_train, y_train)
            vr = float(np.sqrt(mean_squared_error(y_val, r.predict(X_val))))
            alpha_curve.append({"alpha": a, "val_rmse": round(vr, 4)})
            if vr < best_rmse:
                best_rmse = vr
                best_alpha = a
    else:
        best_alpha, alpha_curve = tune_ridge_alpha(X_train, y_train, X_val, y_val)

    models = make_models(tuned_alpha=best_alpha)
    fitted_models: Dict[str, Any] = {}
    metrics_rows: List[Dict[str, Any]] = []
    yield_preds_test: Dict[str, np.ndarray] = {}
    yield_preds_val: Dict[str, np.ndarray] = {}
    yield_preds_train: Dict[str, np.ndarray] = {}
    prod_preds_test: Dict[str, np.ndarray] = {}
    per_crop_rows: List[Dict[str, Any]] = []

    for name, model in models.items():
        model.fit(X_train, y_train)
        fitted_models[name] = model

        p_tr = model.predict(X_train)
        p_va = model.predict(X_val)
        p_te = model.predict(X_test)

        yield_preds_train[name] = p_tr
        yield_preds_val[name] = p_va
        yield_preds_test[name] = p_te

        prod_p_tr = p_tr * area_train
        prod_p_va = p_va * area_val
        prod_p_te = p_te * area_test
        prod_preds_test[name] = prod_p_te

        m_tr_y = compute_regression_metrics(y_train, p_tr)
        m_va_y = compute_regression_metrics(y_val, p_va)
        m_te_y = compute_regression_metrics(y_test, p_te)

        m_tr_p = compute_regression_metrics(prod_train, prod_p_tr)
        m_va_p = compute_regression_metrics(prod_val, prod_p_va)
        m_te_p = compute_regression_metrics(prod_test, prod_p_te)

        hp_note = f"alpha={best_alpha}" if name == "Tuned Ridge" else (
            "alpha=1.0" if name == "Linear Regression (Ridge)" else (
                "n_est=150, depth=4, lr=0.06, sub=0.85, col=0.85" if name == "Tuned XGBoost" else "baseline"
            )
        )

        for task, unit, m_tr, m_va, m_te in [
            ("Yield Prediction (ML)", "t/ha", m_tr_y, m_va_y, m_te_y),
            ("Production / Supply (Derived)", "tonnes", m_tr_p, m_va_p, m_te_p),
        ]:
            for split_name, m_dict in [("train", m_tr), ("validation", m_va), ("test", m_te)]:
                metrics_rows.append({
                    "evaluation": eval_label,
                    "exclude_2005": exclude_2005,
                    "task": task,
                    "unit": unit,
                    "model": name,
                    "hyperparameters": hp_note,
                    "is_primary_family": name in PRIMARY_FAMILIES,
                    "split": split_name,
                    "n_samples": m_dict["n"],
                    "mae": m_dict["mae"],
                    "mse": m_dict["mse"],
                    "rmse": m_dict["rmse"],
                    "r2": m_dict["r2"],
                    "mape_pct": m_dict["mape_pct"],
                    "wape_pct": m_dict["wape_pct"],
                    "zeros_excluded_mape": m_dict["zeros_excluded_mape"],
                })

        # Per-crop held-out test metrics (Yield)
        for crop in sorted(test_df["crop"].unique()):
            mask = (test_df["crop"] == crop).values
            cm_y = compute_regression_metrics(y_test[mask], p_te[mask])
            cm_p = compute_regression_metrics(prod_test[mask], prod_p_te[mask])
            per_crop_rows.append({
                "evaluation": eval_label,
                "model": name,
                "crop": crop,
                "n_test": cm_y["n"],
                "yield_mae_t_ha": cm_y["mae"],
                "yield_mse_t_ha2": cm_y["mse"],
                "yield_rmse_t_ha": cm_y["rmse"],
                "yield_r2": cm_y["r2"],
                "yield_mape_pct": cm_y["mape_pct"],
                "yield_wape_pct": cm_y["wape_pct"],
                "prod_mae_tonnes": cm_p["mae"],
                "prod_rmse_tonnes": cm_p["rmse"],
                "prod_r2": cm_p["r2"],
                "prod_mape_pct": cm_p["mape_pct"],
            })

    return {
        "eval_label": eval_label,
        "exclude_2005": exclude_2005,
        "tuned_alpha": best_alpha,
        "alpha_curve": alpha_curve,
        "train_df": train_df,
        "val_df": val_df,
        "test_df": test_df,
        "X_train": X_train,
        "X_val": X_val,
        "X_test": X_test,
        "y_train": y_train,
        "y_val": y_val,
        "y_test": y_test,
        "prod_train": prod_train,
        "prod_val": prod_val,
        "prod_test": prod_test,
        "feature_names": feature_names,
        "preprocessor": prep,
        "models": fitted_models,
        "yield_preds_train": yield_preds_train,
        "yield_preds_val": yield_preds_val,
        "yield_preds_test": yield_preds_test,
        "prod_preds_test": prod_preds_test,
        "metrics_df": pd.DataFrame(metrics_rows),
        "per_crop_df": pd.DataFrame(per_crop_rows),
    }


def run_ablation_eval_b(df: pd.DataFrame) -> pd.DataFrame:
    train_df, val_df, test_df = split_dataset(df, exclude_2005=True)
    y_train = train_df[TARGET_YIELD].values
    y_val = val_df[TARGET_YIELD].values
    y_test = test_df[TARGET_YIELD].values

    rows = []
    for gk in ["A", "B", "C", "D"]:
        cols = get_feature_cols(gk)
        prep = build_preprocessor(gk)
        X_tr = prep.fit_transform(train_df[cols])
        X_va = prep.transform(val_df[cols])
        X_te = prep.transform(test_df[cols])

        candidates = {
            "Linear Regression (Ridge)": Ridge(alpha=1.0, random_state=42),
            "Random Forest": RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
            "Gradient Boosting": GradientBoostingRegressor(
                n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42
            ),
            "XGBoost": XGBRegressor(
                n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42, n_jobs=-1, verbosity=0
            ),
        }
        for mname, model in candidates.items():
            model.fit(X_tr, y_train)
            mv = compute_regression_metrics(y_val, model.predict(X_va))
            mt = compute_regression_metrics(y_test, model.predict(X_te))
            rows.append({
                "feature_group": gk,
                "group_name": FEATURE_GROUPS[gk]["name"],
                "num_raw_features": len(cols),
                "num_encoded_features": int(X_tr.shape[1]),
                "model": mname,
                "val_rmse": mv["rmse"],
                "val_r2": mv["r2"],
                "test_mae": mt["mae"],
                "test_mse": mt["mse"],
                "test_rmse": mt["rmse"],
                "test_r2": mt["r2"],
                "test_mape_pct": mt["mape_pct"],
                "test_wape_pct": mt["wape_pct"],
            })
    return pd.DataFrame(rows)


def compute_chronological_learning_curves(eval_b: Dict[str, Any], df_all: pd.DataFrame) -> pd.DataFrame:
    """Expanding-window chronological learning curves (2006..end_year -> Val 2019-2020)."""
    df_clean = df_all[df_all["crop_year"] >= 2006].copy()
    val_df = df_clean[(df_clean["crop_year"] >= 2019) & (df_clean["crop_year"] <= 2020)].copy()
    cols = get_feature_cols("D")
    y_val = val_df[TARGET_YIELD].values

    end_years = [2008, 2010, 2012, 2014, 2016, 2018]
    rows = []
    for ey in end_years:
        tr_sub = df_clean[df_clean["crop_year"] <= ey].copy()
        y_tr = tr_sub[TARGET_YIELD].values
        prep = build_preprocessor("D")
        X_tr = prep.fit_transform(tr_sub[cols])
        X_va = prep.transform(val_df[cols])

        models = {
            "Linear Regression (Ridge)": Ridge(alpha=1.0, random_state=42),
            "Random Forest": RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
            "XGBoost": XGBRegressor(
                n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42, n_jobs=-1, verbosity=0
            ),
        }
        for mname, model in models.items():
            model.fit(X_tr, y_tr)
            tr_rmse = float(np.sqrt(mean_squared_error(y_tr, model.predict(X_tr))))
            va_rmse = float(np.sqrt(mean_squared_error(y_val, model.predict(X_va))))
            tr_r2 = float(r2_score(y_tr, model.predict(X_tr)))
            va_r2 = float(r2_score(y_val, model.predict(X_va)))
            rows.append({
                "train_end_year": ey,
                "train_size": len(tr_sub),
                "model": mname,
                "train_rmse": round(tr_rmse, 4),
                "val_rmse": round(va_rmse, 4),
                "train_r2": round(tr_r2, 4),
                "val_r2": round(va_r2, 4),
            })
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# Plotting Functions
# ---------------------------------------------------------------------------
def plot_metric_bar(
    df_test: pd.DataFrame,
    metric_col: str,
    title: str,
    ylabel: str,
    out_path: Path,
    fmt: str = "{:.4f}",
    lower_is_better: bool = True,
    note_text: str = "",
) -> None:
    order = df_test.sort_values(metric_col, ascending=lower_is_better)["model"].tolist()
    vals = [float(df_test.loc[df_test["model"] == m, metric_col].iloc[0]) for m in order]
    labels = [MODEL_SHORT[m] for m in order]
    colors = [MODEL_COLORS[m] for m in order]

    fig, ax = plt.subplots(figsize=(9.5, 5.2))
    bars = ax.bar(labels, vals, color=colors, edgecolor="#222222", linewidth=0.7, width=0.62)

    ymin = min(0.0, min(vals) * 1.15)
    ymax = max(vals) * 1.18 if max(vals) > 0 else 0.1
    ax.set_ylim(ymin, ymax)

    for bar, v in zip(bars, vals):
        offset = (ymax - ymin) * 0.02
        va = "bottom" if v >= 0 else "top"
        y_pos = v + offset if v >= 0 else v - offset
        ax.text(bar.get_x() + bar.get_width() / 2, y_pos, fmt.format(v),
                ha="center", va=va, fontsize=8.8, fontweight="bold", color="#1f2937")

    direction = "Lower is better" if lower_is_better else "Higher is better"
    ax.set_title(f"{title}\n({direction} | Test Holdout 2021–2023, n={int(df_test['n_samples'].iloc[0])})", pad=14)
    ax.set_xlabel("Machine Learning Models")
    ax.set_ylabel(ylabel)
    ax.axhline(0, color="#333333", linewidth=0.8)

    if note_text:
        fig.text(0.5, -0.055, note_text, ha="center", fontsize=8.3, color="#555555", style="italic")

    save_fig(fig, out_path)


def plot_actual_vs_predicted(
    y_true: np.ndarray,
    preds_dict: Dict[str, np.ndarray],
    unit: str,
    title: str,
    out_path: Path,
    scale_factor: float = 1.0,
) -> None:
    models_to_plot = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]
    y_t = y_true / scale_factor
    fig, axes = plt.subplots(1, 3, figsize=(14.5, 4.7), sharex=True, sharey=True)

    lo = min(y_t.min(), min((preds_dict[m] / scale_factor).min() for m in models_to_plot))
    hi = max(y_t.max(), max((preds_dict[m] / scale_factor).max() for m in models_to_plot))
    pad = (hi - lo) * 0.06
    lo, hi = lo - pad, hi + pad

    for ax, mname in zip(axes, models_to_plot):
        y_p = preds_dict[mname] / scale_factor
        r2 = r2_score(y_t, y_p)
        rmse = np.sqrt(mean_squared_error(y_t, y_p))
        ax.scatter(y_t, y_p, alpha=0.58, s=26, color=MODEL_COLORS[mname], edgecolor="white", linewidth=0.3)
        ax.plot([lo, hi], [lo, hi], "--", color="#111111", linewidth=1.4, label="Perfect Prediction (y = x)")
        ax.set_xlim(lo, hi)
        ax.set_ylim(lo, hi)
        ax.set_title(f"{mname}\nRMSE = {rmse:.3f} {unit} | R² = {r2:.4f}", fontsize=10.5)
        ax.set_xlabel(f"Actual ({unit})")
        if ax is axes[0]:
            ax.set_ylabel(f"Predicted ({unit})")
        ax.legend(loc="upper left", frameon=True, fontsize=8.0)

    fig.suptitle(f"{title} (Evaluation B – Leakage-Free, Test 2021–2023)", fontsize=13.5, fontweight="bold", y=1.03)
    save_fig(fig, out_path)


def plot_residuals(
    y_true: np.ndarray,
    preds_dict: Dict[str, np.ndarray],
    unit: str,
    title: str,
    out_path: Path,
    scale_factor: float = 1.0,
) -> None:
    models_to_plot = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]
    y_t = y_true / scale_factor
    fig, axes = plt.subplots(1, 3, figsize=(14.5, 4.6), sharey=True)

    all_res = [y_t - (preds_dict[m] / scale_factor) for m in models_to_plot]
    rmax = max(np.abs(r).max() for r in all_res) * 1.12

    for ax, mname, res in zip(axes, models_to_plot, all_res):
        y_p = preds_dict[mname] / scale_factor
        mean_bias = float(np.mean(res))
        ax.scatter(y_p, res, alpha=0.58, s=26, color=MODEL_COLORS[mname], edgecolor="white", linewidth=0.3)
        ax.axhline(0, color="#111111", linestyle="--", linewidth=1.3, label="Zero Error")
        ax.axhline(mean_bias, color="#b91c1c", linestyle=":", linewidth=1.2, label=f"Mean Bias: {mean_bias:+.3f}")
        ax.set_ylim(-rmax, rmax)
        ax.set_title(mname, fontsize=10.8)
        ax.set_xlabel(f"Predicted ({unit})")
        if ax is axes[0]:
            ax.set_ylabel(f"Residual = Actual − Predicted ({unit})")
        ax.legend(loc="best", frameon=True, fontsize=8.0)

    fig.suptitle(f"{title} (Evaluation B – Leakage-Free, Test 2021–2023)", fontsize=13.5, fontweight="bold", y=1.03)
    save_fig(fig, out_path)


def plot_residual_distribution(
    y_true: np.ndarray,
    preds_dict: Dict[str, np.ndarray],
    unit: str,
    title: str,
    out_path: Path,
    scale_factor: float = 1.0,
) -> None:
    models_to_plot = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]
    y_t = y_true / scale_factor
    fig, axes = plt.subplots(1, 3, figsize=(14.5, 4.5), sharey=True)

    all_res = [y_t - (preds_dict[m] / scale_factor) for m in models_to_plot]
    rmax = max(np.abs(r).max() for r in all_res) * 1.1

    for ax, mname, res in zip(axes, models_to_plot, all_res):
        sns.histplot(res, bins=24, kde=True, color=MODEL_COLORS[mname], alpha=0.55, ax=ax, edgecolor="white")
        ax.axvline(0, color="#111111", linestyle="--", linewidth=1.3, label="Zero")
        ax.axvline(np.mean(res), color="#b91c1c", linestyle=":", linewidth=1.3, label=f"Mean: {np.mean(res):+.3f}")
        ax.set_xlim(-rmax, rmax)
        ax.set_title(f"{mname}\nStd = {np.std(res):.3f} {unit}", fontsize=10.5)
        ax.set_xlabel(f"Residual ({unit})")
        if ax is axes[0]:
            ax.set_ylabel("Frequency (Test Samples)")
        ax.legend(loc="upper left", frameon=True, fontsize=8.0)

    fig.suptitle(f"{title} (Evaluation B – Leakage-Free, Test 2021–2023)", fontsize=13.5, fontweight="bold", y=1.03)
    save_fig(fig, out_path)


def plot_yield_time_series(eval_b: Dict[str, Any], out_path: Path) -> None:
    tr = eval_b["train_df"].copy()
    va = eval_b["val_df"].copy()
    te = eval_b["test_df"].copy()

    models_to_plot = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]
    for m in models_to_plot:
        va[m] = eval_b["yield_preds_val"][m]
        te[m] = eval_b["yield_preds_test"][m]

    crops = sorted(te["crop"].unique())
    fig, axes = plt.subplots(2, 3, figsize=(15.5, 8.6), sharex=True)
    axes = axes.flatten()

    for ax, crop in zip(axes, crops):
        tr_c = tr[tr["crop"] == crop].groupby("crop_year")[TARGET_YIELD].mean()
        va_c = va[va["crop"] == crop].groupby("crop_year")[TARGET_YIELD].mean()
        te_c = te[te["crop"] == crop].groupby("crop_year")[TARGET_YIELD].mean()

        hist_years = pd.concat([tr_c, va_c, te_c]).sort_index()
        ax.plot(hist_years.index, hist_years.values, "-o", color="#111827", linewidth=1.8, markersize=3.5, label="Actual Mean Yield")

        for m in models_to_plot:
            pred_yr = pd.concat([
                va[va["crop"] == crop].groupby("crop_year")[m].mean(),
                te[te["crop"] == crop].groupby("crop_year")[m].mean(),
            ]).sort_index()
            ax.plot(pred_yr.index, pred_yr.values, "--s", color=MODEL_COLORS[m], linewidth=1.5, markersize=3.8, label=MODEL_SHORT[m].replace("\n", " "))

        ax.axvspan(2018.5, 2020.5, color="#fef3c7", alpha=0.45, zorder=0)
        ax.axvspan(2020.5, 2023.4, color="#dbeafe", alpha=0.45, zorder=0)
        ax.axvline(2018.5, color="#92400e", linestyle=":", linewidth=1.0)
        ax.axvline(2020.5, color="#1e40af", linestyle=":", linewidth=1.0)

        ax.set_title(crop, fontsize=10.8)
        ax.set_ylabel("Mean Yield (t/ha)")
        ax.xaxis.set_major_locator(mticker.MultipleLocator(4))

    for ax in axes[3:]:
        ax.set_xlabel("Crop Year")

    handles, labels = axes[0].get_legend_handles_labels()
    # Add shading legend entries (explicitly labeling Training 2006–2018)
    from matplotlib.patches import Patch
    handles.extend([
        Patch(facecolor="#ffffff", edgecolor="#9ca3af", linewidth=0.8, label="Training (2006–2018)"),
        Patch(facecolor="#fef3c7", edgecolor="#d97706", linewidth=0.6, alpha=0.6, label="Validation (2019–2020)"),
        Patch(facecolor="#dbeafe", edgecolor="#2563eb", linewidth=0.6, alpha=0.6, label="Test Holdout (2021–2023)"),
    ])
    labels.extend(["Training (2006–2018)", "Validation (2019–2020)", "Test Holdout (2021–2023)"])

    fig.legend(handles, labels, loc="upper center", bbox_to_anchor=(0.5, 0.995), ncol=7, frameon=True, fontsize=8.3)
    fig.suptitle("Crop Yield Prediction – Chronological Actual vs. Predicted Annual Mean Yield (2006–2023, Evaluation B)",
                 fontsize=13.5, fontweight="bold", y=1.045)
    save_fig(fig, out_path)


def plot_supply_time_series(eval_b: Dict[str, Any], out_path: Path) -> None:
    tr = eval_b["train_df"].copy()
    va = eval_b["val_df"].copy()
    te = eval_b["test_df"].copy()
    models_to_plot = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]

    for m in models_to_plot:
        va[m] = eval_b["yield_preds_val"][m] * va[AREA_COL]
        te[m] = eval_b["yield_preds_test"][m] * te[AREA_COL]

    actual_all = pd.concat([tr, va, te]).groupby("crop_year")[TARGET_PROD].sum() / 1000.0  # thousand tonnes
    fig, ax = plt.subplots(figsize=(11.5, 5.2))
    ax.plot(actual_all.index, actual_all.values, "-o", color="#111827", linewidth=2.1, markersize=5, label="Actual Total Production")

    for m in models_to_plot:
        pred_yr = pd.concat([
            va.groupby("crop_year")[m].sum(),
            te.groupby("crop_year")[m].sum(),
        ]).sort_index() / 1000.0
        ax.plot(pred_yr.index, pred_yr.values, "--s", color=MODEL_COLORS[m], linewidth=1.8, markersize=5.2, label=f"{m} (Derived)")

    from matplotlib.patches import Patch
    ax.plot([], [], " ", label="")  # spacer alignment avoided by custom handles below
    ax.axvspan(2018.5, 2020.5, color="#fef3c7", alpha=0.5)
    ax.axvspan(2020.5, 2023.4, color="#dbeafe", alpha=0.5)
    ax.axvline(2018.5, color="#92400e", linestyle=":", linewidth=1.1)
    ax.axvline(2020.5, color="#1e40af", linestyle=":", linewidth=1.1)

    handles, labels = ax.get_legend_handles_labels()
    # Filter out spacer if present
    clean_pairs = [(h, l) for h, l in zip(handles, labels) if l]
    handles, labels = zip(*clean_pairs) if clean_pairs else ([], [])
    handles = list(handles) + [
        Patch(facecolor="#ffffff", edgecolor="#9ca3af", linewidth=0.8, label="Training (2006–2018)"),
        Patch(facecolor="#fef3c7", edgecolor="#d97706", linewidth=0.6, alpha=0.6, label="Validation (2019–2020)"),
        Patch(facecolor="#dbeafe", edgecolor="#2563eb", linewidth=0.6, alpha=0.6, label="Test Holdout (2021–2023)"),
    ]
    labels = list(labels) + ["Training (2006–2018)", "Validation (2019–2020)", "Test Holdout (2021–2023)"]

    ax.set_title("Derived Crop Production / Supply – Annual Aggregate Actual vs. Predicted (2006–2023)\n"
                 "(Derived as Predicted Yield × Cultivated Area across 9 districts & 6 crops; Evaluation B)")
    ax.set_xlabel("Crop Year")
    ax.set_ylabel("Total Production (Thousand Tonnes)")
    ax.xaxis.set_major_locator(mticker.MultipleLocator(2))
    ax.legend(handles, labels, loc="best", frameon=True, ncol=2, fontsize=8.4)
    save_fig(fig, out_path)


def plot_tree_feature_importance(eval_b: Dict[str, Any], out_path: Path) -> pd.DataFrame:
    fnames = [clean_feature_name(f) for f in eval_b["feature_names"]]
    rf_imp = eval_b["models"]["Random Forest"].feature_importances_
    xgb_imp = eval_b["models"]["XGBoost"].feature_importances_

    df_imp = pd.DataFrame({
        "raw_feature": eval_b["feature_names"],
        "feature": fnames,
        "rf_importance": rf_imp,
        "xgb_importance": xgb_imp,
    })

    fig, axes = plt.subplots(1, 2, figsize=(16.5, 6.4))
    for ax, col, title, color in [
        (axes[0], "rf_importance", "Random Forest – Top 15 Features\n(Mean Decrease in Impurity)", MODEL_COLORS["Random Forest"]),
        (axes[1], "xgb_importance", "XGBoost – Top 15 Features\n(Gain-Based Relative Importance)", MODEL_COLORS["XGBoost"]),
    ]:
        top = df_imp.sort_values(col, ascending=False).head(15).sort_values(col, ascending=True)
        bars = ax.barh(top["feature"], top[col], color=color, edgecolor="#222222", linewidth=0.5)
        ax.set_title(title, fontsize=11.2)
        ax.set_xlabel("Relative Feature Importance (sum = 1.0)")
        xmax = top[col].max() * 1.22
        ax.set_xlim(0, xmax)
        for b, v in zip(bars, top[col]):
            ax.text(v + xmax * 0.015, b.get_y() + b.get_height() / 2, f"{v:.4f}",
                    va="center", fontsize=8.0, color="#1f2937")

    fig.subplots_adjust(wspace=0.55)
    fig.suptitle("Tree-Based Feature Importance – Crop Yield Prediction (Evaluation B, Group D)",
                 fontsize=13.5, fontweight="bold", y=1.02)
    save_fig(fig, out_path)
    return df_imp


def plot_permutation_importance(eval_b: Dict[str, Any], out_path: Path) -> pd.DataFrame:
    fnames = [clean_feature_name(f) for f in eval_b["feature_names"]]
    X_test, y_test = eval_b["X_test"], eval_b["y_test"]
    models_to_check = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]

    perm_records = []
    fig, axes = plt.subplots(1, 3, figsize=(20.0, 5.9))
    for ax, mname in zip(axes, models_to_check):
        res = permutation_importance(
            eval_b["models"][mname], X_test, y_test,
            n_repeats=15, random_state=42, scoring="neg_root_mean_squared_error", n_jobs=-1
        )
        # Positive = RMSE increase when shuffled (more important)
        imp_mean = res.importances_mean
        imp_std = res.importances_std
        for raw_f, clean_f, mu, sd in zip(eval_b["feature_names"], fnames, imp_mean, imp_std):
            perm_records.append({
                "model": mname,
                "raw_feature": raw_f,
                "feature": clean_f,
                "rmse_increase_mean": round(float(mu), 5),
                "rmse_increase_std": round(float(sd), 5),
            })

        idx = np.argsort(imp_mean)[-10:]
        ax.barh(
            [fnames[i] for i in idx],
            imp_mean[idx],
            xerr=imp_std[idx],
            color=MODEL_COLORS[mname],
            edgecolor="#222222",
            linewidth=0.5,
            capsize=2.5,
        )
        ax.axvline(0, color="#111111", linewidth=0.8)
        ax.set_title(mname, fontsize=10.8)
        ax.set_xlabel("RMSE Increase When Shuffled (t/ha)")

    fig.subplots_adjust(wspace=0.72)
    fig.suptitle("Held-Out Test Permutation Importance – Top 10 Features per Model (2021–2023, Evaluation B)",
                 fontsize=13.2, fontweight="bold", y=1.02)
    save_fig(fig, out_path)
    return pd.DataFrame(perm_records)


def plot_ridge_shap_importance(eval_b: Dict[str, Any], out_path: Path) -> pd.DataFrame:
    ridge_model = eval_b["models"]["Linear Regression (Ridge)"]
    rng = np.random.default_rng(42)
    bg_idx = rng.choice(eval_b["X_train"].shape[0], size=min(200, eval_b["X_train"].shape[0]), replace=False)
    explainer = shap.LinearExplainer(ridge_model, eval_b["X_train"][bg_idx])
    shap_vals = explainer.shap_values(eval_b["X_test"])
    mean_abs = np.mean(np.abs(shap_vals), axis=0)

    df_shap = pd.DataFrame({
        "raw_feature": eval_b["feature_names"],
        "feature": [clean_feature_name(f) for f in eval_b["feature_names"]],
        "mean_abs_shap_t_ha": mean_abs,
    }).sort_values("mean_abs_shap_t_ha", ascending=False).reset_index(drop=True)

    top = df_shap.head(15).sort_values("mean_abs_shap_t_ha", ascending=True)
    fig, ax = plt.subplots(figsize=(9.5, 6.0))
    bars = ax.barh(top["feature"], top["mean_abs_shap_t_ha"], color=MODEL_COLORS["Linear Regression (Ridge)"], edgecolor="#222222", linewidth=0.5)
    xmax = top["mean_abs_shap_t_ha"].max() * 1.18
    ax.set_xlim(0, xmax)
    for b, v in zip(bars, top["mean_abs_shap_t_ha"]):
        ax.text(v + xmax * 0.015, b.get_y() + b.get_height() / 2, f"{v:.4f}", va="center", fontsize=8.4)
    ax.set_title("Ridge Regression (α=1.0) – Global SHAP Feature Importance\n(Mean |SHAP Value| on Held-Out Test 2021–2023, Evaluation B)")
    ax.set_xlabel("Mean |SHAP Value| (tonnes/ha)")
    save_fig(fig, out_path)
    return df_shap


def plot_learning_curves(lc_df: pd.DataFrame, out_path: Path) -> None:
    models_to_plot = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]
    fig, axes = plt.subplots(1, 3, figsize=(15.5, 4.9), sharey=True)

    for ax, mname in zip(axes, models_to_plot):
        sub = lc_df[lc_df["model"] == mname].sort_values("train_size")
        ax.plot(sub["train_size"], sub["train_rmse"], "-o", color=MODEL_COLORS[mname], linewidth=2.0, label="Training RMSE")
        ax.plot(sub["train_size"], sub["val_rmse"], "--s", color="#111827", linewidth=2.0, label="Validation RMSE (2019–2020)")
        ax.fill_between(sub["train_size"], sub["train_rmse"], sub["val_rmse"], color=MODEL_COLORS[mname], alpha=0.12)
        ax.set_title(mname, fontsize=10.8)
        ax.set_xlabel("Training Set Size (2006→2018)")
        if ax is axes[0]:
            ax.set_ylabel("RMSE (tonnes/ha)")
        ax.legend(loc="best", frameon=True, fontsize=8.2)
        first_r = sub.iloc[0]
        last_r = sub.iloc[-1]
        ax.annotate(f"{int(first_r['train_end_year'])}", (first_r["train_size"], first_r["val_rmse"]),
                    textcoords="offset points", xytext=(0, 8), ha="center", fontsize=7.8, color="#374151")
        y_off = -13 if last_r["val_rmse"] < last_r["train_rmse"] else 8
        ax.annotate(f"{int(last_r['train_end_year'])}", (last_r["train_size"], last_r["val_rmse"]),
                    textcoords="offset points", xytext=(0, y_off), ha="center", fontsize=7.8, color="#374151")

    fig.subplots_adjust(wspace=0.16)
    fig.suptitle("Chronological Expanding-Window Learning Curves – Crop Yield Prediction (Evaluation B)",
                 fontsize=13.2, fontweight="bold", y=1.03)
    save_fig(fig, out_path)


def plot_per_crop_breakdown(per_crop_b: pd.DataFrame, out_path: Path) -> None:
    models = ["Linear Regression (Ridge)", "Random Forest", "XGBoost"]
    sub = per_crop_b[per_crop_b["model"].isin(models)].copy()
    crops = sorted(sub["crop"].unique())
    x = np.arange(len(crops))
    width = 0.25

    fig, axes = plt.subplots(1, 2, figsize=(15.4, 5.8))

    for idx, m in enumerate(models):
        m_sub = sub[sub["model"] == m].set_index("crop").loc[crops]
        offset = (idx - 1) * width
        axes[0].bar(x + offset, m_sub["yield_rmse_t_ha"], width, color=MODEL_COLORS[m], edgecolor="#222", linewidth=0.5, label=m)
        b2 = axes[1].bar(x + offset, m_sub["yield_r2"], width, color=MODEL_COLORS[m], edgecolor="#222", linewidth=0.5, label=m)
        for bar, v in zip(b2, m_sub["yield_r2"]):
            va = "bottom" if v >= 0 else "top"
            dy = 0.03 if v >= 0 else -0.03
            axes[1].text(bar.get_x() + bar.get_width() / 2, v + dy, f"{v:.2f}",
                         ha="center", va=va, fontsize=7.1, fontweight="bold", rotation=90)

    short_crops = [c.replace(" (Peanut)", "").replace(" (Rice)", "").replace(" (Corn)", "").replace(" (Urad)", "").replace(" (Moong)", "") for c in crops]
    axes[0].set_xticks(x)
    axes[0].set_xticklabels(short_crops)
    axes[0].set_ylabel("Test RMSE (tonnes/ha)")
    axes[0].set_title("Per-Crop Test RMSE (Lower is Better)")
    axes[0].set_ylim(0, sub["yield_rmse_t_ha"].max() * 1.15)

    axes[1].set_xticks(x)
    axes[1].set_xticklabels(short_crops)
    axes[1].axhline(0, color="#111111", linewidth=1.1, linestyle="--")
    axes[1].set_ylabel("Within-Crop Test R² Score")
    axes[1].set_title("Within-Crop Test R² (Exposing Negative Values)")
    r2_min = min(-0.1, sub["yield_r2"].min() - 0.36)
    r2_max = max(0.25, sub["yield_r2"].max() + 0.32)
    axes[1].set_ylim(r2_min, r2_max)

    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="upper center", bbox_to_anchor=(0.5, 0.99), ncol=3, frameon=True, fontsize=9.2)
    fig.subplots_adjust(wspace=0.22, top=0.84)
    fig.suptitle("Per-Crop Test Performance Breakdown (2021–2023, Evaluation B) – Simpson's Paradox Diagnostic",
                 fontsize=13.2, fontweight="bold", y=1.06)
    save_fig(fig, out_path)


def plot_feature_ablation(ablation_df: pd.DataFrame, out_path: Path) -> None:
    groups = ["A", "B", "C", "D"]
    group_labels = [f"Group {g}\n{FEATURE_GROUPS[g]['name'].replace(' + ', '\n+ ')}" for g in groups]
    models = ["Linear Regression (Ridge)", "Random Forest", "Gradient Boosting", "XGBoost"]
    x = np.arange(len(groups))
    width = 0.20

    fig, ax = plt.subplots(figsize=(11.2, 5.4))
    for i, m in enumerate(models):
        sub = ablation_df[ablation_df["model"] == m].set_index("feature_group").loc[groups]
        bars = ax.bar(x + (i - 1.5) * width, sub["test_rmse"], width, color=MODEL_COLORS[m],
                      edgecolor="#222", linewidth=0.5, label=m)
        for b, v in zip(bars, sub["test_rmse"]):
            ax.text(b.get_x() + b.get_width() / 2, v + 0.005, f"{v:.3f}",
                    ha="center", va="bottom", fontsize=7.2, rotation=90)

    ax.set_xticks(x)
    ax.set_xticklabels(group_labels, fontsize=8.7)
    ax.set_ylabel("Test RMSE (tonnes/ha)")
    ax.set_ylim(0.38, ablation_df["test_rmse"].max() * 1.13)
    ax.set_title("Feature Group Ablation Study – Evaluation B (Leakage-Free, Test 2021–2023)")
    ax.legend(loc="upper right", frameon=True, ncol=2)
    save_fig(fig, out_path)


def plot_leakage_comparison(eval_a_test: pd.DataFrame, eval_b_test: pd.DataFrame, out_path: Path) -> None:
    models = [
        "Linear Regression (Ridge)",
        "Tuned Ridge",
        "Random Forest",
        "Extra Trees",
        "Gradient Boosting",
        "XGBoost",
        "Tuned XGBoost",
    ]
    x = np.arange(len(models))
    width = 0.36

    a_sub = eval_a_test.set_index("model").loc[models]
    b_sub = eval_b_test.set_index("model").loc[models]

    fig, axes = plt.subplots(1, 2, figsize=(14.5, 5.1))
    for ax, col, ylabel, title in [
        (axes[0], "rmse", "Test RMSE (t/ha)", "Test RMSE: Eval A vs. Eval B"),
        (axes[1], "r2", "Test R² Score", "Test R²: Eval A vs. Eval B"),
    ]:
        ba = ax.bar(x - width / 2, a_sub[col], width, color="#94a3b8", edgecolor="#1e293b", linewidth=0.5,
                    label="Eval A (Original, incl. leaked 2005)")
        bb = ax.bar(x + width / 2, b_sub[col], width, color="#0284c7", edgecolor="#1e293b", linewidth=0.5,
                    label="Eval B (Leakage-Free, excl. 2005)")
        for b, v in zip(ba, a_sub[col]):
            ax.text(b.get_x() + b.get_width() / 2, v, f"{v:.4f}", ha="center", va="bottom", fontsize=6.7, rotation=90)
        for b, v in zip(bb, b_sub[col]):
            ax.text(b.get_x() + b.get_width() / 2, v, f"{v:.4f}", ha="center", va="bottom", fontsize=6.7, rotation=90)
        ax.set_xticks(x)
        ax.set_xticklabels([MODEL_SHORT[m] for m in models], fontsize=8.5)
        ax.set_ylabel(ylabel)
        ax.set_title(title)
        if col == "rmse":
            ax.set_ylim(0.42, max(a_sub[col].max(), b_sub[col].max()) * 1.15)
        else:
            ax.set_ylim(0.89, 0.965)
        ax.legend(loc="best", frameon=True, fontsize=8.0)

    fig.suptitle("Target Leakage Sensitivity Analysis – Impact of Excluding Year 2005 From Training (Test 2021–2023)",
                 fontsize=13.0, fontweight="bold", y=1.02)
    save_fig(fig, out_path)


# ---------------------------------------------------------------------------
# Main Runner
# ---------------------------------------------------------------------------
def main() -> None:
    configure_plot_style()
    METRICS_DIR.mkdir(parents=True, exist_ok=True)
    YIELD_GRAPH_DIR.mkdir(parents=True, exist_ok=True)
    SUPPLY_GRAPH_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(DATA_PATH)
    print(f"Loaded dataset: {DATA_PATH.name} ({df.shape[0]} rows x {df.shape[1]} cols)")

    # Leakage verification audit on raw processed CSV
    yr2005 = df[df["crop_year"] == 2005]
    leaked_2005 = int((yr2005["hist_yield_lag_mean"] == yr2005["yield_tonnes_per_ha"].round(3)).sum())
    df_post = df[df["crop_year"] >= 2006]
    coinc_post = int((df_post["hist_yield_lag_mean"] == df_post["yield_tonnes_per_ha"].round(3)).sum())
    print(f"Leakage audit: 2005 exact matches = {leaked_2005}/{len(yr2005)}; post-2005 coincidental matches = {coinc_post}/{len(df_post)}")

    # Run Evaluation A & Evaluation B
    eval_a = run_evaluation_protocol(df, eval_label="Eval_A_Original_Leaked2005", exclude_2005=False)
    eval_b = run_evaluation_protocol(df, eval_label="Eval_B_LeakageFree", exclude_2005=True)
    print(f"Eval A Tuned Ridge alpha (selected on val): {eval_a['tuned_alpha']} | curve: {eval_a['alpha_curve']}")
    print(f"Eval B Tuned Ridge alpha (selected on val): {eval_b['tuned_alpha']} | curve: {eval_b['alpha_curve']}")

    # Combine metrics
    detailed_df = pd.concat([eval_a["metrics_df"], eval_b["metrics_df"]], ignore_index=True)
    detailed_df.to_csv(METRICS_DIR / "detailed_evaluation_results.csv", index=False)

    # Task-specific held-out test CSVs (Evaluation B primary + Eval A reference)
    yield_b_test = eval_b["metrics_df"][
        (eval_b["metrics_df"]["task"] == "Yield Prediction (ML)") & (eval_b["metrics_df"]["split"] == "test")
    ].sort_values("rmse").reset_index(drop=True)
    yield_b_test.to_csv(METRICS_DIR / "yield_metrics.csv", index=False)

    supply_b_test = eval_b["metrics_df"][
        (eval_b["metrics_df"]["task"] == "Production / Supply (Derived)") & (eval_b["metrics_df"]["split"] == "test")
    ].sort_values("rmse").reset_index(drop=True)
    supply_b_test.to_csv(METRICS_DIR / "supply_production_metrics.csv", index=False)

    # Model comparison CSV (Eval B test metrics for both tasks)
    model_comp_df = detailed_df[
        (detailed_df["evaluation"] == "Eval_B_LeakageFree") & (detailed_df["split"] == "test")
    ].sort_values(["task", "rmse"]).reset_index(drop=True)
    model_comp_df.to_csv(METRICS_DIR / "model_comparison.csv", index=False)

    # Leakage sensitivity table (Eval A vs Eval B on Test)
    a_y_te = eval_a["metrics_df"][
        (eval_a["metrics_df"]["task"] == "Yield Prediction (ML)") & (eval_a["metrics_df"]["split"] == "test")
    ].set_index("model")
    b_y_te = yield_b_test.set_index("model")
    sens_rows = []
    for m in a_y_te.index:
        sens_rows.append({
            "model": m,
            "eval_a_train_n": 1512,
            "eval_b_train_n": 1404,
            "eval_a_mae": a_y_te.loc[m, "mae"],
            "eval_b_mae": b_y_te.loc[m, "mae"],
            "delta_mae_b_minus_a": round(float(b_y_te.loc[m, "mae"] - a_y_te.loc[m, "mae"]), 4),
            "eval_a_rmse": a_y_te.loc[m, "rmse"],
            "eval_b_rmse": b_y_te.loc[m, "rmse"],
            "delta_rmse_b_minus_a": round(float(b_y_te.loc[m, "rmse"] - a_y_te.loc[m, "rmse"]), 4),
            "eval_a_r2": a_y_te.loc[m, "r2"],
            "eval_b_r2": b_y_te.loc[m, "r2"],
            "delta_r2_b_minus_a": round(float(b_y_te.loc[m, "r2"] - a_y_te.loc[m, "r2"]), 4),
            "eval_a_mape_pct": a_y_te.loc[m, "mape_pct"],
            "eval_b_mape_pct": b_y_te.loc[m, "mape_pct"],
            "eval_b_wape_pct": b_y_te.loc[m, "wape_pct"],
        })
    sens_df = pd.DataFrame(sens_rows).sort_values("eval_b_rmse").reset_index(drop=True)
    sens_df.to_csv(METRICS_DIR / "leakage_sensitivity.csv", index=False)

    # Per-crop metrics
    per_crop_all = pd.concat([eval_a["per_crop_df"], eval_b["per_crop_df"]], ignore_index=True)
    per_crop_all.to_csv(METRICS_DIR / "per_crop_metrics.csv", index=False)

    # Export actual held-out test predictions (Evaluation B)
    pred_out = eval_b["test_df"][["state", "district", "crop", "season", "crop_year", AREA_COL, TARGET_YIELD, TARGET_PROD]].copy()
    for m in ["Linear Regression (Ridge)", "Tuned Ridge", "Random Forest", "Extra Trees", "Gradient Boosting", "XGBoost", "Tuned XGBoost"]:
        safe = m.lower().replace(" ", "_").replace("(", "").replace(")", "")
        pred_out[f"pred_yield_{safe}"] = np.round(eval_b["yield_preds_test"][m], 4)
    pred_out.to_csv(METRICS_DIR / "test_predictions_eval_b.csv", index=False)

    # Feature Ablation (Eval B)
    ablation_b = run_ablation_eval_b(df)
    ablation_b.to_csv(METRICS_DIR / "feature_ablation_eval_b.csv", index=False)

    # Chronological Learning Curves (Eval B)
    lc_df = compute_chronological_learning_curves(eval_b, df)
    lc_df.to_csv(METRICS_DIR / "learning_curves_eval_b.csv", index=False)

    # -----------------------------------------------------------------------
    # Generate Graphs: Yield Prediction (ML Task)
    # -----------------------------------------------------------------------
    print("Generating Yield Prediction graphs (300 DPI)...")
    # Deduplicate Tuned Ridge (alpha=1.0, identical to baseline Ridge) for Evaluation B primary charts
    yield_b_unique = yield_b_test[yield_b_test["model"] != "Tuned Ridge"].copy()
    dedup_note = "6 unique configurations shown (validation tuning selected Ridge α=1.0, identical to baseline Ridge)."
    plot_metric_bar(yield_b_unique, "mae", "Yield Prediction – MAE Comparison (Evaluation B)", "MAE (tonnes/ha)",
                    YIELD_GRAPH_DIR / "mae_comparison.png", "{:.4f}", True,
                    "Evaluation B excludes leaked year-2005 rows; " + dedup_note)
    plot_metric_bar(yield_b_unique, "mse", "Yield Prediction – MSE Comparison (Evaluation B)", "MSE ((tonnes/ha)²)",
                    YIELD_GRAPH_DIR / "mse_comparison.png", "{:.4f}", True, dedup_note)
    plot_metric_bar(yield_b_unique, "rmse", "Yield Prediction – RMSE Comparison (Evaluation B)", "RMSE (tonnes/ha)",
                    YIELD_GRAPH_DIR / "rmse_comparison.png", "{:.4f}", True, dedup_note)
    plot_metric_bar(yield_b_unique, "r2", "Yield Prediction – Pooled R² Score Comparison (Evaluation B)", "R² Score (Pooled Across 6 Crops)",
                    YIELD_GRAPH_DIR / "r2_comparison.png", "{:.4f}", False,
                    "Caution: Pooled R² reflects inter-crop scale variance; see per_crop_r2_rmse.png. " + dedup_note)
    plot_metric_bar(yield_b_unique, "mape_pct", "Yield Prediction – MAPE Comparison (Evaluation B)", "MAPE (%)",
                    YIELD_GRAPH_DIR / "mape_comparison.png", "{:.2f}%", True,
                    "No zero actual yields present (min actual test yield = 0.7338 t/ha, max = 7.4584 t/ha). " + dedup_note)
    plot_metric_bar(yield_b_unique, "wape_pct", "Yield Prediction – WAPE Comparison (Evaluation B)", "WAPE (%)",
                    YIELD_GRAPH_DIR / "wape_comparison.png", "{:.2f}%", True, dedup_note)

    plot_actual_vs_predicted(eval_b["y_test"], eval_b["yield_preds_test"], "t/ha",
                             "Yield Prediction – Actual vs. Predicted Values", YIELD_GRAPH_DIR / "actual_vs_predicted.png")
    plot_residuals(eval_b["y_test"], eval_b["yield_preds_test"], "t/ha",
                   "Yield Prediction – Residual Analysis", YIELD_GRAPH_DIR / "residual_plot.png")
    plot_residual_distribution(eval_b["y_test"], eval_b["yield_preds_test"], "t/ha",
                               "Yield Prediction – Residual Distribution", YIELD_GRAPH_DIR / "residual_distribution.png")
    plot_yield_time_series(eval_b, YIELD_GRAPH_DIR / "time_series_forecast.png")

    tree_imp_df = plot_tree_feature_importance(eval_b, YIELD_GRAPH_DIR / "feature_importance.png")
    perm_imp_df = plot_permutation_importance(eval_b, YIELD_GRAPH_DIR / "permutation_importance.png")
    shap_df = plot_ridge_shap_importance(eval_b, YIELD_GRAPH_DIR / "shap_importance_ridge.png")

    # Save importance summaries
    tree_imp_df.sort_values("rf_importance", ascending=False).to_csv(METRICS_DIR / "tree_feature_importance_eval_b.csv", index=False)
    perm_imp_df.to_csv(METRICS_DIR / "permutation_importance_eval_b.csv", index=False)
    shap_df.to_csv(METRICS_DIR / "ridge_shap_importance_eval_b.csv", index=False)

    plot_learning_curves(lc_df, YIELD_GRAPH_DIR / "learning_curve.png")
    plot_per_crop_breakdown(eval_b["per_crop_df"], YIELD_GRAPH_DIR / "per_crop_r2_rmse.png")
    plot_feature_ablation(ablation_b, YIELD_GRAPH_DIR / "feature_ablation.png")
    plot_leakage_comparison(a_y_te.reset_index(), yield_b_test, YIELD_GRAPH_DIR / "leakage_comparison.png")

    # -----------------------------------------------------------------------
    # Generate Graphs: Derived Production / Supply (Predicted Yield × Area)
    # -----------------------------------------------------------------------
    print("Generating Derived Production / Supply graphs (300 DPI)...")
    supply_b_unique = supply_b_test[supply_b_test["model"] != "Tuned Ridge"].copy()
    derived_note = "Derived metric: Predicted Production = Predicted Yield × Cultivated Area. " + dedup_note
    plot_metric_bar(supply_b_unique, "mae", "Derived Production / Supply – MAE Comparison (Evaluation B)", "MAE (tonnes)",
                    SUPPLY_GRAPH_DIR / "mae_comparison.png", "{:,.0f}", True, derived_note)
    plot_metric_bar(supply_b_unique, "mse", "Derived Production / Supply – MSE Comparison (Evaluation B)", "MSE (tonnes²)",
                    SUPPLY_GRAPH_DIR / "mse_comparison.png", "{:.2e}", True, derived_note)
    plot_metric_bar(supply_b_unique, "rmse", "Derived Production / Supply – RMSE Comparison (Evaluation B)", "RMSE (tonnes)",
                    SUPPLY_GRAPH_DIR / "rmse_comparison.png", "{:,.0f}", True, derived_note)
    plot_metric_bar(supply_b_unique, "r2", "Derived Production / Supply – R² Score Comparison (Evaluation B)", "R² Score",
                    SUPPLY_GRAPH_DIR / "r2_comparison.png", "{:.4f}", False, derived_note)
    plot_metric_bar(supply_b_unique, "mape_pct", "Derived Production / Supply – MAPE Comparison (Evaluation B)", "MAPE (%)",
                    SUPPLY_GRAPH_DIR / "mape_comparison.png", "{:.2f}%", True, derived_note)

    plot_actual_vs_predicted(eval_b["prod_test"], eval_b["prod_preds_test"], "k tonnes",
                             "Derived Production / Supply – Actual vs. Predicted",
                             SUPPLY_GRAPH_DIR / "actual_vs_predicted.png", scale_factor=1000.0)
    plot_residuals(eval_b["prod_test"], eval_b["prod_preds_test"], "k tonnes",
                   "Derived Production / Supply – Residual Analysis",
                   SUPPLY_GRAPH_DIR / "residual_plot.png", scale_factor=1000.0)
    plot_residual_distribution(eval_b["prod_test"], eval_b["prod_preds_test"], "k tonnes",
                               "Derived Production / Supply – Residual Distribution",
                               SUPPLY_GRAPH_DIR / "residual_distribution.png", scale_factor=1000.0)
    plot_supply_time_series(eval_b, SUPPLY_GRAPH_DIR / "time_series_forecast.png")

    # -----------------------------------------------------------------------
    # Save compact JSON summary for report verification
    # -----------------------------------------------------------------------
    summary_payload = {
        "leakage_audit": {
            "year_2005_total_rows": int(len(yr2005)),
            "year_2005_exact_lag_eq_target": leaked_2005,
            "post_2005_total_rows": int(len(df_post)),
            "post_2005_coincidental_matches": coinc_post,
        },
        "eval_a_tuned_ridge_alpha": eval_a["tuned_alpha"],
        "eval_a_alpha_curve": eval_a["alpha_curve"],
        "eval_b_tuned_ridge_alpha": eval_b["tuned_alpha"],
        "eval_b_alpha_curve": eval_b["alpha_curve"],
        "best_yield_model_eval_b": str(yield_b_test.iloc[0]["model"]),
        "best_supply_model_eval_b": str(supply_b_test.iloc[0]["model"]),
        "yield_test_min_actual": round(float(eval_b["y_test"].min()), 4),
        "yield_test_max_actual": round(float(eval_b["y_test"].max()), 4),
        "prod_test_min_actual": round(float(eval_b["prod_test"].min()), 2),
        "prod_test_max_actual": round(float(eval_b["prod_test"].max()), 2),
    }
    (METRICS_DIR / "evaluation_metadata.json").write_text(json.dumps(summary_payload, indent=2), encoding="utf-8")

    # Print console summary
    print("\n=== EVALUATION B (LEAKAGE-FREE) – YIELD PREDICTION (TEST 2021-2023, t/ha) ===")
    print(yield_b_test[["model", "mae", "mse", "rmse", "r2", "mape_pct", "wape_pct"]].to_string(index=False))

    print("\n=== EVALUATION B (LEAKAGE-FREE) – DERIVED PRODUCTION / SUPPLY (TEST 2021-2023, tonnes) ===")
    print(supply_b_test[["model", "mae", "mse", "rmse", "r2", "mape_pct", "wape_pct"]].to_string(index=False))

    print("\n=== LEAKAGE SENSITIVITY (EVAL A vs EVAL B, YIELD TEST 2021-2023) ===")
    print(sens_df[["model", "eval_a_rmse", "eval_b_rmse", "delta_rmse_b_minus_a", "eval_a_r2", "eval_b_r2", "delta_r2_b_minus_a"]].to_string(index=False))

    print("\n=== DONE! All outputs saved under D:\\FPO_AI\\results\\ ===")


if __name__ == "__main__":
    main()
