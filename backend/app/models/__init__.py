"""Pydantic v2 request/response models, re-exported so callers can write
`from app.models import TranslateRequest`."""

from app.models.common import Capabilities, HealthResponse, Language, Tone
from app.models.extras import (
    Alternative,
    AlternativesRequest,
    AlternativesResponse,
    WordInfo,
    WordsRequest,
    WordsResponse,
)
from app.models.files import (
    DocxParagraph,
    DocxRequest,
    ExtractedDocument,
    ImageTextResponse,
    TranscribeResponse,
    TranslateParagraphsRequest,
    TranslateParagraphsResponse,
)
from app.models.translate import (
    MAX_TARGETS,
    MultiTranslateResponse,
    ReportRequest,
    RomanizeRequest,
    RomanizeResponse,
    SentenceResult,
    TranslateRequest,
    TranslateResponse,
)

__all__ = [
    "MAX_TARGETS",
    "Alternative",
    "AlternativesRequest",
    "AlternativesResponse",
    "Capabilities",
    "DocxParagraph",
    "DocxRequest",
    "ExtractedDocument",
    "HealthResponse",
    "ImageTextResponse",
    "Language",
    "MultiTranslateResponse",
    "ReportRequest",
    "RomanizeRequest",
    "RomanizeResponse",
    "SentenceResult",
    "Tone",
    "TranscribeResponse",
    "TranslateParagraphsRequest",
    "TranslateParagraphsResponse",
    "TranslateRequest",
    "TranslateResponse",
    "WordInfo",
    "WordsRequest",
    "WordsResponse",
]
