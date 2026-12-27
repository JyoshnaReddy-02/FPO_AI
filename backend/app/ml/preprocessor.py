"""Feature Preprocessing, Time-Aware Splitting, and Leakage Prevention.

Constructs modular Scikit-learn preprocessing pipelines for agricultural
feature groups (A, B, C, D) with strict temporal partitioning.
"""

from typing import Dict, List, Tuple, Any, Optional
import os
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

REPO_ROOT = Path(__file__).resolve().parents[3]
PROCESSED_DATA_PATH = REPO_ROOT / "data" / "processed" / "crop_yield_processed.csv"

TARGET_COL = "yield_tonnes_per_ha"

# Feature Group Taxonomy
FEATURE_GROUPS = {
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


def load_dataset(csv_path: Optional[Path] = None) -> pd.DataFrame:
    """Loads the processed tabular agricultural dataset."""
    path = csv_path or PROCESSED_DATA_PATH
    if not path.exists():
        from app.ml.data_pipeline import run_pipeline
        df, _ = run_pipeline()
        return df
    return pd.read_csv(path)


def time_aware_split(
    df: pd.DataFrame,
    train_max_year: int = 2018,
    val_max_year: int = 2020,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Splits dataset temporally into Train, Validation, and Test holdout sets.

    Ensures zero lookahead leakage: older years for training, intermediate years
    for validation, and most recent years for test evaluation.
    """
    if "crop_year" not in df.columns:
        raise ValueError("Dataset must contain 'crop_year' column for temporal splitting.")

    train_df = df[df["crop_year"] <= train_max_year].copy()
    val_df = df[(df["crop_year"] > train_max_year) & (df["crop_year"] <= val_max_year)].copy()
    test_df = df[df["crop_year"] > val_max_year].copy()

    # Integrity assertions
    assert len(train_df) > 0, "Train partition cannot be empty"
    assert len(val_df) > 0, "Validation partition cannot be empty"
    assert len(test_df) > 0, "Test partition cannot be empty"
    assert train_df["crop_year"].max() < val_df["crop_year"].min(), "Train must strictly precede validation"
    assert val_df["crop_year"].max() < test_df["crop_year"].min(), "Validation must strictly precede test"

    return train_df, val_df, test_df


def build_preprocessor(feature_group_key: str = "D") -> ColumnTransformer:
    """Builds a scikit-learn ColumnTransformer for the specified feature group."""
    if feature_group_key not in FEATURE_GROUPS:
        raise ValueError(f"Unknown feature group: {feature_group_key}. Must be in {list(FEATURE_GROUPS.keys())}")

    group_cfg = FEATURE_GROUPS[feature_group_key]
    cat_cols = group_cfg["categorical"]
    num_cols = group_cfg["numerical"]

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "num",
                StandardScaler(),
                num_cols,
            ),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                cat_cols,
            ),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )
    return preprocessor


class AgriculturalPreprocessor:
    """End-to-end preprocessor wrapper managing feature schema, fitting, and persistence."""

    def __init__(self, feature_group_key: str = "D"):
        self.feature_group_key = feature_group_key
        self.config = FEATURE_GROUPS[feature_group_key]
        self.pipeline: ColumnTransformer = build_preprocessor(feature_group_key)
        self.is_fitted: bool = False
        self.feature_names_out: List[str] = []

    @property
    def feature_columns(self) -> List[str]:
        return self.config["categorical"] + self.config["numerical"]

    def fit(self, X_train: pd.DataFrame) -> "AgriculturalPreprocessor":
        """Fits the transformers strictly on the training partition."""
        X_subset = X_train[self.feature_columns]
        self.pipeline.fit(X_subset)
        self.is_fitted = True
        try:
            self.feature_names_out = list(self.pipeline.get_feature_names_out())
        except Exception:
            self.feature_names_out = []
        return self

    def transform(self, X: pd.DataFrame) -> np.ndarray:
        """Transforms input DataFrame into scaled/encoded matrix."""
        if not self.is_fitted:
            raise ValueError("Preprocessor must be fitted on training data before transformation.")
        X_subset = X[self.feature_columns]
        return self.pipeline.transform(X_subset)

    def fit_transform(self, X_train: pd.DataFrame) -> np.ndarray:
        return self.fit(X_train).transform(X_train)

    def save(self, filepath: Path) -> None:
        """Persists preprocessor to disk."""
        filepath.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self, filepath)

    @staticmethod
    def load(filepath: Path) -> "AgriculturalPreprocessor":
        """Loads preprocessor from disk."""
        return joblib.load(filepath)


def prepare_experiment_data(
    feature_group_key: str = "D",
    crop_filter: Optional[str] = None,
) -> Dict[str, Any]:
    """Helper to load, split, and preprocess data for a given feature group and optional crop."""
    df = load_dataset()

    if crop_filter:
        df = df[df["crop"] == crop_filter].copy()
        if len(df) == 0:
            raise ValueError(f"No records found for crop: {crop_filter}")

    train_df, val_df, test_df = time_aware_split(df)

    preprocessor = AgriculturalPreprocessor(feature_group_key)
    X_train_proc = preprocessor.fit_transform(train_df)
    X_val_proc = preprocessor.transform(val_df)
    X_test_proc = preprocessor.transform(test_df)

    y_train = train_df[TARGET_COL].values
    y_val = val_df[TARGET_COL].values
    y_test = test_df[TARGET_COL].values

    return {
        "feature_group": feature_group_key,
        "crop_filter": crop_filter,
        "preprocessor": preprocessor,
        "X_train": X_train_proc,
        "y_train": y_train,
        "X_val": X_val_proc,
        "y_val": y_val,
        "X_test": X_test_proc,
        "y_test": y_test,
        "train_df": train_df,
        "val_df": val_df,
        "test_df": test_df,
    }
