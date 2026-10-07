from fastapi import APIRouter
from app.api.v1.endpoints import health, predictions, marketplace, admin, tts

api_router = APIRouter()
api_router.include_router(health.router, tags=["Health"])
api_router.include_router(predictions.router, tags=["Predictions & XAI"])
api_router.include_router(marketplace.router, tags=["Agricultural Marketplace"])
api_router.include_router(admin.router, tags=["Admin & Telemetry"])
api_router.include_router(tts.router, prefix="/tts", tags=["Text-to-Speech Engine"])
