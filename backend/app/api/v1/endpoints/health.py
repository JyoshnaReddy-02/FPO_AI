"""System health and status endpoints."""

from fastapi import APIRouter
from typing import Dict, Any
import sys
import platform

router = APIRouter()


@router.get("/health", response_model=Dict[str, Any])
async def health_check() -> Dict[str, Any]:
    """Health check endpoint to verify backend service and runtime status."""
    return {
        "status": "ok",
        "service": "fpo-ai-backend",
        "version": "0.1.0",
        "python_version": sys.version,
        "platform": platform.platform(),
        "database_connected": False,  # Will be wired to Supabase in Phase 4
        "model_loaded": False,        # Will be wired to ML in Phase 10
    }
