def test_rejects_empty_text(client):
    resp = client.post("/translate", json={"text": "", "target_language": "Telugu"})
    assert resp.status_code == 422
    assert isinstance(resp.json()["detail"], str)


def test_rejects_text_over_5000_chars(client):
    resp = client.post(
        "/translate", json={"text": "a" * 5001, "target_language": "Telugu"}
    )
    assert resp.status_code == 422
    assert "5,000" in resp.json()["detail"]


def test_rejects_unknown_target_language(client):
    resp = client.post(
        "/translate", json={"text": "hello", "target_language": "Klingon"}
    )
    assert resp.status_code == 422
    assert resp.json()["detail"] == "'Klingon' is not a supported language"


def test_accepts_text_at_the_limit(client, monkeypatch):
    from app.models import TranslateResponse

    monkeypatch.setattr(
        "app.translator.translate",
        lambda text, target_language, tone, romanize: TranslateResponse(
            target_language=target_language,
            sentences=[],
            translation="",
            detected_languages=[],
        ),
    )
    resp = client.post(
        "/translate", json={"text": "a" * 5000, "target_language": "Telugu"}
    )
    assert resp.status_code == 200


def test_rejects_both_target_fields(client):
    resp = client.post(
        "/translate",
        json={"text": "hi", "target_language": "Telugu", "target_languages": ["Hindi"]},
    )
    assert resp.status_code == 422
    assert "not both" in resp.json()["detail"]


def test_rejects_neither_target_field(client):
    resp = client.post("/translate", json={"text": "hi"})
    assert resp.status_code == 422


def test_rejects_more_than_3_targets(client):
    resp = client.post(
        "/translate",
        json={"text": "hi", "target_languages": ["Telugu", "Hindi", "Tamil", "English"]},
    )
    assert resp.status_code == 422


def test_rejects_empty_targets_list(client):
    resp = client.post("/translate", json={"text": "hi", "target_languages": []})
    assert resp.status_code == 422


def test_rejects_duplicate_targets(client):
    resp = client.post(
        "/translate", json={"text": "hi", "target_languages": ["Telugu", "Telugu"]}
    )
    assert resp.status_code == 422


def test_rejects_unknown_language_in_targets(client):
    resp = client.post(
        "/translate", json={"text": "hi", "target_languages": ["Telugu", "Klingon"]}
    )
    assert resp.status_code == 422


def test_rejects_unknown_tone(client):
    resp = client.post(
        "/translate", json={"text": "hi", "target_language": "Telugu", "tone": "angry"}
    )
    assert resp.status_code == 422
