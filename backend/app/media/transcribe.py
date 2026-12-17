"""Speech to text with faster-whisper (MIT), CPU int8.

The model is loaded once at startup, and only when WHISPER_ENABLED=true:
even "small" needs ~500 MB RAM, more than Render's free plan has. The
audio is written to a temp file that is always deleted in `finally`."""

import concurrent.futures
import logging
import os
import tempfile

from app.config import settings
from app.errors import FeatureUnavailable, UserFacingError
from app.languages import NAME_BY_CODE
from app.media.whisper_languages import WHISPER_LANGUAGE_NAMES

logger = logging.getLogger("transcribe")

MAX_SECONDS = 60
TIMEOUT_SECONDS = 30
_SAMPLE_RATE = 16000

_model = None
# One transcription at a time: a second one would double the RAM use.
_executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)


def load_whisper() -> None:
    global _model
    if not settings.whisper_enabled:
        return
    try:
        from faster_whisper import WhisperModel

        _model = WhisperModel(settings.whisper_model, device="cpu", compute_type="int8")
        logger.info("whisper model '%s' loaded", settings.whisper_model)
    except Exception:
        logger.exception("could not load the whisper model; /transcribe stays off")
        _model = None


def is_available() -> bool:
    return _model is not None


def _decode(path: str):
    from faster_whisper.audio import decode_audio

    return decode_audio(path, sampling_rate=_SAMPLE_RATE)


def _run(audio) -> tuple[str, str]:
    segments, info = _model.transcribe(audio, vad_filter=True, beam_size=1)
    text = " ".join(segment.text.strip() for segment in segments).strip()
    return text, info.language


def language_name(code: str) -> str:
    return NAME_BY_CODE.get(code) or WHISPER_LANGUAGE_NAMES.get(code, code)


def transcribe(data: bytes, suffix: str) -> tuple[str, str]:
    """Returns (transcript, language name)."""

    if _model is None:
        raise FeatureUnavailable("Voice transcription is not available on this server.")

    handle = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    try:
        handle.write(data)
        handle.close()
        try:
            audio = _decode(handle.name)
        except Exception:
            raise UserFacingError(415, "We couldn't read that audio file.")
        if len(audio) / _SAMPLE_RATE > MAX_SECONDS:
            raise UserFacingError(413, "Recordings can be 60 seconds long at most.")

        future = _executor.submit(_run, audio)
        try:
            text, code = future.result(timeout=TIMEOUT_SECONDS)
        except concurrent.futures.TimeoutError:
            raise UserFacingError(504, "Transcribing took too long. Please try a shorter recording.")
    finally:
        handle.close()
        os.unlink(handle.name)

    if not text:
        raise UserFacingError(422, "We couldn't hear any speech. Please try again.")
    return text, language_name(code)
