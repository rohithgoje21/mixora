"""The open-source engine (TRANSLATION_ENGINE=opensource) with the engine
service mocked by an httpx MockTransport -- no models, no network."""

import json
import re

import httpx
import pytest

from app.engines import engine_client
from app.services import alternatives as alternatives_service
from app.services import words as words_service

def _split(text: str) -> dict:
    sentences, separators = [], []
    for match in re.finditer(r"[^.!?。\n]+[.!?。]?", text):
        chunk = match.group(0).strip()
        if not chunk:
            continue
        sentences.append(chunk)
        rest = text[match.end():]
        separators.append(rest[: len(rest) - len(rest.lstrip())])
    return {"sentences": sentences, "separators": separators}


def _detect(sentence: str) -> str:
    if any("ఀ" <= c <= "౿" for c in sentence):
        return "Telugu"
    return "Spanish" if "Hola" in sentence else "English"


class FakeEngineService:
    """Answers like engine/engine_app/main.py does."""

    def __init__(self):
        self.calls: list[tuple[str, dict]] = []
        self.status = 200

    def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        body = json.loads(request.content or b"{}")
        self.calls.append((path, body))
        if self.status != 200:
            return httpx.Response(self.status, json={"detail": "Model not installed: opus-x"})
        if path == "/split":
            return httpx.Response(200, json=_split(body["text"]))
        if path == "/detect":
            return httpx.Response(200, json={"languages": [_detect(s) for s in body["sentences"]]})
        if path == "/translate-sentences":
            sources = body["source_languages"] or [None] * len(body["sentences"])
            target = body["target_language"]
            results = [
                {
                    "source_language": source or _detect(sentence),
                    "translation": f"<{target}>{sentence}",
                    "alternatives": [f"alt{i}<{target}>{sentence}" for i in range(body["num_alternatives"])],
                }
                for sentence, source in zip(body["sentences"], sources)
            ]
            return httpx.Response(200, json={"results": results})
        return httpx.Response(404)

    def paths(self) -> list[str]:
        return [path for path, _ in self.calls]


@pytest.fixture
def service(monkeypatch):
    fake = FakeEngineService()
    monkeypatch.setattr("app.engines.settings.translation_engine", "opensource")
    monkeypatch.setattr(
        engine_client,
        "_client",
        httpx.Client(transport=httpx.MockTransport(fake.handler), base_url="http://engine:8001"),
    )
    alternatives_service.clear_cache()
    words_service.clear_cache()
    yield fake
    engine_client.reset()


def test_translate_returns_the_gemini_shape(client, service):
    resp = client.post(
        "/translate", json={"text": "Hola amigo. విజయం.", "target_language": "English", "tone": "formal"}
    )
    assert resp.status_code == 200
    body = resp.json()
    assert set(body) == {"target_language", "sentences", "translation", "romanized", "detected_languages"}
    assert body["detected_languages"] == ["Spanish", "Telugu"]
    assert body["sentences"][0] == {
        "original": "Hola amigo.", "detected_language": "Spanish",
        "translation": "<English>Hola amigo.", "romanized": None, "english_letters": False,
    }
    assert body["translation"] == "<English>Hola amigo. <English>విజయం."
    # Tone is not sent anywhere: the engine has no tone.
    assert all("tone" not in payload for _, payload in service.calls)
    assert service.paths() == ["/split", "/translate-sentences"]


def test_translate_keeps_line_breaks_and_romanizes(client, service):
    body = client.post(
        "/translate",
        json={"text": "Hello.\n\nHola.", "target_language": "Telugu", "romanize": True},
    ).json()
    assert body["translation"] == "<Telugu>Hello.\n\n<Telugu>Hola."
    assert body["romanized"] is not None
    assert body["sentences"][1]["romanized"] is not None


def test_japanese_target_joins_without_spaces(client, service):
    body = client.post("/translate", json={"text": "Hello. Hola.", "target_language": "Japanese"}).json()
    assert body["translation"] == "<Japanese>Hello.<Japanese>Hola."


def test_multi_target_splits_and_detects_once(client, service):
    resp = client.post(
        "/translate", json={"text": "Hola amigo. Hello.", "target_languages": ["Telugu", "Hindi"]}
    )
    assert resp.status_code == 200
    results = resp.json()["results"]
    assert [r["target_language"] for r in results] == ["Telugu", "Hindi"]
    assert results[1]["translation"] == "<Hindi>Hola amigo. <Hindi>Hello."
    assert service.paths().count("/split") == 1
    assert service.paths().count("/detect") == 1
    translate_calls = [p for path, p in service.calls if path == "/translate-sentences"]
    assert len(translate_calls) == 2
    assert all(p["source_languages"] == ["Spanish", "English"] for p in translate_calls)


