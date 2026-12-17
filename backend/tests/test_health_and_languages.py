NEW_LANGUAGES = {
    "Assamese", "Bodo", "Dogri", "Kashmiri", "Konkani", "Maithili", "Manipuri",
    "Nepali", "Odia", "Punjabi", "Sanskrit", "Santali", "Sindhi",
}
BETA = {"Bodo", "Dogri", "Kashmiri", "Konkani", "Maithili", "Manipuri", "Santali", "Sindhi"}
OTHER = {
    "English", "Spanish", "French", "German", "Japanese", "Chinese (Simplified)",
    "Korean", "Arabic",
}


def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_languages_returns_all_30(client):
    resp = client.get("/languages")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body) == 30
    for lang in body:
        assert set(lang.keys()) == {"name", "native_name", "bcp47", "script", "group", "beta"}
    names = {lang["name"] for lang in body}
    assert NEW_LANGUAGES <= names
    assert {"Telugu", "English"} <= names
    assert len(names) == 30


def test_languages_groups_and_beta(client):
    body = client.get("/languages").json()
    groups = [lang["group"] for lang in body]
    # Indian group first, then the other group.
    assert groups == ["indian"] * 22 + ["other"] * 8
    assert {lang["name"] for lang in body if lang["group"] == "other"} == OTHER
    assert {lang["name"] for lang in body if lang["beta"]} == BETA


def test_new_language_details(client):
    by_name = {lang["name"]: lang for lang in client.get("/languages").json()}
    assert by_name["Manipuri"]["native_name"] == "মৈতৈলোন্"
    assert by_name["Santali"]["script"] == "Ol Chiki"
    assert by_name["Punjabi"]["bcp47"] == "pa-IN"
    assert by_name["Nepali"]["bcp47"] == "ne-NP"
    assert by_name["Odia"]["bcp47"] == "or-IN"
    codes = {lang["bcp47"] for lang in by_name.values() if lang["name"] in NEW_LANGUAGES}
    assert codes == {
        "as-IN", "brx-IN", "doi-IN", "ks-IN", "kok-IN", "mai-IN", "mni-IN",
        "ne-NP", "or-IN", "pa-IN", "sa-IN", "sat-IN", "sd-IN",
    }


def test_capabilities_shape(client, monkeypatch):
    monkeypatch.setattr("app.routes.meta.tesseract_available", lambda: True)
    resp = client.get("/capabilities")
    assert resp.status_code == 200
    assert resp.json() == {
        "engine": "gemini", "tone": True, "alternatives": True, "alternative_notes": True,
        "word_details": True, "romanize": True, "ocr": True, "transcribe": False,
        "documents": True, "max_targets": 3,
    }


def test_capabilities_for_opensource_engine(client, monkeypatch):
    monkeypatch.setattr("app.engines.settings.translation_engine", "opensource")
    monkeypatch.setattr("app.routes.meta.tesseract_available", lambda: False)
    body = client.get("/capabilities").json()
    assert body["engine"] == "opensource"
    assert body["tone"] is False
    assert body["alternative_notes"] is False
    assert body["word_details"] is False
    assert body["ocr"] is False


def test_opensource_engine_answers_503(client, monkeypatch):
    monkeypatch.setattr("app.engines.settings.translation_engine", "opensource")
    resp = client.post("/translate", json={"text": "hola", "target_language": "Telugu"})
    assert resp.status_code == 503
    assert "not installed" in resp.json()["detail"]
