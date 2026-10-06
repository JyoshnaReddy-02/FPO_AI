"""API v1 Router registry."""

from fastapi import APIRouter
from app.api.v1.endpoints import health, predictions, marketplace

api_router = APIRouter()
api_router.include_router(health.router, tags=["Health"])
api_router.include_router(predictions.router, tags=["Predictions & XAI"])
api_router.include_router(marketplace.router, tags=["Marketplace & Trading"])
