from tests.fakes import fake_translation_response


def _mock_translate_ok(monkeypatch):
    response = fake_translation_response(
        sentences=[{"original": "hi", "detected_language": "English", "translation": "నమస్తే"}],
        translation="నమస్తే",
    )
    monkeypatch.setattr(
        "app.translator._client.models.generate_content", lambda **kwargs: response
    )


def test_31st_request_in_a_minute_is_rate_limited(client, monkeypatch):
    _mock_translate_ok(monkeypatch)

    for _ in range(30):
        resp = client.post(
            "/translate", json={"text": "hi", "target_language": "Telugu"}
        )
        assert resp.status_code == 200

    resp = client.post("/translate", json={"text": "hi", "target_language": "Telugu"})
    assert resp.status_code == 429


def test_app_key_required_when_configured(client, monkeypatch):
    _mock_translate_ok(monkeypatch)
    monkeypatch.setattr("app.security.settings.app_key", "secret-key")

    resp = client.post("/translate", json={"text": "hi", "target_language": "Telugu"})
    assert resp.status_code == 403

    resp = client.post(
        "/translate",
        json={"text": "hi", "target_language": "Telugu"},
        headers={"X-App-Key": "secret-key"},
    )
    assert resp.status_code == 200


def test_report_endpoint_logs_and_returns_received(client):
    resp = client.post(
        "/report",
        json={
            "original_text": "hola",
            "target_language": "English",
            "translation": "hello",
            "reason": "wrong tone",
        },
    )
    assert resp.status_code == 200
    assert resp.json() == {"status": "received"}


def test_report_rejects_missing_fields(client):
    resp = client.post("/report", json={"target_language": "English"})
    assert resp.status_code == 422
