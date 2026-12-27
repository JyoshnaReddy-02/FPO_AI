"""Prediction API endpoints."""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status
from app.schemas.prediction import PredictionRequest, PredictionResponse, SimulationResponse
from app.services.prediction_service import process_prediction, simulate_prediction
from app.services.supabase_client import get_supabase_client

router = APIRouter()


@router.post(
    "/predictions/simulate",
    response_model=SimulationResponse,
    status_code=status.HTTP_200_OK,
    summary="Simulate What-If Crop Yield, 90% Interval & Crop Alternatives (No DB Write)",
)
async def simulate_prediction_endpoint(req: PredictionRequest) -> SimulationResponse:
    """Stateless What-If simulator returning prediction, 90% conformal interval, SHAP, and 6-crop comparison."""
    try:
        return simulate_prediction(req)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Simulation failed: {str(e)}",
        )


@router.post(
    "/predictions",
    response_model=PredictionResponse,
    status_code=status.HTTP_200_OK,
    summary="Generate Explainable Crop Yield & Risk Forecast",
)
async def create_prediction(req: PredictionRequest) -> PredictionResponse:
    """Executes validated ML yield regression, estimated demand assessment, and local SHAP explanations."""
    try:
        return process_prediction(req)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Prediction failed: {str(e)}",
        )


@router.get(
    "/predictions",
    summary="List Stored Crop Yield Predictions",
)
async def list_predictions(
    user_id: Optional[str] = Query(None, description="Filter by user identifier"),
    limit: int = Query(50, ge=1, le=100),
):
    """Retrieves history of past predictions from Supabase database."""
    db = get_supabase_client()
    query = db.table("predictions").select("*")
    if user_id:
        query = query.eq("user_id", user_id)
    res = query.limit(limit).execute()
    return {"predictions": res.data, "count": len(res.data)}


@router.get(
    "/predictions/{prediction_id}",
    summary="Get Detailed Prediction Record",
)
async def get_prediction(prediction_id: str):
    """Retrieves single prediction record by ID."""
    db = get_supabase_client()
    res = db.table("predictions").select("*").eq("id", prediction_id).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Prediction {prediction_id} not found",
        )
    return res.data[0]
