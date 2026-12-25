from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_untrusted_browser_origin_cannot_read_local_pos_api():
    result = client.get("/api/v1/products", headers={"Origin": "https://untrusted.example"})
    assert "access-control-allow-origin" not in result.headers


def test_packaged_electron_origin_is_allowed():
    result = client.get("/api/v1/products", headers={"Origin": "smartvoice://app"})
    assert result.headers.get("access-control-allow-origin") == "smartvoice://app"


def test_dev_local_origin_is_allowed():
    result = client.get("/api/v1/products", headers={"Origin": "http://127.0.0.1:5173"})
    assert result.headers.get("access-control-allow-origin") == "http://127.0.0.1:5173"
