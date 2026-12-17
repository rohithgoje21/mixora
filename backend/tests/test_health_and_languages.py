def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_languages_returns_all_17(client):
    resp = client.get("/languages")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body) == 17
    for lang in body:
        assert set(lang.keys()) == {"name", "native_name", "bcp47"}
    names = {lang["name"] for lang in body}
    assert "Telugu" in names
    assert "English" in names
