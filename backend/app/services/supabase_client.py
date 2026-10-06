"""Supabase client service with dual-mode adapter.

Seamlessly operates in live Supabase PostgreSQL mode when SUPABASE_URL and
SUPABASE_ANON_KEY are present in environment, or local structured emulation mode
during offline development.
"""

from typing import Any, Dict, List, Optional
import os
import uuid
from datetime import datetime, timezone
from app.core.config import settings

# Attempt import of official supabase client
try:
    from supabase import create_client, Client
    HAS_SUPABASE_SDK = True
except ImportError:
    HAS_SUPABASE_SDK = False
    Client = Any


class APIResponse:
    """Mock API Response matching Supabase PostgREST client return structure."""
    def __init__(self, data: Any, count: Optional[int] = None):
        self.data = data
        self.count = count or (len(data) if isinstance(data, list) else 1)


class MockTableQuery:
    """Query builder mimicking Supabase postgrest-py syntax."""
    def __init__(self, table_name: str, store: Dict[str, List[Dict[str, Any]]], save_callback=None):
        self.table_name = table_name
        self.store = store
        self.save_callback = save_callback
        self._filters = []
        self._limit_count: Optional[int] = None
        self._order_col: Optional[str] = None
        self._order_desc: bool = False
        self._action = "select"
        self._payload = None

    def select(self, columns: str = "*"):
        self._action = "select"
        return self

    def insert(self, data: Any):
        self._action = "insert"
        self._payload = data if isinstance(data, list) else [data]
        return self

    def update(self, data: Dict[str, Any]):
        self._action = "update"
        self._payload = data
        return self

    def delete(self):
        self._action = "delete"
        return self

    def eq(self, column: str, value: Any):
        self._filters.append((column, value))
        return self

    def order(self, column: str, desc: bool = False):
        self._order_col = column
        self._order_desc = desc
        return self

    def limit(self, count: int):
        self._limit_count = count
        return self

    def execute(self) -> APIResponse:
        records = self.store.setdefault(self.table_name, [])

        if self._action == "insert":
            inserted = []
            for item in self._payload:
                new_row = dict(item)
                if "id" not in new_row:
                    new_row["id"] = str(uuid.uuid4())
                if "created_at" not in new_row:
                    new_row["created_at"] = datetime.now(timezone.utc).isoformat()
                records.append(new_row)
                inserted.append(new_row)
            if self.save_callback:
                self.save_callback()
            return APIResponse(data=inserted)

        # Filter
        results = list(records)
        for col, val in self._filters:
            results = [r for r in results if r.get(col) == val]

        if self._action == "update":
            updated = []
            for r in results:
                r.update(self._payload)
                r["updated_at"] = datetime.now(timezone.utc).isoformat()
                updated.append(r)
            if self.save_callback:
                self.save_callback()
            return APIResponse(data=updated)

        if self._action == "delete":
            deleted = list(results)
            for d in deleted:
                if d in records:
                    records.remove(d)
            if self.save_callback:
                self.save_callback()
            return APIResponse(data=deleted)

        # Select / Sort / Limit
        if self._order_col:
            results.sort(
                key=lambda x: x.get(self._order_col, ""),
                reverse=self._order_desc,
            )
        if self._limit_count is not None:
            results = results[:self._limit_count]

        return APIResponse(data=results)


import json
from pathlib import Path

DB_STORE_PATH = Path(__file__).resolve().parent.parent.parent.parent / "data" / "local_app_db.json"


