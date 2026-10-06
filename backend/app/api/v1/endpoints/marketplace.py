"""Marketplace API endpoints for listings, buyer RFQs, and transactions."""

from typing import List, Optional
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Query, status
from app.schemas.marketplace import (
    CropListingCreate,
    CropListingResponse,
    BuyerRequestCreate,
    BuyerRequestResponse,
    TransactionResponse,
)
from app.services.supabase_client import get_supabase_client

router = APIRouter()

# In-memory initial seed state for marketplace items
INITIAL_LISTINGS = [
    {
        "id": "list_001",
        "crop": "Paddy (Rice)",
        "variety": "Ponni BPT 5204",
        "state": "Tamil Nadu",
        "district": "Thanjavur",
        "available_quantity_tonnes": 45.0,
        "min_order_quantity_tonnes": 5.0,
        "price_per_tonne_inr": 28500.0,
        "harvest_window": "Oct 2026 - Nov 2026",
        "certified_organic": True,
        "quality_grade": "Grade A Export",
        "fpo_name": "Thanjavur Delta Organic Collective",
        "seller_id": "usr_farmer_001",
        "status": "active",
        "created_at": "2026-10-06T10:00:00Z",
    },
    {
        "id": "list_002",
        "crop": "Cotton",
        "variety": "MCU 5 Long Staple",
        "state": "Tamil Nadu",
        "district": "Coimbatore",
        "available_quantity_tonnes": 20.0,
        "min_order_quantity_tonnes": 2.0,
        "price_per_tonne_inr": 64000.0,
        "harvest_window": "Nov 2026",
        "certified_organic": False,
        "quality_grade": "Super Standard",
        "fpo_name": "Coimbatore Cotton & Pulse Federation",
        "seller_id": "usr_farmer_002",
        "status": "active",
        "created_at": "2026-10-06T11:00:00Z",
    },
    {
        "id": "list_003",
        "crop": "Blackgram (Urad)",
        "variety": "LBG 752",
        "state": "Andhra Pradesh",
        "district": "East Godavari",
        "available_quantity_tonnes": 18.5,
        "min_order_quantity_tonnes": 3.0,
        "price_per_tonne_inr": 82000.0,
        "harvest_window": "Dec 2026",
        "certified_organic": True,
        "quality_grade": "Grade A Export",
        "fpo_name": "Godavari Delta Growers Society",
        "seller_id": "usr_farmer_003",
        "status": "active",
        "created_at": "2026-10-06T12:00:00Z",
    },
    {
        "id": "list_004",
        "crop": "Maize (Corn)",
        "variety": "African Tall Composite",
        "state": "Tamil Nadu",
        "district": "Salem",
        "available_quantity_tonnes": 80.0,
        "min_order_quantity_tonnes": 10.0,
        "price_per_tonne_inr": 21000.0,
        "harvest_window": "Nov 2026",
        "certified_organic": False,
        "quality_grade": "Standard Grade",
        "fpo_name": "Salem Agro Producers Federation",
        "seller_id": "usr_farmer_004",
        "status": "active",
        "created_at": "2026-10-06T13:00:00Z",
    },
]

# Ensure DB has initial listings
def _ensure_seed_listings():
    db = get_supabase_client()
    existing = db.table("crop_listings").select("*").execute()
    if len(existing.data) == 0:
        for item in INITIAL_LISTINGS:
            db.table("crop_listings").insert(item).execute()


@router.get("/marketplace/listings", response_model=List[CropListingResponse])
async def get_listings(
    crop: Optional[str] = Query(None, description="Filter by crop name"),
    state: Optional[str] = Query(None, description="Filter by state"),
    district: Optional[str] = Query(None, description="Filter by district"),
    organic: Optional[bool] = Query(None, description="Filter organic certification"),
):
    """Retrieves active produce listings with optional filtering."""
    _ensure_seed_listings()
    db = get_supabase_client()
    query = db.table("crop_listings").select("*").eq("status", "active")
    if crop and crop != "All":
        query = query.eq("crop", crop)
    if state and state != "All":
        query = query.eq("state", state)
    if district and district != "All":
        query = query.eq("district", district)

    res = query.execute()
    records = res.data

    if organic is not None:
        records = [r for r in records if r.get("certified_organic") == organic]

    return records


