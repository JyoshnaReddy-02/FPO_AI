"""Integration tests for Admin Telemetry & Governance endpoints."""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_get_admin_telemetry():
    """Verify ML telemetry metrics, experiments, and leakage audit response."""
    response = client.get("/api/v1/admin/telemetry")
    assert response.status_code == 200
    data = response.json()
    assert "model_version" in data
    assert "algorithm" in data
    assert "experiments" in data
    assert len(data["experiments"]) >= 4
    assert any(e["is_champion"] for e in data["experiments"])
    assert "crop_comparisons" in data
    assert len(data["crop_comparisons"]) == 6
    assert data["leakage_prevention"]["status"] == "PASS"
    assert data["total_samples"] == 2052


def test_get_admin_pipeline_health():
    """Verify pipeline health and raw dataset status."""
    response = client.get("/api/v1/admin/pipeline-health")
    assert response.status_code == 200
    data = response.json()
    assert data["leakage_audit_passed"] is True
    assert data["total_processed_rows"] == 2052
    assert "datasets" in data
    assert len(data["datasets"]) == 5
    # Ensure processed dataset exists and is clean
    processed = next(d for d in data["datasets"] if d["file_name"] == "crop_yield_processed.csv")
    assert processed["status"] == "verified_clean"
    assert processed["records_count"] == 2052


def test_get_admin_activity_logs():
    """Verify administrative activity logs retrieval."""
    response = client.get("/api/v1/admin/activity-logs?limit=10")
    assert response.status_code == 200
    data = response.json()
    assert "logs" in data
    assert "count" in data
    assert data["count"] >= 1


def test_get_admin_overview():
    """Verify high-level overview KPIs."""
    response = client.get("/api/v1/admin/overview")
    assert response.status_code == 200
    data = response.json()
    assert "total_predictions" in data
    assert "total_listings" in data
    assert "total_buyer_requests" in data
    assert "total_transactions" in data
    assert data["system_status"] == "operational"
