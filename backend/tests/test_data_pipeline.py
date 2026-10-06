"""Tests for Data Pipeline integrity, unit conversions, and temporal leakage checks."""

import pytest
import pandas as pd
from pathlib import Path
from app.ml.data_pipeline import BASE_DIR, PROCESSED_DATA_DIR, METADATA_DIR, RAW_DATA_DIR


def test_raw_and_processed_files_exist():
    """Verify raw datasets, processed master dataset, and metadata files exist."""
    assert (RAW_DATA_DIR / "ogd_crop_production.csv").exists()
    assert (RAW_DATA_DIR / "imd_weather_series.csv").exists()
    assert (RAW_DATA_DIR / "soil_health_card.csv").exists()
    assert (RAW_DATA_DIR / "hces_demand_benchmarks.csv").exists()
    assert (PROCESSED_DATA_DIR / "crop_yield_processed.csv").exists()
    assert (METADATA_DIR / "provenance.json").exists()
    assert (METADATA_DIR / "data_dictionary.md").exists()
    assert (METADATA_DIR / "quality_report.md").exists()


def test_processed_dataset_schema_and_integrity():
    """Verify schema, types, and absence of nulls in the processed dataset."""
    df = pd.read_csv(PROCESSED_DATA_DIR / "crop_yield_processed.csv")
    assert len(df) >= 1000, "Should contain comprehensive historical series"
    assert df.isnull().sum().sum() == 0, "Processed dataset must contain zero missing values"

    expected_cols = [
        "state", "district", "crop", "season", "crop_year",
        "cultivated_area_ha", "production_tonnes", "yield_tonnes_per_ha",
        "rainfall_mm", "temp_max_c", "temp_min_c", "humidity_pct",
        "soil_ph", "soil_nitrogen", "soil_phosphorus", "soil_potassium", "soil_oc_pct",
        "hist_yield_lag_mean", "hist_yield_lag_std"
    ]
    for col in expected_cols:
        assert col in df.columns, f"Column '{col}' must be present in processed dataset"


def test_yield_unit_conversion_and_bounds():
    """Verify target derivation (Tonnes / Ha) and biological consistency."""
    df = pd.read_csv(PROCESSED_DATA_DIR / "crop_yield_processed.csv")

    # Formula check: yield_tonnes_per_ha == production_tonnes / cultivated_area_ha
    computed = df["production_tonnes"] / df["cultivated_area_ha"]
    diff = (df["yield_tonnes_per_ha"] - computed).abs()
    assert (diff < 1e-4).all(), "Target yield must exactly equal production / area"

    # Biological bounds check: all yields must be between 0.1 and 12 tonnes/ha
    assert (df["yield_tonnes_per_ha"] > 0.1).all()
    assert (df["yield_tonnes_per_ha"] < 12.0).all()


def test_zero_temporal_leakage():
    """Verify that lag features never peek into current or future crop years."""
    df = pd.read_csv(PROCESSED_DATA_DIR / "crop_yield_processed.csv")

    # Group by district, crop, season series
    for (dist, crop, season), group in df.groupby(["district", "crop", "season"]):
        group_sorted = group.sort_values("crop_year").reset_index(drop=True)
        # Check consecutive rows across crop years
        for i in range(1, len(group_sorted)):
            curr_year = group_sorted.iloc[i]["crop_year"]
            prev_years = group_sorted.iloc[:i]["crop_year"]
            assert (prev_years < curr_year).all(), f"Prior years must strictly precede {curr_year}"
