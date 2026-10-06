"""Integration tests for Agricultural Marketplace API endpoints."""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_get_marketplace_listings():
    """Verify listing retrieval with seed items and filter parameters."""
    response = client.get("/api/v1/marketplace/listings")
    assert response.status_code == 200
    data = response.json()
    assert "listings" in data
    assert "count" in data
    assert data["count"] >= 3

    # Filter by crop
    paddy_res = client.get("/api/v1/marketplace/listings?crop=Paddy")
    assert paddy_res.status_code == 200
    paddy_data = paddy_res.json()
    assert paddy_data["count"] >= 1
    assert any("Paddy" in item["crop"] for item in paddy_data["listings"])

    # Filter by organic
    org_res = client.get("/api/v1/marketplace/listings?organic_only=true")
    assert org_res.status_code == 200
    org_data = org_res.json()
    assert all(item["certified_organic"] is True for item in org_data["listings"])


def test_post_marketplace_listing():
    """Verify creating a new produce listing."""
    payload = {
        "user_id": "usr_farmer_099",
        "crop": "Maize (Corn)",
        "variety": "CO 6 Hybrid",
        "available_quantity_tonnes": 30.0,
        "min_order_quantity_tonnes": 5.0,
        "price_per_tonne_inr": 21500.0,
        "harvest_window": "Nov 2026",
        "certified_organic": False,
        "quality_grade": "Grade A Industrial",
        "state": "Tamil Nadu",
        "district": "Salem",
        "fpo_name": "Salem Maize Growers Collective",
    }
    response = client.post("/api/v1/marketplace/listings", json=payload)
    assert response.status_code == 201
    created = response.json()
    assert created["id"].startswith("list_")
    assert created["crop"] == "Maize (Corn)"
    assert created["available_quantity_tonnes"] == 30.0


def test_buyer_request_and_transaction_flow():
    """Verify RFQ submission, acceptance, and automated transaction generation."""
    # 1. Fetch available listings
    listings_res = client.get("/api/v1/marketplace/listings")
    assert listings_res.status_code == 200
    listings = listings_res.json()["listings"]
    target_listing = listings[0]
    listing_id = target_listing["id"]

    # 2. Submit buyer request below min order -> expect 400
    invalid_req = {
        "buyer_id": "usr_buyer_999",
        "listing_id": listing_id,
        "requested_quantity_tonnes": 0.5,  # below min_order_quantity_tonnes (5.0)
        "offered_price_per_tonne_inr": 29000.0,
    }
    bad_res = client.post("/api/v1/marketplace/requests", json=invalid_req)
    assert bad_res.status_code == 400

    # 3. Submit valid buyer request
    valid_req = {
        "buyer_id": "usr_buyer_999",
        "listing_id": listing_id,
        "requested_quantity_tonnes": 10.0,
        "offered_price_per_tonne_inr": 28000.0,
        "delivery_terms": "Door delivery to warehouse, Trichy",
    }
    rfq_res = client.post("/api/v1/marketplace/requests", json=valid_req)
    assert rfq_res.status_code == 201
    rfq_data = rfq_res.json()
    assert rfq_data["id"].startswith("rfq_")
    assert rfq_data["status"] == "pending"
    rfq_id = rfq_data["id"]

    # 4. Query buyer requests
    list_rfq_res = client.get(f"/api/v1/marketplace/requests?buyer_id=usr_buyer_999")
    assert list_rfq_res.status_code == 200
    assert list_rfq_res.json()["count"] >= 1

    # 5. Accept purchase inquiry -> auto creates transaction
    patch_res = client.patch(f"/api/v1/marketplace/requests/{rfq_id}/status?new_status=accepted")
    assert patch_res.status_code == 200
    patch_data = patch_res.json()
    assert patch_data["transaction"] is not None
    tx = patch_data["transaction"]
    assert tx["id"].startswith("tx_")
    assert tx["status"] == "agreed"
    assert tx["final_quantity_tonnes"] == 10.0
    assert tx["final_price_per_tonne_inr"] == 28000.0
    assert tx["total_amount_inr"] == 280000.0

    # 6. Verify transaction query
    tx_res = client.get("/api/v1/marketplace/transactions?user_id=usr_buyer_999")
    assert tx_res.status_code == 200
    tx_list = tx_res.json()["transactions"]
    assert any(t["id"] == tx["id"] for t in tx_list)
