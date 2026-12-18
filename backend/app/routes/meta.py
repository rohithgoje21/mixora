"""GET endpoints: health, languages, capabilities."""

from fastapi import APIRouter

from app.engines import get_engine
from app.languages import SUPPORTED_LANGUAGES
from app.media import transcribe
from app.media.ocr import tesseract_available
from app.models import MAX_TARGETS, Capabilities, HealthResponse, Language

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get("/languages", response_model=list[Language])
def languages() -> list[Language]:
    return SUPPORTED_LANGUAGES


@router.get("/capabilities", response_model=Capabilities)
def capabilities() -> Capabilities:
    engine = get_engine()
    return Capabilities(
        engine=engine.name,
        tone=engine.capabilities["tone"],
        alternatives=engine.capabilities["alternatives"],
        alternative_notes=engine.capabilities["alternative_notes"],
        word_details=engine.capabilities["word_details"],
        romanize=engine.capabilities.get("romanize", True),
        explain=engine.capabilities.get("explain", False),
        ocr=tesseract_available(),
        transcribe=transcribe.is_available(),
        documents=True,
        max_targets=MAX_TARGETS,
    )
