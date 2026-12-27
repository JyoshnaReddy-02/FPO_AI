"""Marketplace service managing produce listings, buyer inquiries, and transaction fulfillment."""

from typing import Dict, Any, List, Optional
import uuid
from datetime import datetime, timezone
from app.schemas.marketplace import (
    CropListingCreate,
    CropListingResponse,
    BuyerRequestCreate,
    BuyerRequestResponse,
    TransactionResponse,
)
from app.services.supabase_client import get_supabase_client

# Initial sample listings seed for immediate querying
SEED_LISTINGS = [
    {
        "id": "list_001",
        "user_id": "usr_farmer_001",
        "crop": "Paddy (Rice)",
        "variety": "Ponni BPT 5204",
        "available_quantity_tonnes": 45.0,
        "min_order_quantity_tonnes": 5.0,
        "price_per_tonne_inr": 28500.0,
        "harvest_window": "Oct 2026 - Nov 2026",
        "certified_organic": True,
        "quality_grade": "Grade A Export",
        "status": "active",
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "fpo_name": "Thanjavur Delta Organic Farmer Co.",
        "created_at": "2026-10-06T10:00:00Z",
    },
    {
        "id": "list_002",
        "user_id": "usr_farmer_002",
        "crop": "Cotton",
        "variety": "MCU 5 Long Staple",
        "available_quantity_tonnes": 20.0,
        "min_order_quantity_tonnes": 2.0,
        "price_per_tonne_inr": 64000.0,
        "harvest_window": "Nov 2026",
        "certified_organic": False,
        "quality_grade": "Super Standard",
        "status": "active",
        "state": "Tamil Nadu",
        "district": "Coimbatore",
        "fpo_name": "Coimbatore Cotton & Pulse Federation",
        "created_at": "2026-10-06T11:00:00Z",
    },
    {
        "id": "list_003",
        "user_id": "usr_farmer_003",
        "crop": "Blackgram (Urad)",
        "variety": "LBG 752",
        "available_quantity_tonnes": 18.5,
        "min_order_quantity_tonnes": 3.0,
        "price_per_tonne_inr": 82000.0,
        "harvest_window": "Dec 2026",
        "certified_organic": True,
        "quality_grade": "Grade A Export",
        "status": "active",
        "state": "Andhra Pradesh",
        "district": "East Godavari",
        "fpo_name": "Godavari Delta Growers Society",
        "created_at": "2026-10-06T12:00:00Z",
    },
]

_initialized_seeds = False


def _ensure_seed_listings():
    global _initialized_seeds
    if _initialized_seeds:
        return
    db = get_supabase_client()
    existing = db.table("crop_listings").select("*").execute()
    if len(existing.data) == 0:
        for item in SEED_LISTINGS:
            db.table("crop_listings").insert(item).execute()
    _initialized_seeds = True