class MockSupabaseClient:
    """In-memory and file-backed Supabase client pre-populated with master seed data."""
    def __init__(self):
        self.store: Dict[str, List[Dict[str, Any]]] = self._load_or_init()

    def _load_or_init(self) -> Dict[str, List[Dict[str, Any]]]:
        if DB_STORE_PATH.exists():
            try:
                with open(DB_STORE_PATH, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass

        default_store = {
            "crops": [
                {"id": "d0000000-0000-0000-0000-000000000001", "name": "Paddy (Rice)", "category": "Cereal", "yield_unit": "tonnes/ha", "typical_min_yield": 2.5, "typical_max_yield": 7.0},
                {"id": "d0000000-0000-0000-0000-000000000002", "name": "Maize (Corn)", "category": "Cereal", "yield_unit": "tonnes/ha", "typical_min_yield": 2.0, "typical_max_yield": 7.5},
                {"id": "d0000000-0000-0000-0000-000000000003", "name": "Groundnut (Peanut)", "category": "Oilseed", "yield_unit": "tonnes/ha", "typical_min_yield": 1.0, "typical_max_yield": 3.5},
                {"id": "d0000000-0000-0000-0000-000000000004", "name": "Blackgram (Urad)", "category": "Pulse", "yield_unit": "tonnes/ha", "typical_min_yield": 0.4, "typical_max_yield": 1.6},
                {"id": "d0000000-0000-0000-0000-000000000005", "name": "Greengram (Moong)", "category": "Pulse", "yield_unit": "tonnes/ha", "typical_min_yield": 0.4, "typical_max_yield": 1.4},
                {"id": "d0000000-0000-0000-0000-000000000006", "name": "Cotton", "category": "Fiber", "yield_unit": "tonnes/ha", "typical_min_yield": 0.8, "typical_max_yield": 3.2},
            ],
            "states": [
                {"id": "a0000000-0000-0000-0000-000000000001", "name": "Tamil Nadu", "code": "TN", "country": "India"},
                {"id": "a0000000-0000-0000-0000-000000000002", "name": "Andhra Pradesh", "code": "AP", "country": "India"},
                {"id": "a0000000-0000-0000-0000-000000000003", "name": "Karnataka", "code": "KA", "country": "India"},
            ],
            "districts": [
                {"id": "b0000000-0000-0000-0000-000000000001", "state_id": "a0000000-0000-0000-0000-000000000001", "name": "Thanjavur", "code": "TN-THJ"},
                {"id": "b0000000-0000-0000-0000-000000000002", "state_id": "a0000000-0000-0000-0000-000000000001", "name": "Tiruvarur", "code": "TN-TVR"},
                {"id": "b0000000-0000-0000-0000-000000000004", "state_id": "a0000000-0000-0000-0000-000000000001", "name": "Coimbatore", "code": "TN-CBE"},
            ],
            "seasons": [
                {"id": "c0000000-0000-0000-0000-000000000001", "name": "Kharif", "code": "KHARIF"},
                {"id": "c0000000-0000-0000-0000-000000000002", "name": "Rabi", "code": "RABI"},
                {"id": "c0000000-0000-0000-0000-000000000004", "name": "Kuruvai", "code": "KURUVAI"},
            ],
            "model_versions": [
                {
                    "id": "e0000000-0000-0000-0000-000000000001",
                    "version_tag": "v2.0-production",
                    "algorithm": "Ridge(alpha=0.01)",
                    "is_active": True,
                    "metrics_snapshot": {"mae": 0.3605, "rmse": 0.4793, "r2": 0.937, "mape": "12.48%"},
                }
            ],
            "predictions": [],
            "crop_listings": [],
            "buyer_requests": [],
            "transactions": [],
            "activity_logs": [],
        }
        self._save(default_store)
        return default_store

    def _save(self, store_to_save: Optional[Dict[str, Any]] = None):
        try:
            data = store_to_save or self.store
            DB_STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
            with open(DB_STORE_PATH, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
        except Exception:
            pass

    def save(self):
        self._save()

    def table(self, table_name: str) -> 'MockTableQuery':
        return MockTableQuery(table_name, self.store, self.save)


_mock_client_instance = MockSupabaseClient()


def get_supabase_client():
    """Returns official Supabase client if configured, otherwise returns emulation client."""
    if HAS_SUPABASE_SDK and settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY:
        try:
            return create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
        except Exception:
            return _mock_client_instance
    return _mock_client_instance
