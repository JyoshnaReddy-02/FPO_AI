"""Tests for Supabase database layer, migrations, and emulation client."""

import os
from pathlib import Path
import pytest
from app.services.supabase_client import get_supabase_client


def test_migration_files_exist_and_non_empty():
    """Verify that all three Supabase SQL migrations exist and contain SQL statements."""
    migrations_dir = Path(r"D:\FPO_AI\supabase\migrations")
    assert migrations_dir.exists(), "supabase/migrations directory must exist"

    schema_file = migrations_dir / "01_schema.sql"
    rls_file = migrations_dir / "02_rls_policies.sql"
    seed_file = migrations_dir / "03_seed_data.sql"

    for file_path in [schema_file, rls_file, seed_file]:
        assert file_path.exists(), f"{file_path.name} must exist"
        content = file_path.read_text(encoding="utf-8")
        assert len(content.strip()) > 100, f"{file_path.name} must not be empty"


def test_supabase_client_master_seed_queries():
    """Verify master seed data querying through the Supabase client."""
    db = get_supabase_client()

    # Query Crops
    crops = db.table("crops").select("*").execute()
    assert len(crops.data) >= 6, "Must contain at least 6 baseline crops"
    crop_names = [c["name"] for c in crops.data]
    assert "Paddy (Rice)" in crop_names
    assert "Cotton" in crop_names

    # Query States
    states = db.table("states").select("*").execute()
    assert len(states.data) >= 3
    state_names = [s["name"] for s in states.data]
    assert "Tamil Nadu" in state_names

    # Query Model Versions
    models = db.table("model_versions").select("*").execute()
    assert len(models.data) >= 1
    assert models.data[0]["version_tag"] in ["v1.0-latest", "v2.0-production"]


def test_supabase_client_insert_and_filter():
    """Verify record insertion, filtering, and mutation via Supabase client."""
    db = get_supabase_client()

    # Insert a test prediction record
    test_prediction = {
        "user_id": "test_user_001",
        "state_id": "a0000000-0000-0000-0000-000000000001",
        "district_id": "b0000000-0000-0000-0000-000000000001",
        "crop_id": "d0000000-0000-0000-0000-000000000001",
        "season_id": "c0000000-0000-0000-0000-000000000001",
        "cultivated_area_ha": 3.0,
        "predicted_yield_t_per_ha": 4.5,
        "predicted_production_tonnes": 13.5,
        "estimated_demand_tonnes": 11.0,
        "potential_surplus_tonnes": 2.5,
        "risk_status": "Potential Surplus Risk",
        "risk_percentage": 22.7,
        "feature_snapshot": {"rainfall_mm": 900},
    }

    insert_res = db.table("predictions").insert(test_prediction).execute()
    assert len(insert_res.data) == 1
    inserted_id = insert_res.data[0]["id"]
    assert inserted_id is not None

    # Query back with filter
    query_res = db.table("predictions").select("*").eq("id", inserted_id).execute()
    assert len(query_res.data) == 1
    assert query_res.data[0]["predicted_production_tonnes"] == 13.5
