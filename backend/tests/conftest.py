"""Always run API tests on a disposable database, including local pytest runs."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory

import pytest

# Test modules construct clients at import time. Select the test database
# before collecting those modules or reading application settings.
_database_dir = TemporaryDirectory(prefix="voicepos-tests-")
_database = Path(_database_dir.name) / "tests.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_database.as_posix()}"


@pytest.fixture(scope="session", autouse=True)
def test_database():
    from app.database.migrate import ensure_local_schema
    from app.database.session import engine

    assert Path(engine.url.database).resolve() == _database.resolve()
    ensure_local_schema()
    yield
    engine.dispose()
    _database_dir.cleanup()
