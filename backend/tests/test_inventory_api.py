from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_product_search_endpoint_returns_list():
    response = client.get("/api/v1/products", params={"q": "rice"})
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_stock_adjustment_rejects_negative_balance_for_unknown_product():
    response = client.post(
        "/api/v1/inventory/products/999999/adjustments",
        json={"quantity_delta": "-1", "note": "Test invalid product"},
    )
    assert response.status_code == 404


def test_zero_adjustment_rejected_before_stock_write():
    response = client.post(
        "/api/v1/inventory/products/999999/adjustments",
        json={"quantity_delta": "0", "note": "No change"},
    )
    assert response.status_code == 422


def test_excel_import_is_previewed_before_commit_and_cannot_be_replayed():
    from io import BytesIO

    from openpyxl import Workbook

    workbook = Workbook()
    sheet = workbook.active
    sheet.append(["sku", "name", "price", "stock_quantity"])
    sheet.append(["XL-001", "Workbook rice", 55, 4])
    data = BytesIO()
    workbook.save(data)
    base = "/api/v1/inventory/import"
    response = client.post(
        f"{base}/preview", files={"file": ("inventory.xlsx", data.getvalue())}
    )
    assert response.status_code == 200, response.text
    preview = response.json()
    assert preview["valid_count"] == 1
    query = "/api/v1/products?q=XL-001"
    assert client.get(query).json() == []
    commit = f"{base}/{preview['import_id']}/commit?stock_mode=add"
    assert client.post(commit).status_code == 200
    assert client.post(commit).status_code == 409
    assert client.get(query).json()[0]["stock_quantity"] == "4.000"
