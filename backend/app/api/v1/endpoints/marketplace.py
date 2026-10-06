"""Marketplace endpoints for listings, buyer RFQs, and transactions."""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status
from app.schemas.marketplace import (
    CropListingCreate,
    CropListingResponse,
    BuyerRequestCreate,
    BuyerRequestResponse,
    TransactionResponse,
)
from app.services.marketplace_service import (
    get_listings,
    create_listing,
    submit_buyer_request,
    update_request_status,
    get_transactions,
)
from app.services.supabase_client import get_supabase_client

router = APIRouter()


@router.get(
    "/marketplace/listings",
    summary="Search & Filter Crop Listings",
)
async def list_listings(
    crop: Optional[str] = Query(None, description="Filter by crop name"),
    state: Optional[str] = Query(None, description="Filter by state"),
    district: Optional[str] = Query(None, description="Filter by district"),
    organic_only: bool = Query(False, description="Filter certified organic only"),
    q: Optional[str] = Query(None, description="Free text search query"),
):
    """Returns verified FPO produce listings with available quantities and prices."""
    items = get_listings(crop=crop, state=state, district=district, organic_only=organic_only, query=q)
    return {"listings": items, "count": len(items)}


@router.post(
    "/marketplace/listings",
    status_code=status.HTTP_201_CREATED,
    summary="Create Produce Listing",
)
async def post_listing(listing_data: CropListingCreate):
    """Publishes a harvest produce batch to the marketplace."""
    try:
        new_item = create_listing(listing_data)
        return new_item
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to publish listing: {str(e)}",
        )


@router.post(
    "/marketplace/requests",
    status_code=status.HTTP_201_CREATED,
    summary="Submit Buyer Purchase Inquiry / RFQ",
)
async def create_request(req_data: BuyerRequestCreate):
    """Submits buyer procurement inquiry to an FPO listing."""
    try:
        req = submit_buyer_request(req_data)
        return req
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to submit buyer request: {str(e)}",
        )


@router.get(
    "/marketplace/requests",
    summary="List Purchase Requests",
)
async def list_requests(
    buyer_id: Optional[str] = Query(None, description="Filter by buyer user ID"),
    seller_id: Optional[str] = Query(None, description="Filter by seller user ID"),
):
    """Lists buyer inquiries and their status."""
    db = get_supabase_client()
    query = db.table("buyer_requests").select("*")
    if buyer_id:
        query = query.eq("buyer_id", buyer_id)
    if seller_id:
        query = query.eq("seller_id", seller_id)
    res = query.execute()
    return {"requests": res.data, "count": len(res.data)}


@router.patch(
    "/marketplace/requests/{request_id}/status",
    summary="Accept / Reject Purchase Inquiry",
)
async def change_request_status(
    request_id: str,
    new_status: str = Query(..., pattern="^(accepted|rejected|counter_offered|fulfilled)$"),
):
    """Updates purchase request status and generates transaction record upon acceptance."""
    try:
        res = update_request_status(request_id, new_status)
        return res
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get(
    "/marketplace/transactions",
    summary="List Agricultural Trade Transactions",
)
async def list_transactions(
    user_id: Optional[str] = Query(None, description="Filter by buyer or seller ID")
):
    """Retrieves agreed agricultural transactions with fulfillment status."""
    txs = get_transactions(user_id=user_id)
    return {"transactions": txs, "count": len(txs)}
