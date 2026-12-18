"""Shared models: languages, capabilities, health, and input validators."""

from typing import Literal

from pydantic import BaseModel

Tone = Literal["natural", "formal", "casual", "simple"]
LanguageGroup = Literal["indian", "other"]


class Language(BaseModel):
    name: str
    native_name: str
    bcp47: str
    script: str
    group: LanguageGroup
    beta: bool


class Capabilities(BaseModel):
    engine: str
    tone: bool
    alternatives: bool
    alternative_notes: bool
    word_details: bool
    romanize: bool
    explain: bool
    ocr: bool
    transcribe: bool
    documents: bool
    max_targets: int


class HealthResponse(BaseModel):
    status: str


def check_supported_language(name: str) -> str:
    """Raises a friendly ValueError (-> 422) for an unknown language name."""

    # Imported here: app.languages imports this package, so a top-level
    # import would be circular.
    from app.languages import SUPPORTED_LANGUAGE_NAMES

    if name not in SUPPORTED_LANGUAGE_NAMES:
        raise ValueError(f"'{name}' is not a supported language")
    return name
