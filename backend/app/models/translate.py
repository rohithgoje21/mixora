"""Models for /translate, /romanize and /report."""

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.common import Tone, check_supported_language

MAX_TARGETS = 3


class TranslateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    target_language: str | None = None
    target_languages: list[str] | None = None
    tone: Tone = "natural"
    romanize: bool = False

    @model_validator(mode="after")
    def _one_target_field(self) -> "TranslateRequest":
        if (self.target_language is None) == (self.target_languages is None):
            raise ValueError("Send either target_language or target_languages, not both")
        if self.target_language is not None:
            check_supported_language(self.target_language)
            return self
        targets = self.target_languages or []
        if not 1 <= len(targets) <= MAX_TARGETS:
            raise ValueError(f"Pick between 1 and {MAX_TARGETS} target languages")
        if len(set(targets)) != len(targets):
            raise ValueError("Each target language can only be picked once")
        for name in targets:
            check_supported_language(name)
        return self


class SentenceResult(BaseModel):
    original: str
    detected_language: str
    translation: str
    romanized: str | None = None
    # The original was typed in English letters (Hinglish, Tenglish...).
    english_letters: bool = False


class TranslateResponse(BaseModel):
    target_language: str
    sentences: list[SentenceResult]
    translation: str
    romanized: str | None = None
    detected_languages: list[str]


class MultiTranslateResponse(BaseModel):
    results: list[TranslateResponse]


class RomanizeRequest(BaseModel):
    texts: list[str] = Field(max_length=50)
    language: str

    @field_validator("language")
    @classmethod
    def _known_language(cls, value: str) -> str:
        return check_supported_language(value)

    @field_validator("texts")
    @classmethod
    def _total_size(cls, value: list[str]) -> list[str]:
        if sum(len(text) for text in value) > 20000:
            raise ValueError("Too much text at once (20,000 characters at most)")
        return value


class RomanizeResponse(BaseModel):
    romanized: list[str]


class ReportRequest(BaseModel):
    original_text: str = Field(min_length=1, max_length=5000)
    target_language: str
    translation: str = Field(min_length=1, max_length=5000)
    reason: str = Field(default="", max_length=500)


class CompareRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    target_language: str
    tone: Tone = "natural"
    romanize: bool = False

    @field_validator("target_language")
    @classmethod
    def _known_language(cls, value: str) -> str:
        return check_supported_language(value)


class EngineResult(BaseModel):
    engine: str
    result: TranslateResponse | None  # null when this engine failed
    error: str | None
    seconds: float


class CompareResponse(BaseModel):
    target_language: str
    results: list[EngineResult]