@router.post("/marketplace/listings", response_model=CropListingResponse, status_code=status.HTTP_201_CREATED)
async def create_listing(listing: CropListingCreate):
    """Publishes a new produce batch to the marketplace."""
    db = get_supabase_client()
    new_id = f"list_{uuid.uuid4().hex[:8]}"
    now_iso = datetime.now(timezone.utc).isoformat()

    row = listing.model_dump()
    row["id"] = new_id
    row["status"] = "active"
    row["created_at"] = now_iso

    res = db.table("crop_listings").insert(row).execute()
    return res.data[0]


@router.post("/marketplace/requests", response_model=BuyerRequestResponse, status_code=status.HTTP_201_CREATED)
async def submit_buyer_request(req: BuyerRequestCreate):
    """Submits a purchase inquiry / RFQ from a buyer to an FPO."""
    db = get_supabase_client()
    listing_res = db.table("crop_listings").select("*").eq("id", req.listing_id).execute()
    if not listing_res.data:
        raise HTTPException(status_code=404, detail="Crop listing not found")

    listing = listing_res.data[0]
    if req.requested_quantity_tonnes < listing["min_order_quantity_tonnes"]:
        raise HTTPException(
            status_code=400,
            detail=f"Requested quantity must be at least {listing['min_order_quantity_tonnes']} tonnes",
        )

    new_id = f"rfq_{uuid.uuid4().hex[:8]}"
    now_iso = datetime.now(timezone.utc).isoformat()

    row = req.model_dump()
    row["id"] = new_id
    row["crop"] = listing["crop"]
    row["fpo_name"] = listing["fpo_name"]
    row["seller_id"] = listing["seller_id"]
    row["status"] = "pending"
    row["created_at"] = now_iso

    res = db.table("buyer_requests").insert(row).execute()
    return res.data[0]


@router.get("/marketplace/requests", response_model=List[BuyerRequestResponse])
async def list_buyer_requests(
    buyer_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
):
    """Lists purchase requests."""
    db = get_supabase_client()
    query = db.table("buyer_requests").select("*")
    if buyer_id:
        query = query.eq("buyer_id", buyer_id)
    if status:
        query = query.eq("status", status)

    res = query.execute()
    return res.data


@router.patch("/marketplace/requests/{request_id}/status")
async def update_request_status(
    request_id: str,
    action: str = Query(..., description="'accept' or 'reject'"),
):
    """Accepts or rejects an incoming buyer purchase inquiry."""
    db = get_supabase_client()
    req_res = db.table("buyer_requests").select("*").eq("id", request_id).execute()
    if not req_res.data:
        raise HTTPException(status_code=404, detail="Purchase request not found")

    req = req_res.data[0]
    new_status = "accepted" if action == "accept" else "rejected"
    db.table("buyer_requests").eq("id", request_id).update({"status": new_status}).execute()

    # If accepted, instantiate an agreed transaction record
    if action == "accept":
        tx_id = f"tx_{uuid.uuid4().hex[:8]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        qty = req["requested_quantity_tonnes"]
        price = req.get("offered_price_per_tonne_inr") or 28500.0
        total = qty * price

        db.table("transactions").insert({
            "id": tx_id,
            "listing_id": req["listing_id"],
            "buyer_request_id": req["id"],
            "crop": req["crop"],
            "fpo_name": req["fpo_name"],
            "buyer_name": req.get("buyer_name", "Agritech Buyer"),
            "quantity_tonnes": qty,
            "price_per_tonne_inr": price,
            "total_amount_inr": total,
            "status": "agreed",
            "delivery_terms": req.get("delivery_terms"),
            "created_at": now_iso,
        }).execute()

    return {"message": f"Request {action}ed successfully", "status": new_status}


@router.get("/marketplace/transactions", response_model=List[TransactionResponse])
async def list_transactions():
    """Lists confirmed transactions and shipments."""
    db = get_supabase_client()
    res = db.table("transactions").select("*").execute()
    return res.data
