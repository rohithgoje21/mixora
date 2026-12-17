"""Upload endpoints for photos and voice. Nothing is ever stored."""

import logging
from typing import get_args

from fastapi import APIRouter, Depends, File, Form, UploadFile
from starlette.concurrency import run_in_threadpool

from app import translator
from app.errors import FeatureUnavailable, UserFacingError
from app.languages import SUPPORTED_LANGUAGE_NAMES
from app.media import transcribe as whisper
from app.media.image_prep import load_image, prepare_for_ocr
from app.media.ocr import ocr_image, tesseract_available
from app.media.uploads import MB, read_limited, sniff_audio, sniff_image
from app.models import ImageTextResponse, Tone, TranscribeResponse
from app.security import rate_limit, require_app_key

logger = logging.getLogger("mixed-translator")
guards = [Depends(require_app_key), Depends(rate_limit)]
router = APIRouter()

MAX_TEXT_CHARS = 5000


def _flag(value: str, name: str) -> bool:
    lowered = value.strip().lower()
    if lowered in ("true", "1", "yes"):
        return True
    if lowered in ("false", "0", "no", ""):
        return False
    raise UserFacingError(422, f"'{name}' must be true or false.")


def _read_photo(data: bytes) -> str:
    image = prepare_for_ocr(load_image(data))
    return ocr_image(image).strip()


@router.post("/translate-image", response_model=ImageTextResponse, dependencies=guards)
async def translate_image(
    file: UploadFile = File(...),
    target_language: str | None = Form(None),
    translate: str = Form("true"),
    romanize: str = Form("false"),
    tone: str = Form("natural"),
) -> ImageTextResponse:
    if not tesseract_available():
        raise FeatureUnavailable("Photo translation is not available on this server.")
    do_translate = _flag(translate, "translate")
    do_romanize = _flag(romanize, "romanize")
    if tone not in get_args(Tone):
        raise UserFacingError(422, "Tone must be natural, formal, casual or simple.")
    if do_translate and target_language not in SUPPORTED_LANGUAGE_NAMES:
        raise UserFacingError(422, "Please pick a supported target language.")

    data = await read_limited(file, 5 * MB, "That photo is too large (5 MB at most).")
    if sniff_image(data) is None:
        raise UserFacingError(415, "Please use a JPEG or PNG photo.")

    text = await run_in_threadpool(_read_photo, data)
    logger.info("image read: chars=%d translate=%s", len(text), do_translate)
    if not text:
        return ImageTextResponse(extracted_text="", result=None)
    text = text[:MAX_TEXT_CHARS]
    if not do_translate:
        return ImageTextResponse(extracted_text=text, result=None)

    result = await run_in_threadpool(translator.translate, text, target_language, tone, do_romanize)
    return ImageTextResponse(extracted_text=text, result=result)


@router.post("/transcribe", response_model=TranscribeResponse, dependencies=guards)
async def transcribe_audio(file: UploadFile = File(...)) -> TranscribeResponse:
    if not whisper.is_available():
        raise FeatureUnavailable("Voice transcription is not available on this server.")
    data = await read_limited(file, 5 * MB, "That recording is too large (5 MB at most).")
    suffix = sniff_audio(data)
    if suffix is None:
        raise UserFacingError(415, "Please send audio as m4a, aac, mp4, wav, webm or ogg.")

    transcript, language = await run_in_threadpool(whisper.transcribe, data, suffix)
    logger.info("transcribed: chars=%d language=%s", len(transcript), language)
    return TranscribeResponse(transcript=transcript, detected_language=language)
