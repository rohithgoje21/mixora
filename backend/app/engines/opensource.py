"""Placeholder for the self-hosted open-source engine (IndicTrans2 +
Opus-MT, a later step). Until then every call answers 503."""

from app.engines.base import (
    Engine,
    EngineAlternative,
    EngineSentence,
    EngineTranslation,
    EngineWord,
)
from app.errors import FeatureUnavailable

_NOT_INSTALLED = "The open-source translation engine is not installed on this server yet."


class OpenSourceEngine(Engine):
    name = "opensource"
    capabilities = {
        "tone": False,
        "alternatives": True,
        "alternative_notes": False,
        "word_details": False,
    }

    def translate(self, text: str, target: str, tone: str) -> EngineTranslation:
        raise FeatureUnavailable(_NOT_INSTALLED)

    def translate_split(
        self, text: str, sentences: list[EngineSentence], target: str, tone: str
    ) -> EngineTranslation:
        raise FeatureUnavailable(_NOT_INSTALLED)

    def alternatives(
        self, sentence: str, target: str, current_translation: str, tone: str
    ) -> list[EngineAlternative]:
        raise FeatureUnavailable(_NOT_INSTALLED)

    def words(
        self,
        sentence: str,
        language: str,
        explanation_language: str,
        tokens: list[str] | None,
    ) -> list[EngineWord]:
        raise FeatureUnavailable(_NOT_INSTALLED)

    def translate_paragraphs(self, paragraphs: list[str], target: str, tone: str) -> list[str]:
        raise FeatureUnavailable(_NOT_INSTALLED)
