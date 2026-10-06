"""Pydantic schemas for Agricultural Marketplace, Purchase Requests, and Transactions."""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class CropListingCreate(BaseModel):
    crop: str = Field(..., examples=["Paddy (Rice)"])
    variety: Optional[str] = Field("Standard Variety", examples=["Ponni BPT 5204"])
    state: str = Field(..., examples=["Tamil Nadu"])
    district: str = Field(..., examples=["Thanjavur"])
    available_quantity_tonnes: float = Field(..., gt=0, examples=[45.0])
    min_order_quantity_tonnes: float = Field(1.0, gt=0, examples=[5.0])
    price_per_tonne_inr: float = Field(..., gt=0, examples=[28500.0])
    harvest_window: Optional[str] = Field("Immediate", examples=["Oct 2026 - Nov 2026"])
    certified_organic: bool = Field(False)
    quality_grade: Optional[str] = Field("Grade A", examples=["Grade A"])
    fpo_name: Optional[str] = Field("Thanjavur Delta Organic Collective")
    seller_id: Optional[str] = Field("usr_farmer_001")


class CropListingResponse(CropListingCreate):
    id: str
    status: str = Field("active", description="active | in_negotiation | fulfilled | cancelled")
    created_at: str


class BuyerRequestCreate(BaseModel):
    listing_id: str
    buyer_id: str = Field("usr_buyer_001")
    buyer_name: Optional[str] = Field("Agritech Commodities India Ltd")
    requested_quantity_tonnes: float = Field(..., gt=0, examples=[10.0])
    offered_price_per_tonne_inr: Optional[float] = Field(None, gt=0, examples=[28500.0])
    delivery_terms: Optional[str] = Field(None, examples=["Delivery required at Coimbatore processing facility in burlap bags."])


class BuyerRequestResponse(BuyerRequestCreate):
    id: str
    crop: str
    fpo_name: str
    status: str = Field("pending", description="pending | accepted | rejected | fulfilled")
    created_at: str


class TransactionResponse(BaseModel):
    id: str
    listing_id: str
    buyer_request_id: Optional[str] = None
    crop: str
    fpo_name: str
    buyer_name: str
    quantity_tonnes: float
    price_per_tonne_inr: float
    total_amount_inr: float
    status: str = Field("agreed", description="agreed | in_transit | delivered | completed")
    delivery_terms: Optional[str] = None
    created_at: str
