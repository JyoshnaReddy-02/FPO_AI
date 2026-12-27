"""Pytest session fixtures to prevent tests from mutating data/local_app_db.json."""

import shutil
from pathlib import Path
import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
LOCAL_DB_PATH = REPO_ROOT / "data" / "local_app_db.json"


@pytest.fixture(scope="session", autouse=True)
def preserve_local_app_db(tmp_path_factory):
    """Backs up data/local_app_db.json before the test session and restores it afterward."""
    if not LOCAL_DB_PATH.exists():
        yield
        return

    backup_file = tmp_path_factory.mktemp("db_backup") / "local_app_db.json"
    shutil.copy2(LOCAL_DB_PATH, backup_file)
    try:
        yield
    finally:
        shutil.copy2(backup_file, LOCAL_DB_PATH)
