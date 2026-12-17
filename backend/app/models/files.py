"""Models for image, audio and document endpoints."""

from pydantic import BaseModel, Field, field_validator

from app.models.common import Tone, check_supported_language
from app.models.translate import TranslateResponse


class ImageTextResponse(BaseModel):
    extracted_text: str
    result: TranslateResponse | None


class TranscribeResponse(BaseModel):
    transcript: str
    detected_language: str


class ExtractedDocument(BaseModel):
    paragraphs: list[str]
    truncated: bool
    pages: int
    ocr_used: bool


class TranslateParagraphsRequest(BaseModel):
    paragraphs: list[str] = Field(min_length=1, max_length=40)
    target_language: str
    tone: Tone = "natural"

    @field_validator("target_language")
    @classmethod
    def _known_language(cls, value: str) -> str:
        return check_supported_language(value)

    @field_validator("paragraphs")
    @classmethod
    def _total_size(cls, value: list[str]) -> list[str]:
        if sum(len(p) for p in value) > 5000:
            raise ValueError("Too much text in one part (5,000 characters at most)")
        return value


class TranslateParagraphsResponse(BaseModel):
    translations: list[str]


class DocxParagraph(BaseModel):
    original: str = Field(max_length=20000)
    translation: str = Field(max_length=20000)


class DocxRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    paragraphs: list[DocxParagraph] = Field(min_length=1, max_length=2000)
