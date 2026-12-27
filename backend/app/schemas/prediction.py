"""Pydantic schemas for crop yield prediction and XAI decision support."""

from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    state: str = Field(..., examples=["Tamil Nadu"], description="State name")
    district: str = Field(..., examples=["Thanjavur"], description="District name")
    crop: str = Field(..., examples=["Paddy (Rice)"], description="Configurable crop master name")
    season: str = Field(..., examples=["Kuruvai"], description="Agro-climatic season")
    cultivated_area_ha: float = Field(..., gt=0, examples=[3.0], description="Cultivated land area in hectares")

    # Optional environmental & soil attributes (defaults back to district medians if omitted)
    rainfall_mm: Optional[float] = Field(None, ge=0, examples=[980.0], description="Seasonal cumulative precipitation")
    temp_max_c: Optional[float] = Field(None, examples=[33.5], description="Mean daily maximum temperature in C")
    temp_min_c: Optional[float] = Field(None, examples=[23.2], description="Mean daily minimum temperature in C")
    humidity_pct: Optional[float] = Field(None, ge=0, le=100, examples=[76.0], description="Relative humidity percentage")

    soil_ph: Optional[float] = Field(None, ge=0, le=14, examples=[6.8], description="Soil pH value")
    soil_nitrogen: Optional[float] = Field(None, ge=0, examples=[240.0], description="Available Nitrogen in kg/ha")
    soil_phosphorus: Optional[float] = Field(None, ge=0, examples=[18.0], description="Available Phosphorus in kg/ha")
    soil_potassium: Optional[float] = Field(None, ge=0, examples=[280.0], description="Available Potassium in kg/ha")
    soil_oc_pct: Optional[float] = Field(None, ge=0, examples=[0.65], description="Organic Carbon percentage")

    user_id: Optional[str] = Field("usr_farmer_001", description="Farmer or user identifier")
    crop_cycle_id: Optional[str] = Field(None, description="Linked farm crop cycle identifier")


class FeatureAttribution(BaseModel):
    feature: str
    shap_impact_t_per_ha: float
    is_positive: bool


class MultilingualNarrative(BaseModel):
    en: str
    ta: str
    hi: str


class PredictionExplanationResponse(BaseModel):
    base_expected_yield_t_per_ha: float
    top_positive_features: List[FeatureAttribution]
    top_negative_features: List[FeatureAttribution]
    all_attributions: List[FeatureAttribution]
    explanations: MultilingualNarrative


class PredictionInterval(BaseModel):
    confidence_level: float = 0.90
    yield_lower_t_per_ha: float
    yield_upper_t_per_ha: float
    half_width_t_per_ha: float
    production_lower_tonnes: float
    production_upper_tonnes: float
    scope: str = Field(..., description="per-crop | global")
    calibration_samples: int
    method: str = "Split Conformal (2019-2020 validation residuals)"


class PredictionResponse(BaseModel):
    id: str
    user_id: str
    crop_cycle_id: Optional[str] = None
    state: str
    district: str
    crop: str
    season: str
    cultivated_area_ha: float
    predicted_yield_t_per_ha: float
    predicted_production_tonnes: float
    estimated_demand_tonnes: float
    potential_surplus_tonnes: float
    risk_status: str = Field(..., description="Potential Surplus Risk | Balanced | Shortage Risk")
    risk_percentage: float
    demand_methodology_label: str = "Estimated Demand (HCES 2023-24)"
    model_version: str
    feature_snapshot: Dict[str, Any]
    prediction_interval: Optional[PredictionInterval] = None
    explanation: PredictionExplanationResponse
    created_at: str


class CropSimulationOption(BaseModel):
    crop: str
    predicted_yield_t_per_ha: float
    yield_lower_t_per_ha: float
    yield_upper_t_per_ha: float
    predicted_production_tonnes: float
    estimated_demand_tonnes: float
    risk_status: str
    risk_percentage: float
    is_selected: bool


class SimulationResponse(BaseModel):
    state: str
    district: str
    crop: str
    season: str
    cultivated_area_ha: float
    predicted_yield_t_per_ha: float
    predicted_production_tonnes: float
    estimated_demand_tonnes: float
    potential_surplus_tonnes: float
    risk_status: str
    risk_percentage: float
    model_version: str
    feature_snapshot: Dict[str, Any]
    prediction_interval: PredictionInterval
    explanation: PredictionExplanationResponse
    crop_comparisons: List[CropSimulationOption]

