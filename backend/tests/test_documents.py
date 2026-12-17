"""Document extraction, chunk translation and .docx building."""

from io import BytesIO

from tests.fakes import fake_json_response, make_docx, make_pdf

PATCH = "app.translator._client.models.generate_content"


def _upload(client, name, data, mime="application/octet-stream"):
    return client.post("/extract-document", files={"file": (name, data, mime)})


def test_extract_txt(client):
    text = "First paragraph line one.\nline two.\n\n\nSecond paragraph.\n"
    resp = _upload(client, "notes.txt", text.encode("utf-8"), "text/plain")
    assert resp.status_code == 200
    assert resp.json() == {
        "paragraphs": ["First paragraph line one.\nline two.", "Second paragraph."],
        "truncated": False,
        "pages": 1,
        "ocr_used": False,
    }


def test_extract_txt_latin1_fallback(client):
    resp = _upload(client, "old.txt", "Café olé".encode("latin-1"))
    assert resp.status_code == 200
    assert resp.json()["paragraphs"] == ["Café olé"]


def test_extract_docx(client):
    data = make_docx(["Hola mundo.", "", "విజయం"])
    resp = _upload(client, "doc.docx", data)
    assert resp.status_code == 200
    assert resp.json()["paragraphs"] == ["Hola mundo.", "విజయం"]


def test_extract_pdf_text_layer(client):
    data = make_pdf([["This line wraps", "onto the next line."], ["Page two text here."]])
    resp = _upload(client, "a.pdf", data, "application/pdf")
    assert resp.status_code == 200
    body = resp.json()
    assert body["pages"] == 2
    assert body["truncated"] is False
    assert body["ocr_used"] is False
    assert body["paragraphs"] == ["This line wraps onto the next line.", "Page two text here."]


def test_extract_pdf_more_than_10_pages_is_truncated(client):
    data = make_pdf([[f"Page number {i} has text."] for i in range(12)])
    body = _upload(client, "long.pdf", data).json()
    assert body["truncated"] is True
    assert body["pages"] == 12
    assert len(body["paragraphs"]) == 10


def test_extract_caps_at_20000_characters(client):
    text = "\n\n".join("x" * 900 + f" {i}." for i in range(30))
    body = _upload(client, "big.txt", text.encode()).json()
    assert body["truncated"] is True
    assert sum(len(p) for p in body["paragraphs"]) <= 20000


def test_extract_pdf_with_no_text_is_422(client, monkeypatch):
    monkeypatch.setattr("app.media.ocr.tesseract_available", lambda: False)
    resp = _upload(client, "scan.pdf", make_pdf([[]]))
    assert resp.status_code == 422
    assert resp.json()["detail"] == "We couldn't find any text in this document."


def test_extract_rejects_unknown_binary(client):
    resp = _upload(client, "x.bin", b"\x00\x01\x02\x03" * 100)
    assert resp.status_code == 415


def test_extract_rejects_over_10_mb(client):
    resp = _upload(client, "big.txt", b"a" * (10 * 1024 * 1024 + 1))
    assert resp.status_code == 413


def test_translate_paragraphs_keeps_count_and_order(client, monkeypatch):
    seen = {}

    def fake_generate(**kwargs):
        seen["contents"] = kwargs["contents"]
        return fake_json_response({"translations": ["One", "Two"]})

    monkeypatch.setattr(PATCH, fake_generate)
    resp = client.post(
        "/translate-paragraphs",
        json={"paragraphs": ["Uno", "  ", "Dos"], "target_language": "English"},
    )
    assert resp.status_code == 200
    assert resp.json() == {"translations": ["One", "", "Two"]}
    assert "Number of paragraphs: 2" in seen["contents"]


def test_translate_paragraphs_wrong_count_retries_once(client, monkeypatch):
    replies = [
        fake_json_response({"translations": ["merged"]}),
        fake_json_response({"translations": ["One", "Two"]}),
    ]
    monkeypatch.setattr(PATCH, lambda **kwargs: replies.pop(0))
    resp = client.post(
        "/translate-paragraphs", json={"paragraphs": ["Uno", "Dos"], "target_language": "English"}
    )
    assert resp.status_code == 200
    assert resp.json()["translations"] == ["One", "Two"]


def test_translate_paragraphs_limits(client):
    too_many = client.post(
        "/translate-paragraphs", json={"paragraphs": ["a"] * 41, "target_language": "English"}
    )
    assert too_many.status_code == 422
    too_long = client.post(
        "/translate-paragraphs", json={"paragraphs": ["a" * 5001], "target_language": "English"}
    )
    assert too_long.status_code == 422


def test_document_docx(client):
    import docx

    resp = client.post(
        "/document-docx",
        json={
            "title": "notice.pdf (Telugu)",
            "paragraphs": [{"original": "Hola", "translation": "హలో"}],
        },
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    assert "notice (Telugu).docx" in resp.headers["content-disposition"]
    document = docx.Document(BytesIO(resp.content))
    texts = [p.text for p in document.paragraphs]
    assert texts == ["notice.pdf (Telugu)", "Hola", "హలో"]
    grey = document.paragraphs[1].runs[0].font.color.rgb
    assert str(grey) == "808080"
