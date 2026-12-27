"""FastAPI endpoints for Admin Telemetry, ML Benchmarks, Pipeline Health, and Audit Logs."""

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Query, HTTPException, status, Response, Body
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
    get_user_directory,
    generate_users_csv_report,
    sync_users_from_frontend,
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


@router.get(
    "/admin/users",
    summary="Get Registered Users and Login Telemetry Directory",
)
async def fetch_user_directory():
    """Returns list of all active registered farmers, buyers, and administrators with login statistics."""
    try:
        users = get_user_directory()
        return {"users": users, "count": len(users)}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch user directory: {str(e)}",
        )


@router.get(
    "/admin/users/export",
    summary="Export User Directory and Telemetry to Excel CSV Spreadsheet",
)
async def export_users_csv():
    """Returns a direct downloadable RFC-4180 CSV with UTF-8 BOM for Microsoft Excel."""
    try:
        csv_data = generate_users_csv_report()
        return Response(
            content=csv_data,
            media_type="text/csv",
            headers={
                "Content-Disposition": 'attachment; filename="fpo_users_logins_report.csv"',
                "Content-Type": "text/csv; charset=utf-8",
            },
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate CSV export: {str(e)}",
        )


@router.post(
    "/admin/users/sync",
    summary="Sync Frontend Registered Users with Database Directory",
)
async def sync_users(payload: List[Dict[str, Any]] = Body(...)):
    """Synchronizes users registered in local client storage with the server database."""
    try:
        updated_users = sync_users_from_frontend(payload)
        return {"users": updated_users, "count": len(updated_users), "status": "synced"}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to sync users: {str(e)}",
        )
