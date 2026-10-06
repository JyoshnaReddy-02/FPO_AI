"""End-to-End System Integration Test for FPO AI.

Verifies complete data flow across:
1. Health & Configuration
2. Yield Prediction & Production calculation
3. HCES Estimated Demand & Surplus/Shortage Risk categorization
4. Game-Theoretic SHAP Attributions & Multilingual Narratives
5. Farmer Produce Listing Creation
6. Buyer RFQ Submission & Validation
7. Seller Acceptance & Automated Transaction Contract Generation
8. Admin ML Telemetry & Audit Trail Verification
"""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_complete_platform_lifecycle_integration():
    # 1. System Health
    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"

    # 2. Farmer Submits Yield Forecast Query
    pred_payload = {
        "user_id": "usr_e2e_farmer_01",
        "crop": "Paddy (Rice)",
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "season": "Kharif",
        "cultivated_area_ha": 3.0,
        "rainfall_mm": 950.0,
        "temp_max_c": 33.5,
        "temp_min_c": 23.0,
        "humidity_pct": 78.0,
        "soil_ph": 6.8,
        "soil_nitrogen": 210.0,
        "soil_phosphorus": 22.0,
        "soil_potassium": 280.0,
        "soil_oc_pct": 0.65,
        "hist_yield_lag_mean": 4.6,
        "hist_yield_lag_std": 0.35,
    }

    pred_res = client.post("/api/v1/predictions", json=pred_payload)
    assert pred_res.status_code == 200
    pred_data = pred_res.json()

    # Verify Yield & Production derivation
    yield_t_ha = pred_data["predicted_yield_t_per_ha"]
    prod_t = pred_data["predicted_production_tonnes"]
    assert yield_t_ha > 0.5
    assert round(prod_t, 2) == round(yield_t_ha * 3.0, 2)

    # Verify Estimated Demand & Risk categorization
    assert pred_data["estimated_demand_tonnes"] > 0
    assert pred_data["risk_status"] in [
        "Potential Surplus Risk",
        "Balanced",
        "Shortage Risk",
    ]

    # Verify SHAP attributions and narratives
    assert "explanation" in pred_data
    exp = pred_data["explanation"]
    assert "explanations" in exp
    assert exp["explanations"]["en"] is not None
    assert exp["explanations"]["ta"] is not None
    assert exp["explanations"]["hi"] is not None
    assert len(exp["top_positive_features"]) > 0

    pred_id = pred_data["id"]

    # 3. Query Saved Prediction Detail
    detail_res = client.get(f"/api/v1/predictions/{pred_id}")
    assert detail_res.status_code == 200
    assert detail_res.json()["id"] == pred_id

    # 4. Farmer Publishes Harvest Batch to Marketplace
    listing_payload = {
        "user_id": "usr_e2e_farmer_01",
        "crop": "Paddy (Rice)",
        "variety": "Ponni BPT 5204",
        "available_quantity_tonnes": 14.0,  # derived from forecast
        "min_order_quantity_tonnes": 2.0,
        "price_per_tonne_inr": 29000.0,
        "harvest_window": "Nov 2026",
        "certified_organic": True,
        "quality_grade": "Grade A Export",
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "fpo_name": "Thanjavur Delta Organic Collective",
    }
    listing_res = client.post("/api/v1/marketplace/listings", json=listing_payload)
    assert listing_res.status_code == 201
    listing_id = listing_res.json()["id"]

    # 5. Buyer Searches Marketplace Listings
    search_res = client.get("/api/v1/marketplace/listings?crop=Paddy&organic_only=true")
    assert search_res.status_code == 200
    assert any(item["id"] == listing_id for item in search_res.json()["listings"])

    # 6. Buyer Submits RFQ
    rfq_payload = {
        "buyer_id": "usr_e2e_buyer_01",
        "listing_id": listing_id,
        "requested_quantity_tonnes": 5.0,
        "offered_price_per_tonne_inr": 28500.0,
        "delivery_terms": "Aggregated FPO collection center, Thanjavur",
    }
    rfq_res = client.post("/api/v1/marketplace/requests", json=rfq_payload)
    assert rfq_res.status_code == 201
    rfq_id = rfq_res.json()["id"]

    # 7. Seller Accepts RFQ -> Generates Agreed Transaction Contract
    accept_res = client.patch(f"/api/v1/marketplace/requests/{rfq_id}/status?new_status=accepted")
    assert accept_res.status_code == 200
    tx_data = accept_res.json()["transaction"]
    assert tx_data is not None
    assert tx_data["final_quantity_tonnes"] == 5.0
    assert tx_data["final_price_per_tonne_inr"] == 28500.0
    assert tx_data["total_amount_inr"] == 142500.0
    assert tx_data["status"] == "agreed"

    # 8. Admin Telemetry & Activity Logs Verification
    overview_res = client.get("/api/v1/admin/overview")
    assert overview_res.status_code == 200
    overview = overview_res.json()
    assert overview["total_predictions"] >= 1
    assert overview["total_listings"] >= 1
    assert overview["total_transactions"] >= 1

    telemetry_res = client.get("/api/v1/admin/telemetry")
    assert telemetry_res.status_code == 200
    assert telemetry_res.json()["leakage_prevention"]["status"] == "PASS"

    logs_res = client.get("/api/v1/admin/activity-logs?limit=10")
    assert logs_res.status_code == 200
    assert logs_res.json()["count"] >= 1
