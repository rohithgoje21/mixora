"""Text endpoints: translate, romanize, alternatives, words, explain, report."""

import logging

from fastapi import APIRouter, Depends

from app import translator
from app.models import (
    AlternativesRequest,
    AlternativesResponse,
    ExplainRequest,
    ExplainResponse,
    MultiTranslateResponse,
    ReportRequest,
    RomanizeRequest,
    RomanizeResponse,
    TranslateRequest,
    TranslateResponse,
    WordsRequest,
    WordsResponse,
)
from app.romanize import romanize_many
from app.security import rate_limit, require_app_key
from app.services.alternatives import get_alternatives
from app.services.explain import get_explanation
from app.services.words import get_words

logger = logging.getLogger("mixed-translator")
guards = [Depends(require_app_key), Depends(rate_limit)]
router = APIRouter()


@router.post(
    "/translate",
    response_model=TranslateResponse | MultiTranslateResponse,
    dependencies=guards,
)
def translate_text(body: TranslateRequest) -> TranslateResponse | MultiTranslateResponse:
    # Lengths and language names only -- never the user's text.
    if body.target_languages is not None:
        logger.info(
            "translate request: targets=%s length=%d tone=%s",
            ",".join(body.target_languages), len(body.text), body.tone,
        )
        return translator.translate_multi(
            body.text, body.target_languages, body.tone, body.romanize
        )

    logger.info(
        "translate request: target=%s length=%d tone=%s",
        body.target_language, len(body.text), body.tone,
    )
    return translator.translate(body.text, body.target_language, body.tone, body.romanize)


@router.post("/romanize", response_model=RomanizeResponse, dependencies=guards)
def romanize_texts(body: RomanizeRequest) -> RomanizeResponse:
    return RomanizeResponse(romanized=romanize_many(body.texts, body.language))


@router.post("/alternatives", response_model=AlternativesResponse, dependencies=guards)
def alternatives(body: AlternativesRequest) -> AlternativesResponse:
    logger.info("alternatives request: target=%s tone=%s", body.target_language, body.tone)
    return AlternativesResponse(alternatives=get_alternatives(body))


@router.post("/words", response_model=WordsResponse, dependencies=guards)
def words(body: WordsRequest) -> WordsResponse:
    logger.info("words request: language=%s", body.language)
    return WordsResponse(words=get_words(body))


@router.post("/explain", response_model=ExplainResponse, dependencies=guards)
def explain(body: ExplainRequest) -> ExplainResponse:
    logger.info("explain request: language=%s", body.language)
    return get_explanation(body)


@router.post("/report", dependencies=guards)
def report_translation(body: ReportRequest) -> dict[str, str]:
    # Logged only -- users need a way to flag a wrong or offensive
    # translation. Never log the reporter's identity; we don't collect one.
    logger.warning(
        "translation reported: target=%s reason=%s",
        body.target_language,
        body.reason or "(no reason given)",
    )
    return {"status": "received"}
