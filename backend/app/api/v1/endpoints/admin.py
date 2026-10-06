"""FastAPI endpoints for Admin Telemetry, ML Benchmarks, Pipeline Health, and Audit Logs."""

from typing import Optional, List
from fastapi import APIRouter, Query, HTTPException, status
from app.schemas.admin import (
    MLTelemetryResponse,
    PipelineHealthResponse,
    AdminOverviewResponse,
)
from app.services.admin_service import (
    get_ml_telemetry,
    get_pipeline_health,
    get_activity_logs,
    get_admin_overview,
)

router = APIRouter()


@router.get(
    "/admin/telemetry",
    response_model=MLTelemetryResponse,
    summary="Get ML Model Telemetry & Benchmarks",
)
async def fetch_ml_telemetry():
    """Returns model versions, empirical evaluation metrics, feature ablation, and leakage status."""
    try:
        return get_ml_telemetry()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve ML telemetry: {str(e)}",
        )


@router.get(
    "/admin/pipeline-health",
    response_model=PipelineHealthResponse,
    summary="Get Data Pipeline Health & Provenance",
)
async def fetch_pipeline_health():
    """Returns row counts, file sizes, and verification status of raw and processed datasets."""
    try:
        return get_pipeline_health()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve pipeline health: {str(e)}",
        )


@router.get(
    "/admin/activity-logs",
    summary="Get System Audit and Activity Trail",
)
async def fetch_activity_logs(
    limit: int = Query(50, ge=1, le=200, description="Max logs to return")
):
    """Returns auditable events including model promotions, predictions, listings, and transactions."""
    logs = get_activity_logs(limit=limit)
    return {"logs": logs, "count": len(logs)}


@router.get(
    "/admin/overview",
    response_model=AdminOverviewResponse,
    summary="Get Administrative Platform Overview KPIs",
)
async def fetch_admin_overview():
    """Returns summary KPIs for the administrative dashboard."""
    return get_admin_overview()
