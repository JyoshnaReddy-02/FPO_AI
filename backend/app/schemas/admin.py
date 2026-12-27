"""Pydantic schemas for admin telemetry, ML benchmarks, pipeline health, and audit logs."""

from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field


class BenchmarkExperiment(BaseModel):
    id: str
    name: str
    algorithm: str
    features: List[str]
    features_count: int
    mae: float
    rmse: float
    r2: float
    mape: str
    status: str
    is_champion: bool


class CropComparisonItem(BaseModel):
    crop: str
    global_rmse: float
    crop_specific_rmse: float
    winning_model: str
    delta_rmse: float


class MLTelemetryResponse(BaseModel):
    model_version: str
    algorithm: str
    feature_group: str
    training_samples: int
    validation_samples: int
    test_samples: int
    total_samples: int
    test_metrics: Dict[str, float]
    validation_metrics: Dict[str, float]
    experiments: List[BenchmarkExperiment]
    crop_comparisons: List[CropComparisonItem]
    leakage_prevention: Dict[str, Any]


class DatasetHealthItem(BaseModel):
    name: str
    file_name: str
    records_count: int
    size_kb: float
    source: str
    status: str
    verified_at: str


class PipelineHealthResponse(BaseModel):
    pipeline_status: str
    total_processed_rows: int
    leakage_audit_passed: bool
    target_variable: str
    temporal_coverage: str
    datasets: List[DatasetHealthItem]


class ActivityLogItem(BaseModel):
    id: str
    timestamp: str
    action_type: str
    entity_type: str
    entity_id: str
    actor: str
    details: Dict[str, Any]


class AdminOverviewResponse(BaseModel):
    total_predictions: int
    total_listings: int
    total_buyer_requests: int
    total_transactions: int
    total_users: Optional[int] = 0
    model_version: str
    system_status: str
