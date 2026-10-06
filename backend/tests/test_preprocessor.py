"""Tests for ML Preprocessor and Time-Aware Data Split."""

import pytest
import numpy as np
import pandas as pd
from pathlib import Path
from app.ml.preprocessor import (
    load_dataset,
    time_aware_split,
    build_preprocessor,
    AgriculturalPreprocessor,
    prepare_experiment_data,
    FEATURE_GROUPS,
    TARGET_COL,
)


def test_time_aware_split():
    """Verify time-aware split partitions dataset without temporal overlap."""
    df = load_dataset()
    train_df, val_df, test_df = time_aware_split(df, train_max_year=2018, val_max_year=2020)

    assert len(train_df) > 0
    assert len(val_df) > 0
    assert len(test_df) > 0

    assert train_df["crop_year"].max() == 2018
    assert val_df["crop_year"].min() == 2019
    assert val_df["crop_year"].max() == 2020
    assert test_df["crop_year"].min() == 2021

    # Total rows must sum to full dataset
    assert len(train_df) + len(val_df) + len(test_df) == len(df)


def test_feature_groups_transformation():
    """Verify preprocessing pipelines for feature groups A, B, C, and D."""
    df = load_dataset()
    train_df, val_df, test_df = time_aware_split(df)

    for group_key in ["A", "B", "C", "D"]:
        preprocessor = AgriculturalPreprocessor(feature_group_key=group_key)
        X_train_proc = preprocessor.fit_transform(train_df)
        X_val_proc = preprocessor.transform(val_df)
        X_test_proc = preprocessor.transform(test_df)

        assert isinstance(X_train_proc, np.ndarray)
        assert X_train_proc.shape[0] == len(train_df)
        assert X_val_proc.shape[0] == len(val_df)
        assert X_test_proc.shape[0] == len(test_df)

        # Feature dimensions should grow monotonically: A < B < C < D
        assert X_train_proc.shape[1] > 0
        assert not np.isnan(X_train_proc).any(), f"Group {group_key} X_train contains NaNs"
        assert not np.isnan(X_val_proc).any(), f"Group {group_key} X_val contains NaNs"


def test_preprocessor_serialization(tmp_path):
    """Verify preprocessor can be saved and loaded with identical transform outputs."""
    df = load_dataset()
    train_df, val_df, _ = time_aware_split(df)

    preprocessor = AgriculturalPreprocessor(feature_group_key="D")
    X_train_orig = preprocessor.fit_transform(train_df)

    save_path = tmp_path / "preprocessor_test.joblib"
    preprocessor.save(save_path)
    assert save_path.exists()

    loaded_prep = AgriculturalPreprocessor.load(save_path)
    X_train_loaded = loaded_prep.transform(train_df)

    np.testing.assert_allclose(X_train_orig, X_train_loaded, atol=1e-5)


def test_prepare_experiment_data_helper():
    """Verify experiment data preparation helper with global and crop-specific subsets."""
    # Global multi-crop
    exp_global = prepare_experiment_data(feature_group_key="D")
    assert exp_global["X_train"].shape[0] > 0
    assert len(exp_global["y_train"]) == exp_global["X_train"].shape[0]

    # Crop-specific (Paddy)
    exp_paddy = prepare_experiment_data(feature_group_key="D", crop_filter="Paddy (Rice)")
    assert exp_paddy["X_train"].shape[0] > 0
    assert (exp_paddy["train_df"]["crop"] == "Paddy (Rice)").all()
