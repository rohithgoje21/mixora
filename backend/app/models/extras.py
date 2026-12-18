"""Models for /alternatives and /words."""

from pydantic import BaseModel, Field, field_validator

from app.models.common import Tone, check_supported_language


class AlternativesRequest(BaseModel):
    sentence: str = Field(min_length=1, max_length=2000)
    target_language: str
    current_translation: str = Field(default="", max_length=5000)
    tone: Tone = "natural"

    @field_validator("target_language")
    @classmethod
    def _known_language(cls, value: str) -> str:
        return check_supported_language(value)


class Alternative(BaseModel):
    translation: str
    note: str | None
    romanized: str | None


class AlternativesResponse(BaseModel):
    alternatives: list[Alternative]


class ExplainRequest(BaseModel):
    sentence: str = Field(min_length=1, max_length=2000)
    language: str = Field(min_length=1, max_length=60)  # as detected; may be unsupported
    explanation_language: str = "English"

    @field_validator("explanation_language")
    @classmethod
    def _known_language(cls, value: str) -> str:
        return check_supported_language(value)


class ExplainNote(BaseModel):
    phrase: str
    explanation: str


class ExplainResponse(BaseModel):
    meaning: str
    notes: list[ExplainNote]


class WordsRequest(BaseModel):
    sentence: str = Field(min_length=1, max_length=1000)
    language: str
    explanation_language: str = "English"

    @field_validator("language", "explanation_language")
    @classmethod
    def _known_language(cls, value: str) -> str:
        return check_supported_language(value)


class WordInfo(BaseModel):
    text: str
    romanized: str | None
    meaning: str
    part_of_speech: str | None
    note: str | None


class WordsResponse(BaseModel):
    words: list[WordInfo]
