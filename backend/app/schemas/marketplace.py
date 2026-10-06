"""Pydantic schemas for agricultural marketplace, buyer requests, and transactions."""

from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field


class CropListingCreate(BaseModel):
    user_id: str = Field(..., examples=["usr_farmer_001"], description="FPO or farmer user ID")
    crop: str = Field(..., examples=["Paddy (Rice)"], description="Crop name")
    variety: Optional[str] = Field("Ponni BPT 5204", description="Cultivar or variety")
    available_quantity_tonnes: float = Field(..., gt=0, examples=[45.0], description="Available harvest volume in tonnes")
    min_order_quantity_tonnes: float = Field(..., gt=0, examples=[5.0], description="Minimum order quantity in tonnes")
    price_per_tonne_inr: float = Field(..., gt=0, examples=[28500.0], description="Indicative wholesale price in INR/tonne")
    harvest_window: str = Field(..., examples=["Oct 2026 - Nov 2026"], description="Harvest or delivery timeframe")
    certified_organic: bool = Field(False, description="Whether batch is certified organic")
    quality_grade: str = Field("Grade A", description="Quality grade assessment")
    state: Optional[str] = Field("Tamil Nadu", description="State location")
    district: Optional[str] = Field("Thanjavur", description="District location")
    fpo_name: Optional[str] = Field("Thanjavur Delta Organic Farmer Co.", description="FPO organization name")


class CropListingResponse(BaseModel):
    id: str
    user_id: str
    crop: str
    variety: Optional[str] = None
    available_quantity_tonnes: float
    min_order_quantity_tonnes: float
    price_per_tonne_inr: float
    harvest_window: str
    certified_organic: bool
    quality_grade: str
    status: str
    state: str
    district: str
    fpo_name: str
    created_at: str


class BuyerRequestCreate(BaseModel):
    buyer_id: str = Field(..., examples=["usr_buyer_001"], description="Buyer user ID")
    listing_id: str = Field(..., examples=["list_001"], description="Referenced crop listing ID")
    requested_quantity_tonnes: float = Field(..., gt=0, examples=[10.0], description="Desired quantity in tonnes")
    offered_price_per_tonne_inr: Optional[float] = Field(None, gt=0, description="Offered price in INR/tonne")
    delivery_terms: Optional[str] = Field(None, description="Packaging or delivery instructions")


class BuyerRequestResponse(BaseModel):
    id: str
    buyer_id: str
    listing_id: str
    requested_quantity_tonnes: float
    offered_price_per_tonne_inr: float
    delivery_terms: Optional[str] = None
    status: str = Field(..., description="pending | accepted | rejected | counter_offered | fulfilled")
    created_at: str


class TransactionResponse(BaseModel):
    id: str
    listing_id: str
    buyer_request_id: Optional[str] = None
    seller_id: str
    buyer_id: str
    crop: str
    final_quantity_tonnes: float
    final_price_per_tonne_inr: float
    total_amount_inr: float
    status: str = Field(..., description="agreed | in_transit | delivered | completed")
    settlement_terms: Optional[str] = None
    created_at: str
