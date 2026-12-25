import os
import subprocess
import sys


def test_lifespan_initializes_and_reopens_database(tmp_path):
    env = dict(os.environ, DATABASE_URL=f"sqlite:///{(tmp_path / 'shop.db').as_posix()}")
    subprocess.run(
        [
            sys.executable,
            "-c",
            """
import logging
from fastapi.testclient import TestClient
from app.main import app
logger = logging.getLogger("uvicorn.error")
for _ in range(2):
    with TestClient(app) as client:
        assert not logger.disabled
        assert client.get("/health").json()["database"] == "connected"
        assert client.get("/api/v1/products").json() == []
""",
        ],
        env=env,
        check=True,
        timeout=45,
    )
    assert not list(tmp_path.glob("*.backup-*"))
