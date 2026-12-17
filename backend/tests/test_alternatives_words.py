"""/alternatives and /words with Gemini mocked."""

import pytest

from app.services import alternatives as alternatives_service
from app.services import words as words_service
from tests.fakes import fake_json_response

PATCH = "app.translator._client.models.generate_content"


@pytest.fixture(autouse=True)
def _empty_caches():
    alternatives_service.clear_cache()
    words_service.clear_cache()
    yield


def _alternatives_reply():
    return fake_json_response(
        {
            "alternatives": [
                {"translation": "విజయం", "note": "same as current"},
                {"translation": "గెలుపు", "note": "more casual"},
                {"translation": "సఫలత", "note": "more formal"},
                {"translation": "గెలుపు", "note": "duplicate"},
                {"translation": "జయం", "note": "shorter, poetic"},
            ]
        }
    )


def test_alternatives_filter_current_and_duplicates(client, monkeypatch):
    monkeypatch.setattr(PATCH, lambda **kwargs: _alternatives_reply())
    resp = client.post(
        "/alternatives",
        json={"sentence": "Success", "target_language": "Telugu", "current_translation": "విజయం"},
    )
    assert resp.status_code == 200
    items = resp.json()["alternatives"]
    assert [i["translation"] for i in items] == ["గెలుపు", "సఫలత", "జయం"]
    assert items[0] == {"translation": "గెలుపు", "note": "more casual", "romanized": "gelupu"}


def test_alternatives_are_cached(client, monkeypatch):
    calls = {"count": 0}

    def fake_generate(**kwargs):
        calls["count"] += 1
        return _alternatives_reply()

    monkeypatch.setattr(PATCH, fake_generate)
    payload = {"sentence": "Success", "target_language": "Telugu", "current_translation": "x"}
    assert client.post("/alternatives", json=payload).status_code == 200
    assert client.post("/alternatives", json=payload).status_code == 200
    assert calls["count"] == 1
    # A different tone is a different cache key.
    assert client.post("/alternatives", json={**payload, "tone": "formal"}).status_code == 200
    assert calls["count"] == 2


def test_alternatives_latin_target_has_no_romanized(client, monkeypatch):
    reply = fake_json_response({"alternatives": [{"translation": "Triunfo", "note": "more poetic"}]})
    monkeypatch.setattr(PATCH, lambda **kwargs: reply)
    items = client.post(
        "/alternatives", json={"sentence": "Success", "target_language": "Spanish"}
    ).json()["alternatives"]
    assert items == [{"translation": "Triunfo", "note": "more poetic", "romanized": None}]


def test_words_returns_romanized_and_details(client, monkeypatch):
    reply = fake_json_response(
        {
            "words": [
                {"text": "విజయం", "meaning": "success", "part_of_speech": "noun",
                 "note": "Common word."},
                {"text": "సాధించవచ్చు", "meaning": "can achieve", "part_of_speech": "verb",
                 "note": ""},
            ]
        }
    )
    monkeypatch.setattr(PATCH, lambda **kwargs: reply)
    resp = client.post(
        "/words", json={"sentence": "విజయం సాధించవచ్చు", "language": "Telugu"}
    )
    assert resp.status_code == 200
    words = resp.json()["words"]
    assert words[0] == {
        "text": "విజయం", "romanized": "vijayam", "meaning": "success",
        "part_of_speech": "noun", "note": "Common word.",
    }
    assert words[1]["note"] is None


def test_words_chinese_is_pre_segmented_with_jieba(client, monkeypatch):
    seen = {}

    def fake_generate(**kwargs):
        seen["contents"] = kwargs["contents"]
        return fake_json_response(
            {"words": [{"text": "成功", "meaning": "success", "part_of_speech": "noun", "note": ""}]}
        )

    monkeypatch.setattr(PATCH, fake_generate)
    resp = client.post(
        "/words", json={"sentence": "努力是通往成功的关键。", "language": "Chinese (Simplified)"}
    )
    assert resp.status_code == 200
    assert '"成功"' in seen["contents"] and '"关键"' in seen["contents"]
    assert resp.json()["words"][0]["romanized"] == "cheng gong"


def test_words_are_cached(client, monkeypatch):
    calls = {"count": 0}

    def fake_generate(**kwargs):
        calls["count"] += 1
        return fake_json_response({"words": []})

    monkeypatch.setattr(PATCH, fake_generate)
    payload = {"sentence": "Hola amigo", "language": "Spanish", "explanation_language": "English"}
    client.post("/words", json=payload)
    client.post("/words", json=payload)
    assert calls["count"] == 1


def test_words_rejects_unknown_language(client):
    resp = client.post("/words", json={"sentence": "x", "language": "Klingon"})
    assert resp.status_code == 422
