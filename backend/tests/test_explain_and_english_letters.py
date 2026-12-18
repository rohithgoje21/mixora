"""/explain and the english_letters flag, with Gemini mocked."""

import pytest

from app.languages import typed_in_english_letters
from app.services import explain as explain_service
from tests.fakes import fake_json_response, fake_translation_response

PATCH = "app.translator._client.models.generate_content"


@pytest.fixture(autouse=True)
def _empty_cache():
    explain_service.clear_cache()
    yield


@pytest.mark.parametrize(
    ("text", "language", "expected"),
    [
        ("nenu office ki late avtha", "Telugu", True),
        ("kya haal hai bhai?", "Hindi", True),
        ("నేను వస్తున్నా", "Telugu", False),
        ("Every day is new", "English", False),
        ("Hola amigo", "Spanish", False),
        ("Ciao bella", "Italian", False),  # not a supported language
        ("12345 !!", "Telugu", False),
    ],
)
def test_typed_in_english_letters(text, language, expected):
    assert typed_in_english_letters(text, language) is expected


def test_translate_marks_sentences_typed_in_english_letters(client, monkeypatch):
    reply = fake_translation_response(
        [
            {"original": "nenu late avtha.", "detected_language": "Telugu", "translation": "I will be late."},
            {"original": "Sorry!", "detected_language": "English", "translation": "Sorry!"},
        ],
        "I will be late. Sorry!",
    )
    monkeypatch.setattr(PATCH, lambda **kwargs: reply)
    resp = client.post("/translate", json={"text": "nenu late avtha. Sorry!", "target_language": "English"})
    assert resp.status_code == 200
    assert [s["english_letters"] for s in resp.json()["sentences"]] == [True, False]


def test_explain_returns_meaning_and_notes(client, monkeypatch):
    calls = {"count": 0}

    def fake_generate(**kwargs):
        calls["count"] += 1
        return fake_json_response(
            {
                "meaning": "They are saying it was very easy.",
                "notes": [
                    {"phrase": "piece of cake", "explanation": "An idiom: something very easy."},
                    {"phrase": " ", "explanation": "dropped: empty phrase"},
                ],
            }
        )

    monkeypatch.setattr(PATCH, fake_generate)
    payload = {"sentence": "That exam was a piece of cake.", "language": "English"}
    resp = client.post("/explain", json=payload)
    assert resp.status_code == 200
    assert resp.json() == {
        "meaning": "They are saying it was very easy.",
        "notes": [{"phrase": "piece of cake", "explanation": "An idiom: something very easy."}],
    }
    assert client.post("/explain", json=payload).status_code == 200
    assert calls["count"] == 1  # cached


def test_explain_rejects_unknown_explanation_language(client):
    resp = client.post(
        "/explain", json={"sentence": "Hi", "language": "English", "explanation_language": "Klingon"}
    )
    assert resp.status_code == 422


def test_explain_unavailable_on_opensource_engine(client, monkeypatch):
    monkeypatch.setattr("app.engines.settings.translation_engine", "opensource")
    resp = client.post("/explain", json={"sentence": "Hi", "language": "English"})
    assert resp.status_code == 503
    assert "aren't available" in resp.json()["detail"]
