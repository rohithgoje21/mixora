from tests.fakes import fake_text_only_message, fake_tool_use_message


def test_valid_mocked_reply_returns_right_shape(client, monkeypatch):
    message = fake_tool_use_message(
        sentences=[
            {
                "original": "Nunca dejes de perseguir tus sueños.",
                "detected_language": "Spanish",
                "translation": "కలలను వెంబడించడం ఎప్పుడూ ఆపకు.",
            },
            {
                "original": "Every day is a new opportunity.",
                "detected_language": "English",
                "translation": "ప్రతి రోజు ఒక కొత్త అవకాశం.",
            },
        ],
        translation="కలలను వెంబడించడం ఎప్పుడూ ఆపకు. ప్రతి రోజు ఒక కొత్త అవకాశం.",
    )
    monkeypatch.setattr(
        "app.translator._client.messages.create", lambda **kwargs: message
    )

    resp = client.post(
        "/translate",
        json={
            "text": "Nunca dejes de perseguir tus sueños. Every day is a new opportunity.",
            "target_language": "Telugu",
        },
    )

    assert resp.status_code == 200
    body = resp.json()
    assert body["target_language"] == "Telugu"
    assert len(body["sentences"]) == 2
    assert body["detected_languages"] == ["Spanish", "English"]
    assert body["translation"]


def test_invalid_reply_retries_once_then_502(client, monkeypatch):
    calls = {"count": 0}

    def fake_create(**kwargs):
        calls["count"] += 1
        return fake_text_only_message()

    monkeypatch.setattr("app.translator._client.messages.create", fake_create)

    resp = client.post(
        "/translate", json={"text": "hello world", "target_language": "Telugu"}
    )

    assert resp.status_code == 502
    assert calls["count"] == 2  # one retry after the first bad reply


def test_second_attempt_succeeds_after_one_bad_reply(client, monkeypatch):
    good_message = fake_tool_use_message(
        sentences=[
            {"original": "hello", "detected_language": "English", "translation": "నమస్తే"}
        ],
        translation="నమస్తే",
    )
    replies = [fake_text_only_message(), good_message]

    def fake_create(**kwargs):
        return replies.pop(0)

    monkeypatch.setattr("app.translator._client.messages.create", fake_create)

    resp = client.post(
        "/translate", json={"text": "hello", "target_language": "Telugu"}
    )

    assert resp.status_code == 200
    assert resp.json()["detected_languages"] == ["English"]