def get_listings(
    crop: Optional[str] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    organic_only: bool = False,
    query: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Retrieves marketplace produce listings matching filter criteria."""
    _ensure_seed_listings()
    db = get_supabase_client()
    res = db.table("crop_listings").select("*").execute()
    items = res.data

    filtered = []
    for item in items:
        if crop and crop.lower() != "all" and crop.lower() not in item.get("crop", "").lower():
            continue
        if state and state.lower() != "all" and item.get("state") != state:
            continue
        if district and district.lower() != "all" and item.get("district") != district:
            continue
        if organic_only and not item.get("certified_organic", False):
            continue
        if query:
            q = query.lower()
            name_match = q in item.get("fpo_name", "").lower()
            crop_match = q in item.get("crop", "").lower()
            dist_match = q in item.get("district", "").lower()
            if not (name_match or crop_match or dist_match):
                continue
        filtered.append(item)

    return filtered


def create_listing(data: CropListingCreate) -> Dict[str, Any]:
    """Publishes a new produce listing from a farmer or FPO."""
    _ensure_seed_listings()
    db = get_supabase_client()

    new_id = f"list_{uuid.uuid4().hex[:8]}"
    now_iso = datetime.now(timezone.utc).isoformat()

    listing_record = {
        "id": new_id,
        "user_id": data.user_id,
        "crop": data.crop,
        "variety": data.variety,
        "available_quantity_tonnes": data.available_quantity_tonnes,
        "min_order_quantity_tonnes": data.min_order_quantity_tonnes,
        "price_per_tonne_inr": data.price_per_tonne_inr,
        "harvest_window": data.harvest_window,
        "certified_organic": data.certified_organic,
        "quality_grade": data.quality_grade,
        "status": "active",
        "state": data.state or "Tamil Nadu",
        "district": data.district or "Thanjavur",
        "fpo_name": data.fpo_name or "Delta Producer Collective",
        "created_at": now_iso,
    }

    db.table("crop_listings").insert(listing_record).execute()

    # Log activity
    db.table("activity_logs").insert({
        "action_type": "LISTING_PUBLISHED",
        "entity_type": "CROP_LISTING",
        "entity_id": new_id,
        "details": {"crop": data.crop, "quantity": data.available_quantity_tonnes},
    }).execute()

    return listing_record


def submit_buyer_request(data: BuyerRequestCreate) -> Dict[str, Any]:
    """Submits a purchase inquiry/RFQ to an FPO listing."""
    _ensure_seed_listings()
    db = get_supabase_client()

    # Verify listing exists
    listings_res = db.table("crop_listings").select("*").eq("id", data.listing_id).execute()
    if not listings_res.data:
        raise ValueError(f"Crop listing '{data.listing_id}' not found")
    listing = listings_res.data[0]

    if data.requested_quantity_tonnes <= 0:
        raise ValueError("Requested quantity must be greater than 0 tonnes")
    min_order = float(listing.get("min_order_quantity_tonnes") or 0.0)
    if data.requested_quantity_tonnes < min_order:
        raise ValueError(
            f"Requested quantity ({data.requested_quantity_tonnes} tonnes) is below the minimum order quantity ({min_order} tonnes)"
        )

    req_id = f"rfq_{uuid.uuid4().hex[:8]}"
    now_iso = datetime.now(timezone.utc).isoformat()
    offered_price = data.offered_price_per_tonne_inr or listing["price_per_tonne_inr"]

    request_record = {
        "id": req_id,
        "buyer_id": data.buyer_id,
        "listing_id": data.listing_id,
        "seller_id": listing["user_id"],
        "crop": listing["crop"],
        "fpo_name": listing.get("fpo_name", "FPO Collective"),
        "requested_quantity_tonnes": data.requested_quantity_tonnes,
        "offered_price_per_tonne_inr": offered_price,
        "delivery_terms": data.delivery_terms or "Standard FPO hub delivery",
        "status": "pending",
        "created_at": now_iso,
    }

    db.table("buyer_requests").insert(request_record).execute()

    # Notify Seller
    db.table("notifications").insert({
        "user_id": listing["user_id"],
        "title": f"New Buyer Inquiry for {listing['crop']}",
        "message": f"Buyer requested {data.requested_quantity_tonnes} tonnes at ₹{offered_price}/t.",
        "notification_type": "inquiry",
    }).execute()

    return request_record


def update_request_status(request_id: str, new_status: str) -> Dict[str, Any]:
    """Accepts or rejects buyer request; generates transaction upon acceptance."""
    db = get_supabase_client()
    res = db.table("buyer_requests").select("*").eq("id", request_id).execute()
    if not res.data:
        raise ValueError(f"Request {request_id} not found")
    req = res.data[0]

    updated = db.table("buyer_requests").eq("id", request_id).update({"status": new_status}).execute()

    # If accepted, auto-create a preliminary transaction
    transaction_record = None
    if new_status == "accepted":
        tx_id = f"tx_{uuid.uuid4().hex[:8]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        total_amt = round(req["requested_quantity_tonnes"] * req["offered_price_per_tonne_inr"], 2)

        transaction_record = {
            "id": tx_id,
            "listing_id": req["listing_id"],
            "buyer_request_id": request_id,
            "seller_id": req.get("seller_id", "usr_farmer_001"),
            "buyer_id": req["buyer_id"],
            "crop": req.get("crop", "Produce"),
            "final_quantity_tonnes": req["requested_quantity_tonnes"],
            "final_price_per_tonne_inr": req["offered_price_per_tonne_inr"],
            "total_amount_inr": total_amt,
            "status": "agreed",
            "settlement_terms": "Mutual settlement on delivery; peer-to-peer verification",
            "created_at": now_iso,
        }
        db.table("transactions").insert(transaction_record).execute()

    return {
        "request": updated.data[0] if updated.data else req,
        "transaction": transaction_record,
    }


def get_transactions(user_id: Optional[str] = None) -> List[Dict[str, Any]]:
    """Retrieves transaction history for buyers, sellers, or FPO admins."""
    db = get_supabase_client()
    res = db.table("transactions").select("*").execute()
    records = res.data
    if user_id:
        records = [r for r in records if r.get("buyer_id") == user_id or r.get("seller_id") == user_id]
    return records
