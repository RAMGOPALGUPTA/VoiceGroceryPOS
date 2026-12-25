"""Regression tests for voice-to-cart and cost-aware reporting."""

import uuid

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def make_product(name="Special rice", cost="20", price="50", unit="kg"):
    sku = "RGR-" + uuid.uuid4().hex[:12]
    payload = {
        "sku": sku,
        "name": name,
        "stock_quantity": "10",
        "stock_unit": unit,
        "sale_unit": unit,
        "selling_price": price,
        "cost_price": cost,
    }
    response = client.post("/api/v1/products", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_voice_multi_item_hindi_punjabi_and_units():
    rice = make_product(name="Rice batch " + uuid.uuid4().hex[:5])
    sugar = make_product(name="Sugar batch " + uuid.uuid4().hex[:5])
    assert (
        client.post(
            f"/api/v1/products/{rice['id']}/aliases", json={"alias": "chawal", "language": "hi"}
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/api/v1/products/{sugar['id']}/aliases",
            json={"alias": "shakkar", "language": "hi"},
        ).status_code
        == 201
    )
    response = client.post(
        "/api/v1/voice/interpret", json={"transcript": "do kilo chawal aur teen kilo shakkar"}
    )
    assert response.status_code == 200, response.text
    lines = {line["product_id"]: line for line in response.json()["items"]}
    assert lines[rice["id"]]["quantity"] == "2"
    assert lines[sugar["id"]]["quantity"] == "3"
    assert all(line["requires_confirmation"] for line in lines.values())


def test_voice_grams_convert_to_kg():
    product = make_product(name="Flour batch " + uuid.uuid4().hex[:5])
    assert (
        client.post(
            f"/api/v1/products/{product['id']}/aliases",
            json={"alias": "maida", "language": "hi"},
        ).status_code
        == 201
    )
    result = client.post("/api/v1/voice/interpret", json={"transcript": "500 gram maida"})
    assert result.status_code == 200, result.text
    line = next(line for line in result.json()["items"] if line["product_id"] == product["id"])
    assert line["quantity"] == "0.5"
    assert line["unit"] == "kg"


def test_profit_snapshot_is_immutable_and_reports_show_cost():
    product = make_product(name="Profit item " + uuid.uuid4().hex[:6], cost="31.25", price="50")
    checkout = client.post(
        "/api/v1/sales/checkout",
        json={
            "idempotency_key": str(uuid.uuid4()),
            "payment_method": "cash",
            "items": [{"product_id": product["id"], "quantity": "2"}],
        },
    )
    assert checkout.status_code == 201, checkout.text
    item = checkout.json()["items"][0]
    assert item["unit_cost_snapshot"] == "31.25"
    assert item["line_cost_snapshot"] == "62.50"
    assert (
        client.patch(f"/api/v1/products/{product['id']}", json={"cost_price": "40"}).status_code
        == 200
    )
    refreshed = client.get(f"/api/v1/sales/{checkout.json()['id']}")
    assert refreshed.status_code == 200
    assert refreshed.json()["items"][0]["line_cost_snapshot"] == "62.50"
    summary = client.get("/api/v1/reports/summary")
    assert summary.status_code == 200, summary.text
    assert summary.json()["all_time_financials"]["costed_lines"] >= 1


def test_stock_actions_deactivation_retains_record():
    product = make_product(name="Stock test " + uuid.uuid4().hex[:6])
    changed = client.post(
        f"/api/v1/inventory/products/{product['id']}/adjustments",
        json={"quantity_delta": "-2", "note": "Damaged stock"},
    )
    assert changed.status_code == 201, changed.text
    item = client.get(f"/api/v1/products/{product['id']}").json()
    assert item["stock_quantity"] == "8.000"
    disabled = client.delete(f"/api/v1/products/{product['id']}")
    assert disabled.status_code == 204
    item = client.get(f"/api/v1/products/{product['id']}").json()
    assert item["is_active"] is False


def test_voice_transcribe_multipart_reaches_engine(monkeypatch):
    from pathlib import Path

    from app.services import voice

    def fake_transcribe(path):
        assert Path(path).read_bytes() == b"test-audio"
        return {"text": "do kilo chawal", "language": "hi", "language_probability": 0.99}

    monkeypatch.setattr(voice, "transcribe_file", fake_transcribe)
    response = client.post(
        "/api/v1/voice/transcribe", files={"file": ("voice.webm", b"test-audio", "audio/webm")}
    )
    assert response.status_code == 200, response.text
    assert response.json()["text"] == "do kilo chawal"


def test_native_script_quantities():
    from types import SimpleNamespace

    from app.services.voice_nlu import interpret

    for name, phrase in [("चावल", "दो किलो चावल।"), ("ਚਾਵਲ", "ਦੋ ਕਿਲੋ ਚਾਵਲ.")]:
        product = SimpleNamespace(
            id=1, name=name, sku="rice", brand=None, sale_unit="kg", selling_price=25
        )
        result = interpret(phrase, [product], [])
        assert result["items"][0]["quantity"] == "2"
        assert result["unmatched_text"] == ""


def test_whisper_english_quantity_with_of():
    from types import SimpleNamespace

    from app.services.voice_nlu import interpret

    products = [
        SimpleNamespace(id=i, name=name, sku=name, brand=None, sale_unit=unit, selling_price=25)
        for i, (name, unit) in enumerate([("rice", "kg"), ("sugar", "packet")])
    ]
    result = interpret(
        "Please add 2 kg of rice and 3 packets of sugar to my shopping cart.", products, []
    )
    assert [item["quantity"] for item in result["items"]] == ["2", "3"]


def test_suffix_quantities_do_not_leak_to_next_product():
    from types import SimpleNamespace

    from app.services.voice_nlu import interpret

    products = [
        SimpleNamespace(id=i, name=name, sku=name, brand=None, sale_unit="kg", selling_price=20)
        for i, name in enumerate(["rice", "sugar"])
    ]
    result = interpret("rice two kilograms and sugar 500g", products, [])
    assert [item["quantity"] for item in result["items"]] == ["2", "0.5"]
