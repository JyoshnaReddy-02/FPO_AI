"""Security and Input Validation Tests for FPO AI API."""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_cors_headers_present():
    """Verify CORS headers are returned for preflight and standard requests."""
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    # Status code can be 200 or 204 for OPTIONS
    assert response.status_code in [200, 204]
    assert "access-control-allow-origin" in response.headers


def test_input_validation_boundary_conditions():
    """Verify input validation blocks physically impossible agricultural values."""
    # Negative cultivated area
    bad_payload_area = {
        "crop": "Paddy (Rice)",
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "season": "Kuruvai",
        "cultivated_area_ha": -5.0,  # invalid
    }
    res = client.post("/api/v1/predictions", json=bad_payload_area)
    assert res.status_code == 422

    # Soil pH out of range (>14)
    bad_payload_ph = {
        "crop": "Paddy (Rice)",
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "season": "Kuruvai",
        "cultivated_area_ha": 2.0,
        "soil_ph": 15.5,  # impossible pH
    }
    res_ph = client.post("/api/v1/predictions", json=bad_payload_ph)
    assert res_ph.status_code == 422

    # Humidity percentage > 100
    bad_payload_hum = {
        "crop": "Paddy (Rice)",
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "season": "Kuruvai",
        "cultivated_area_ha": 2.0,
        "humidity_pct": 140.0,  # impossible humidity
    }
    res_hum = client.post("/api/v1/predictions", json=bad_payload_hum)
    assert res_hum.status_code == 422


def test_sql_injection_resilience():
    """Verify text search inputs containing SQL injection strings are safely handled."""
    sqli_payloads = [
        "' OR '1'='1",
        "'; DROP TABLE crop_listings; --",
        "UNION SELECT * FROM users--",
    ]
    for sqli in sqli_payloads:
        # Marketplace search
        res = client.get(f"/api/v1/marketplace/listings?q={sqli}")
        assert res.status_code == 200
        assert "listings" in res.json()


def test_path_traversal_resilience():
    """Verify IDs containing path traversal sequences do not expose files."""
    traversal_ids = ["../../../../etc/passwd", "..\\..\\..\\windows\\system32"]
    for tid in traversal_ids:
        res = client.get(f"/api/v1/predictions/{tid}")
        assert res.status_code in [404, 422]
