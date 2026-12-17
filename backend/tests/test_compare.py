"""POST /compare: hidden unless ENABLE_COMPARE=true; runs both engines."""

import httpx
import pytest

from app.engines import engine_client
from tests.fakes import fake_translation_response
from tests.test_opensource_engine import FakeEngineService

PATCH = "app.translator._client.models.generate_content"


@pytest.fixture
def opensource_service(monkeypatch):
    fake = FakeEngineService()
    monkeypatch.setattr(
        engine_client,
        "_client",
        httpx.Client(transport=httpx.MockTransport(fake.handler), base_url="http://engine:8001"),
    )
    yield fake
    engine_client.reset()


def _gemini_reply(**kwargs):
    return fake_translation_response(
        [{"original": "Hola.", "detected_language": "Spanish", "translation": "Hello."}], "Hello."
    )


def test_compare_is_404_when_disabled(client):
    resp = client.post("/compare", json={"text": "Hola.", "target_language": "English"})
    assert resp.status_code == 404


def test_compare_runs_both_engines(client, monkeypatch, opensource_service):
    monkeypatch.setattr("app.routes.compare.settings.enable_compare", True)
    monkeypatch.setattr(PATCH, _gemini_reply)
    resp = client.post("/compare", json={"text": "Hola.", "target_language": "English"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["target_language"] == "English"
    by_engine = {r["engine"]: r for r in body["results"]}
    assert set(by_engine) == {"gemini", "opensource"}
    assert by_engine["gemini"]["result"]["translation"] == "Hello."
    assert by_engine["opensource"]["result"]["translation"] == "<English>Hola."
    assert by_engine["opensource"]["result"]["detected_languages"] == ["Spanish"]
    assert all(r["error"] is None and r["seconds"] >= 0 for r in body["results"])


def test_compare_reports_one_engine_failing(client, monkeypatch, opensource_service):
    monkeypatch.setattr("app.routes.compare.settings.enable_compare", True)
    monkeypatch.setattr(PATCH, _gemini_reply)
    opensource_service.status = 503
    body = client.post("/compare", json={"text": "Hola.", "target_language": "Korean"}).json()
    by_engine = {r["engine"]: r for r in body["results"]}
    assert by_engine["opensource"]["result"] is None
    assert "not installed" in by_engine["opensource"]["error"]
    assert by_engine["gemini"]["result"] is not None


def test_compare_validates_language(client, monkeypatch):
    monkeypatch.setattr("app.routes.compare.settings.enable_compare", True)
    resp = client.post("/compare", json={"text": "Hola.", "target_language": "Klingon"})
    assert resp.status_code == 422