def test_empty_text_needs_no_translation_call(client, service):
    body = client.post("/translate", json={"text": "   ", "target_language": "Hindi"}).json()
    assert body["sentences"] == [] and body["translation"] == ""
    assert "/translate-sentences" not in service.paths()


def test_alternatives_come_from_beam_search_without_notes(client, service):
    resp = client.post(
        "/alternatives",
        json={"sentence": "Hello", "target_language": "Hindi", "current_translation": "<Hindi>Hello"},
    )
    assert resp.status_code == 200
    items = resp.json()["alternatives"]
    assert [i["translation"] for i in items] == ["alt0<Hindi>Hello", "alt1<Hindi>Hello", "alt2<Hindi>Hello"]
    assert all(i["note"] is None and i["romanized"] is not None for i in items)
    payload = next(p for path, p in service.calls if path == "/translate-sentences")
    assert payload["num_alternatives"] == 3


def test_words_translate_each_word_without_details(client, service):
    resp = client.post(
        "/words", json={"sentence": "విజయం, సాధించవచ్చు!", "language": "Telugu"}
    )
    assert resp.status_code == 200
    words = resp.json()["words"]
    assert [w["text"] for w in words] == ["విజయం", "సాధించవచ్చు"]
    assert words[0]["meaning"] == "<English>విజయం"
    assert words[0]["romanized"] == "vijayam"
    assert all(w["part_of_speech"] is None and w["note"] is None for w in words)
    payload = next(p for path, p in service.calls if path == "/translate-sentences")
    assert payload["source_languages"] == ["Telugu", "Telugu"]
    assert payload["target_language"] == "English"


def test_words_chinese_uses_jieba_tokens(client, service):
    words = client.post(
        "/words", json={"sentence": "努力是通往成功的关键。", "language": "Chinese (Simplified)"}
    ).json()["words"]
    assert "成功" in [w["text"] for w in words]
    assert "。" not in [w["text"] for w in words]


def test_words_in_the_explanation_language_need_no_call(client, service):
    words = client.post(
        "/words", json={"sentence": "Hello world", "language": "English"}
    ).json()["words"]
    assert [(w["text"], w["meaning"]) for w in words] == [("Hello", "Hello"), ("world", "world")]
    assert "/translate-sentences" not in service.paths()


def test_translate_paragraphs_keeps_paragraphs(client, service):
    resp = client.post(
        "/translate-paragraphs",
        json={"paragraphs": ["Hello. Hola.", "", "Bye."], "target_language": "Hindi"},
    )
    assert resp.status_code == 200
    assert resp.json()["translations"] == ["<Hindi>Hello. <Hindi>Hola.", "", "<Hindi>Bye."]
    # All sentences of the chunk go to the engine in one batch.
    assert service.paths().count("/translate-sentences") == 1


def test_missing_model_is_a_friendly_503(client, service):
    service.status = 503
    resp = client.post("/translate", json={"text": "Hola.", "target_language": "Korean"})
    assert resp.status_code == 503
    assert "not installed" in resp.json()["detail"]


def test_engine_error_is_502(client, service):
    service.status = 500
    resp = client.post("/translate", json={"text": "Hola.", "target_language": "Korean"})
    assert resp.status_code == 502


def test_engine_timeout_is_504(client, service, monkeypatch):
    def slow(request):
        raise httpx.ReadTimeout("slow", request=request)

    monkeypatch.setattr(
        engine_client, "_client", httpx.Client(transport=httpx.MockTransport(slow), base_url="http://e")
    )
    resp = client.post("/translate", json={"text": "Hola.", "target_language": "Korean"})
    assert resp.status_code == 504


def test_unreachable_engine_is_a_friendly_503(client, monkeypatch):
    monkeypatch.setattr("app.engines.settings.translation_engine", "opensource")
    monkeypatch.setattr("app.engines.engine_client.settings.engine_url", "http://127.0.0.1:9")
    engine_client.reset()
    try:
        resp = client.post("/translate", json={"text": "hola", "target_language": "Telugu"})
    finally:
        engine_client.reset()
    assert resp.status_code == 503
    assert "not reachable" in resp.json()["detail"]


def test_capabilities_for_opensource(client, service, monkeypatch):
    monkeypatch.setattr("app.routes.meta.tesseract_available", lambda: True)
    body = client.get("/capabilities").json()
    assert body["engine"] == "opensource"
    assert (body["tone"], body["alternatives"], body["alternative_notes"]) == (False, True, False)
    assert (body["word_details"], body["romanize"]) == (False, True)
