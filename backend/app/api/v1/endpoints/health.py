"""System health and status endpoints."""

from fastapi import APIRouter
from typing import Dict, Any
import sys
import platform
from app.core.config import settings

router = APIRouter()


@router.get("/health", response_model=Dict[str, Any])
async def health_check() -> Dict[str, Any]:
    """Health check endpoint to verify backend service, runtime, and database status."""
    from app.services.supabase_client import get_supabase_client
    db = get_supabase_client()
    crops_res = db.table("crops").select("*").execute()

    is_live = bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY)

    return {
        "status": "ok",
        "service": "fpo-ai-backend",
        "version": "0.1.0",
        "python_version": sys.version,
        "platform": platform.platform(),
        "database": {
            "connected": True,
            "mode": "live_supabase" if is_live else "local_emulation",
            "seed_crops_count": len(crops_res.data),
        },
        "model_loaded": False,
    }
