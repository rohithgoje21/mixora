"""Tone, romanization and multi-target on /translate, with Gemini mocked."""

import json
import threading

from tests.fakes import fake_json_response, fake_translation_response

PATCH = "app.translator._client.models.generate_content"

TELUGU_REPLY = fake_translation_response(
    sentences=[{"original": "Success", "detected_language": "English", "translation": "విజయం"}],
    translation="విజయం",
)


def test_tone_is_sent_to_the_model(client, monkeypatch):
    seen = {}

    def fake_generate(**kwargs):
        seen["contents"] = kwargs["contents"]
        return TELUGU_REPLY

    monkeypatch.setattr(PATCH, fake_generate)
    resp = client.post(
        "/translate", json={"text": "Success", "target_language": "Telugu", "tone": "formal"}
    )
    assert resp.status_code == 200
    assert "Tone: formal" in seen["contents"]
    assert "Telugu script" in seen["contents"]


def test_romanize_fills_romanized_for_non_latin_target(client, monkeypatch):
    monkeypatch.setattr(PATCH, lambda **kwargs: TELUGU_REPLY)
    resp = client.post(
        "/translate", json={"text": "Success", "target_language": "Telugu", "romanize": True}
    )
    body = resp.json()
    assert body["romanized"] == "vijayam"
    assert body["sentences"][0]["romanized"] == "vijayam"


def test_romanized_is_null_without_the_flag(client, monkeypatch):
    monkeypatch.setattr(PATCH, lambda **kwargs: TELUGU_REPLY)
    body = client.post("/translate", json={"text": "Success", "target_language": "Telugu"}).json()
    assert body["romanized"] is None
    assert body["sentences"][0]["romanized"] is None


def test_romanized_is_null_for_latin_target(client, monkeypatch):
    reply = fake_translation_response(
        sentences=[{"original": "విజయం", "detected_language": "Telugu", "translation": "Éxito"}],
        translation="Éxito",
    )
    monkeypatch.setattr(PATCH, lambda **kwargs: reply)
    body = client.post(
        "/translate", json={"text": "విజయం", "target_language": "Spanish", "romanize": True}
    ).json()
    assert body["romanized"] is None
    assert body["sentences"][0]["romanized"] is None


def _multi_fake(calls, lock, split_counts=None):
    first = fake_translation_response(
        sentences=[
            {"original": "Hola.", "detected_language": "Spanish", "translation": "హలో."},
            {"original": "Thanks.", "detected_language": "English", "translation": "ధన్యవాదాలు."},
        ],
        translation="హలో. ధన్యవాదాలు.",
    )
    split_replies = {
        "Hindi": {"translations": ["नमस्ते।", "धन्यवाद।"], "translation": "नमस्ते। धन्यवाद।"},
        "English": {"translations": ["Hello.", "Thanks."], "translation": "Hello. Thanks."},
    }

    def fake_generate(**kwargs):
        contents = kwargs["contents"]
        with lock:
            calls.append(contents)
        if "<sentences>" not in contents:
            return first
        target = contents.split("Target language: ", 1)[1].split(" ", 1)[0]
        reply = dict(split_replies[target])
        if split_counts is not None:
            reply["translations"] = reply["translations"][: split_counts]
        return fake_json_response(reply)

    return fake_generate


def test_multi_target_detects_once_and_keeps_order(client, monkeypatch):
    calls, lock = [], threading.Lock()
    monkeypatch.setattr(PATCH, _multi_fake(calls, lock))
    resp = client.post(
        "/translate",
        json={
            "text": "Hola. Thanks.",
            "target_languages": ["Telugu", "Hindi", "English"],
            "romanize": True,
        },
    )
    assert resp.status_code == 200
    results = resp.json()["results"]
    assert [r["target_language"] for r in results] == ["Telugu", "Hindi", "English"]
    assert len(calls) == 3
    # One full split/detect call, then two calls that reuse the split.
    assert sum("<sentences>" in c for c in calls) == 2
    split_payload = calls[1].split("<sentences>\n", 1)[1].split("\n</sentences>")[0]
    assert json.loads(split_payload) == [
        {"original": "Hola.", "language": "Spanish"},
        {"original": "Thanks.", "language": "English"},
    ]
    hindi = results[1]
    assert hindi["detected_languages"] == ["Spanish", "English"]
    assert hindi["sentences"][0]["original"] == "Hola."
    assert hindi["sentences"][1]["translation"] == "धन्यवाद।"
    assert hindi["romanized"] == "namaste. dhanyavad."
    assert results[2]["romanized"] is None  # English is Latin script


def test_multi_target_wrong_sentence_count_retries_then_502(client, monkeypatch):
    calls, lock = [], threading.Lock()
    monkeypatch.setattr(PATCH, _multi_fake(calls, lock, split_counts=1))
    resp = client.post(
        "/translate", json={"text": "Hola. Thanks.", "target_languages": ["Telugu", "Hindi"]}
    )
    assert resp.status_code == 502
    assert len(calls) == 3  # first call + split call + one retry


def test_single_item_targets_list_returns_results(client, monkeypatch):
    monkeypatch.setattr(PATCH, lambda **kwargs: TELUGU_REPLY)
    resp = client.post("/translate", json={"text": "Success", "target_languages": ["Telugu"]})
    assert resp.status_code == 200
    assert len(resp.json()["results"]) == 1
