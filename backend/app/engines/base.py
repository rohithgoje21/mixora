"""The interface every translation engine implements, so TRANSLATION_ENGINE
can switch between the free AI provider and a self-hosted engine."""

import concurrent.futures
from abc import ABC, abstractmethod

from pydantic import BaseModel

from app.errors import FeatureUnavailable


class EngineSentence(BaseModel):
    original: str
    detected_language: str
    translation: str


class EngineTranslation(BaseModel):
    sentences: list[EngineSentence]
    translation: str


class EngineAlternative(BaseModel):
    translation: str
    note: str | None = None


class EngineWord(BaseModel):
    text: str
    meaning: str
    part_of_speech: str | None = None
    note: str | None = None


class EngineExplanation(BaseModel):
    meaning: str
    notes: list[tuple[str, str]]  # (phrase, explanation)


# Separate from any engine's own call pool, so a target waiting on its call
# never blocks the call it is waiting for.
_fanout = concurrent.futures.ThreadPoolExecutor(max_workers=6)


class Engine(ABC):
    name: str
    # Keys: tone, alternatives, alternative_notes, word_details, romanize.
    capabilities: dict[str, bool]

    @abstractmethod
    def translate(self, text: str, target: str, tone: str) -> EngineTranslation:
        """Split `text` into sentences, detect each one's language, translate."""

    @abstractmethod
    def translate_split(
        self, text: str, sentences: list[EngineSentence], target: str, tone: str
    ) -> EngineTranslation:
        """Translate an already split and detected text into another target."""

    @abstractmethod
    def alternatives(
        self, sentence: str, target: str, current_translation: str, tone: str
    ) -> list[EngineAlternative]: ...

    @abstractmethod
    def words(
        self,
        sentence: str,
        language: str,
        explanation_language: str,
        tokens: list[str] | None,
    ) -> list[EngineWord]: ...

    @abstractmethod
    def translate_paragraphs(
        self, paragraphs: list[str], target: str, tone: str
    ) -> list[str]: ...

    def explain(
        self, sentence: str, language: str, explanation_language: str
    ) -> EngineExplanation:
        """Meaning, idioms and cultural notes. Only AI engines can do this."""
        raise FeatureUnavailable("Explanations aren't available on this server.")

    def translate_multi(self, text: str, targets: list[str], tone: str) -> list[EngineTranslation]:
        """Split and detect once (with the first target), then translate the
        other targets in parallel, reusing that split."""

        first = self.translate(text, targets[0], tone)
        futures = [
            _fanout.submit(self.translate_split, text, first.sentences, target, tone)
            for target in targets[1:]
        ]
        return [first] + [future.result() for future in futures]
