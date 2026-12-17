"""The HTTP API with an empty models folder, and IndicTrans2's pre/post
processing (pure Python, no model needed)."""

import pytest
from fastapi.testclient import TestClient

from engine_app import indic_processor


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    import os

    os.environ["MODELS_DIR"] = str(tmp_path_factory.mktemp("models"))
    from engine_app.main import app

    with TestClient(app) as test_client:
        yield test_client


def test_health_lists_missing_models(client):
    body = client.get("/health").json()
    assert body["status"] == "degraded"
    assert "it2-en-indic" in body["missing"]
    assert body["models"] == []


def test_split_and_detect(client):
    split = client.post("/split", json={"text": "Hola amigo. నేను వస్తున్నా.\nBye"}).json()
    assert split["sentences"] == ["Hola amigo.", "నేను వస్తున్నా.", "Bye"]
    assert split["separators"] == [" ", "\n", ""]
    detected = client.post("/detect", json={"sentences": split["sentences"][:2]}).json()
    assert detected["languages"] == ["Spanish", "Telugu"]


def test_translate_needs_its_model(client):
    resp = client.post(
        "/translate-sentences", json={"sentences": ["Hello"], "target_language": "Telugu"}
    )
    assert resp.status_code == 503
    assert "it2-en-indic" in resp.json()["detail"]


def test_translate_same_language_needs_no_model(client):
    resp = client.post(
        "/translate-sentences",
        json={"sentences": ["Hello"], "source_languages": ["English"], "target_language": "English"},
    )
    assert resp.status_code == 200
    assert resp.json()["results"] == [
        {"source_language": "English", "translation": "Hello", "alternatives": []}
    ]


def test_unknown_target_language_is_422(client):
    resp = client.post(
        "/translate-sentences", json={"sentences": ["Hello"], "target_language": "Klingon"}
    )
    assert resp.status_code == 422


def test_preprocess_adds_tags_and_converts_indic_script_to_devanagari():
    text, _ = indic_processor.preprocess("కష్టపడితే ఏదైనా సాధించవచ్చు.", "tel_Telu", "eng_Latn")
    assert text.startswith("tel_Telu eng_Latn ")
    assert "कष्टपडिते" in text


def test_placeholders_protect_urls_and_numbers():
    text, placeholders = indic_processor.preprocess(
        "Visit https://example.com before 12/05/2024.", "eng_Latn", "hin_Deva"
    )
    assert "example.com" not in text and "12/05/2024" not in text
    restored = indic_processor.postprocess("<ID1> <ID2>", "hin_Deva", placeholders)
    assert sorted(restored.split()) == sorted(["https://example.com", "12/05/2024"])


def test_postprocess_converts_back_to_the_target_script():
    assert indic_processor.postprocess("नमस्ते", "tel_Telu", {}) == "నమస్తే"
    assert indic_processor.postprocess("It costs < ID1 > .", "eng_Latn", {"< ID1 >": "2500"}) == (
        "It costs 2500."
    )
