"""Pydantic v2 models for requests, responses and the model's structured reply."""

from pydantic import BaseModel, Field


class Language(BaseModel):
    name: str
    native_name: str
    bcp47: str


class TranslateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    target_language: str


class SentenceResult(BaseModel):
    original: str
    detected_language: str
    translation: str


class TranslateResponse(BaseModel):
    target_language: str
    sentences: list[SentenceResult]
    translation: str
    detected_languages: list[str]


class TranslationSchema(BaseModel):
    """The shape we force the model's structured output into, before we add
    target_language and detected_languages ourselves."""

    sentences: list[SentenceResult]
    translation: str


class HealthResponse(BaseModel):
    status: str


class ReportRequest(BaseModel):
    original_text: str = Field(min_length=1, max_length=5000)
    target_language: str
    translation: str = Field(min_length=1, max_length=5000)
    reason: str = Field(default="", max_length=500)
