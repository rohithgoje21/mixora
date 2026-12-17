def test_rejects_empty_text(client):
    resp = client.post("/translate", json={"text": "", "target_language": "Telugu"})
    assert resp.status_code == 422


def test_rejects_text_over_5000_chars(client):
    resp = client.post(
        "/translate", json={"text": "a" * 5001, "target_language": "Telugu"}
    )
    assert resp.status_code == 422


def test_rejects_unknown_target_language(client):
    resp = client.post(
        "/translate", json={"text": "hello", "target_language": "Klingon"}
    )
    assert resp.status_code == 422


def test_accepts_text_at_the_limit(client, monkeypatch):
    from app.models import TranslateResponse

    monkeypatch.setattr(
        "app.main.translate",
        lambda text, target_language: TranslateResponse(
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
