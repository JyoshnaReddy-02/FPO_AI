"""Tests for marketplace endpoints: listings, RFQs, status updates, and transactions."""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_get_marketplace_listings():
    response = client.get("/api/v1/marketplace/listings")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 3
    first = data[0]
    assert "crop" in first
    assert "fpo_name" in first
    assert "available_quantity_tonnes" in first
    assert "price_per_tonne_inr" in first


def test_filter_marketplace_listings_by_crop():
    response = client.get("/api/v1/marketplace/listings?crop=Cotton")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    for item in data:
        assert item["crop"] == "Cotton"


def test_create_crop_listing():
    payload = {
        "crop": "Greengram (Moong)",
        "variety": "CO 8",
        "state": "Tamil Nadu",
        "district": "Madurai",
        "available_quantity_tonnes": 25.0,
        "min_order_quantity_tonnes": 2.5,
        "price_per_tonne_inr": 78000.0,
        "harvest_window": "Nov 2026",
        "certified_organic": True,
        "quality_grade": "Grade A",
        "fpo_name": "Madurai Pulse Collective",
        "seller_id": "usr_test_seller",
    }
    response = client.post("/api/v1/marketplace/listings", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["crop"] == "Greengram (Moong)"
    assert data["available_quantity_tonnes"] == 25.0
    assert data["status"] == "active"
    assert "id" in data


def test_submit_buyer_request():
    # First get an existing listing
    listings = client.get("/api/v1/marketplace/listings").json()
    listing = listings[0]

    rfq_payload = {
        "listing_id": listing["id"],
        "buyer_id": "usr_test_buyer",
        "buyer_name": "AgriProcure India Ltd",
        "requested_quantity_tonnes": float(listing["min_order_quantity_tonnes"]) + 1.0,
        "offered_price_per_tonne_inr": float(listing["price_per_tonne_inr"]),
        "delivery_terms": "Doorstep delivery to Chennai warehouse",
    }
    response = client.post("/api/v1/marketplace/requests", json=rfq_payload)
    assert response.status_code == 201
    data = response.json()
    assert data["status"] == "pending"
    assert data["requested_quantity_tonnes"] == rfq_payload["requested_quantity_tonnes"]
    assert data["crop"] == listing["crop"]
    assert data["fpo_name"] == listing["fpo_name"]
    assert "id" in data


def test_submit_buyer_request_below_min_quantity():
    listings = client.get("/api/v1/marketplace/listings").json()
    listing = listings[0]
    min_qty = listing["min_order_quantity_tonnes"]

    rfq_payload = {
        "listing_id": listing["id"],
        "buyer_id": "usr_test_buyer",
        "buyer_name": "Small Buyer",
        "requested_quantity_tonnes": max(0.1, min_qty - 1.0),
        "offered_price_per_tonne_inr": 20000.0,
    }
    response = client.post("/api/v1/marketplace/requests", json=rfq_payload)
    assert response.status_code == 400
    assert "at least" in response.json()["detail"]


def test_submit_buyer_request_invalid_listing():
    rfq_payload = {
        "listing_id": "non_existent_id_999",
        "buyer_id": "usr_test_buyer",
        "buyer_name": "Buyer",
        "requested_quantity_tonnes": 10.0,
    }
    response = client.post("/api/v1/marketplace/requests", json=rfq_payload)
    assert response.status_code == 404


def test_accept_request_and_verify_transaction():
    # Submit RFQ first
    listings = client.get("/api/v1/marketplace/listings").json()
    listing = listings[0]
    rfq_payload = {
        "listing_id": listing["id"],
        "buyer_id": "usr_test_buyer_tx",
        "buyer_name": "National Food Logistics Corp",
        "requested_quantity_tonnes": float(listing["min_order_quantity_tonnes"]),
        "offered_price_per_tonne_inr": float(listing["price_per_tonne_inr"]),
        "delivery_terms": "Direct pickup at FPO gate",
    }
    rfq_res = client.post("/api/v1/marketplace/requests", json=rfq_payload).json()
    rfq_id = rfq_res["id"]

    # Accept RFQ
    patch_res = client.patch(f"/api/v1/marketplace/requests/{rfq_id}/status?action=accept")
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "accepted"

    # Verify transaction record created
    tx_res = client.get("/api/v1/marketplace/transactions")
    assert tx_res.status_code == 200
    transactions = tx_res.json()
    assert len(transactions) > 0
    matched = [t for t in transactions if t.get("buyer_request_id") == rfq_id]
    assert len(matched) == 1
    tx = matched[0]
    assert tx["status"] == "agreed"
    assert tx["total_amount_inr"] == rfq_payload["requested_quantity_tonnes"] * rfq_payload["offered_price_per_tonne_inr"]
