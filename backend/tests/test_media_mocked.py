"""/translate-image and /transcribe with OCR, Whisper and Gemini mocked."""

import os
import time
from types import SimpleNamespace

import numpy as np
import pytest

from tests.fakes import fake_translation_response, make_png

PATCH = "app.translator._client.models.generate_content"


@pytest.fixture
def ocr_on(monkeypatch):
    monkeypatch.setattr("app.routes.media.tesseract_available", lambda: True)
    monkeypatch.setattr("app.routes.media._read_photo", lambda data: "Hola amigo")


def _image(client, data, **form):
    return client.post(
        "/translate-image", files={"file": ("photo.png", data, "image/png")}, data=form
    )


def test_image_extract_only(client, ocr_on):
    resp = _image(client, make_png(), target_language="Telugu", translate="false")
    assert resp.status_code == 200
    assert resp.json() == {"extracted_text": "Hola amigo", "result": None}


def test_image_translate(client, ocr_on, monkeypatch):
    reply = fake_translation_response(
        sentences=[{"original": "Hola amigo", "detected_language": "Spanish",
                    "translation": "హలో మిత్రమా"}],
        translation="హలో మిత్రమా",
    )
    monkeypatch.setattr(PATCH, lambda **kwargs: reply)
    resp = _image(client, make_png(), target_language="Telugu", romanize="true")
    assert resp.status_code == 200
    body = resp.json()
    assert body["extracted_text"] == "Hola amigo"
    assert body["result"]["translation"] == "హలో మిత్రమా"
    assert body["result"]["romanized"]


def test_image_with_no_text(client, monkeypatch):
    monkeypatch.setattr("app.routes.media.tesseract_available", lambda: True)
    monkeypatch.setattr("app.routes.media._read_photo", lambda data: "")
    resp = _image(client, make_png(), target_language="Telugu")
    assert resp.json() == {"extracted_text": "", "result": None}


def test_image_rejects_non_image_by_magic_bytes(client, ocr_on):
    resp = _image(client, b"GIF89a not really a png", target_language="Telugu")
    assert resp.status_code == 415


def test_image_rejects_over_5_mb(client, ocr_on):
    data = b"\x89PNG\r\n\x1a\n" + b"0" * (5 * 1024 * 1024)
    assert _image(client, data, target_language="Telugu").status_code == 413


def test_image_needs_target_when_translating(client, ocr_on):
    assert _image(client, make_png()).status_code == 422


def test_image_503_without_tesseract(client, monkeypatch):
    monkeypatch.setattr("app.routes.media.tesseract_available", lambda: False)
    resp = _image(client, make_png(), target_language="Telugu")
    assert resp.status_code == 503


def test_image_preprocessing_runs_in_memory():
    from app.media.image_prep import load_image, prepare_for_ocr

    prepared = prepare_for_ocr(load_image(make_png(size=(300, 100))))
    assert prepared.mode == "L"
    assert prepared.size == (900, 300)  # small images are upscaled (3x at most)


# --- /transcribe ---------------------------------------------------------

WAV_HEADER = b"RIFF\x00\x00\x00\x00WAVEfmt " + b"\x00" * 64


class FakeWhisper:
    def __init__(self, text="నమస్తే", language="te", delay=0.0):
        self.text, self.language, self.delay = text, language, delay

    def transcribe(self, audio, **kwargs):
        time.sleep(self.delay)
        segments = iter([SimpleNamespace(text=f" {self.text} ")] if self.text else [])
        return segments, SimpleNamespace(language=self.language)


@pytest.fixture
def whisper(monkeypatch):
    paths = []

    def fake_decode(path):
        paths.append(path)
        assert os.path.exists(path)
        return np.zeros(16000 * 5, dtype=np.float32)  # 5 seconds

    monkeypatch.setattr("app.media.transcribe._decode", fake_decode)
    monkeypatch.setattr("app.media.transcribe._model", FakeWhisper())
    return paths


def _audio(client, data=WAV_HEADER):
    return client.post("/transcribe", files={"file": ("voice.wav", data, "audio/wav")})


def test_transcribe_503_when_disabled(client):
    assert _audio(client).status_code == 503


def test_transcribe_returns_our_language_name(client, whisper):
    resp = _audio(client)
    assert resp.status_code == 200
    assert resp.json() == {"transcript": "నమస్తే", "detected_language": "Telugu"}
    assert whisper and not os.path.exists(whisper[0])  # temp file deleted


def test_transcribe_unknown_language_uses_whisper_name(client, whisper, monkeypatch):
    monkeypatch.setattr("app.media.transcribe._model", FakeWhisper("Привет", "ru"))
    assert _audio(client).json()["detected_language"] == "Russian"


def test_transcribe_rejects_over_60_seconds(client, whisper, monkeypatch):
    monkeypatch.setattr(
        "app.media.transcribe._decode", lambda path: np.zeros(16000 * 61, dtype=np.float32)
    )
    assert _audio(client).status_code == 413


def test_transcribe_no_speech_is_422(client, whisper, monkeypatch):
    monkeypatch.setattr("app.media.transcribe._model", FakeWhisper(text=""))
    assert _audio(client).status_code == 422


def test_transcribe_timeout_is_504_and_deletes_temp_file(client, whisper, monkeypatch):
    monkeypatch.setattr("app.media.transcribe._model", FakeWhisper(delay=0.5))
    monkeypatch.setattr("app.media.transcribe.TIMEOUT_SECONDS", 0.05)
    resp = _audio(client)
    assert resp.status_code == 504
    assert not os.path.exists(whisper[-1])


def test_transcribe_rejects_unknown_audio_type(client, whisper):
    assert _audio(client, b"not audio at all").status_code == 415


# --- helpers -------------------------------------------------------------


def test_file_types_are_decided_by_magic_bytes():
    from app.media.uploads import sniff_audio, sniff_document, sniff_image

    assert sniff_image(b"\xff\xd8\xff\xe0rest") == "jpeg"
    assert sniff_image(b"<svg>") is None
    assert sniff_audio(b"\x00\x00\x00\x20ftypM4A ") == ".m4a"
    assert sniff_audio(b"OggS....") == ".ogg"
    assert sniff_audio(b"\x1a\x45\xdf\xa3webm") == ".webm"
    assert sniff_audio(b"MZ\x90\x00") is None
    assert sniff_document(b"%PDF-1.7 ...") == "pdf"
    assert sniff_document("plain text ✓".encode()) == "txt"
    assert sniff_document(b"MZ\x00\x00\x00binary") is None


def test_ocr_strips_trailing_zero_width_non_joiner():
    from app.media.ocr import _TRAILING_ZWNJ

    assert _TRAILING_ZWNJ.sub("", "హైదరాబాద్‌ స్టేషన్‌") == "హైదరాబాద్ స్టేషన్"
