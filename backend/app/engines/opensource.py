"""The self-hosted open-source engine: IndicTrans2 + Opus-MT running in the
engine service (engine/), reached over HTTP at ENGINE_URL.

It returns the same shapes as the Gemini engine. Differences (see
`capabilities`): no tone, alternatives are the model's other beam-search
results without notes, and word meanings have no part of speech or note."""

import unicodedata

from app.engines import engine_client
from app.engines.base import (
    Engine,
    EngineAlternative,
    EngineSentence,
    EngineTranslation,
    EngineWord,
    _fanout,
)

_NO_SPACE_LANGUAGES = {"Japanese", "Chinese (Simplified)"}
_MAX_SENTENCES_PER_CALL = 200  # the engine service's limit
_MAX_WORDS = 60


def _join(translations: list[str], separators: list[str], target: str) -> str:
    """The full translation: line breaks from the original are kept;
    sentences on one line get a space between them (none for Japanese and
    Chinese targets)."""

    parts: list[str] = []
    for index, text in enumerate(translations):
        parts.append(text)
        if index == len(translations) - 1:
            break
        separator = separators[index] if index < len(separators) else " "
        if "\n" in separator:
            parts.append(separator)
        elif target not in _NO_SPACE_LANGUAGES:
            parts.append(" ")
    return "".join(parts)


def _strip_punctuation(word: str) -> str:
    start, end = 0, len(word)
    while start < end and unicodedata.category(word[start])[0] in "PS":
        start += 1
    while end > start and unicodedata.category(word[end - 1])[0] in "PS":
        end -= 1
    return word[start:end]


def _word_items(sentence: str, tokens: list[str] | None) -> list[str]:
    """Unique words in order: the segmenter's tokens for Chinese/Japanese,
    otherwise the sentence split at spaces with punctuation removed."""

    raw = tokens if tokens else sentence.split()
    words: list[str] = []
    for item in raw:
        word = _strip_punctuation(item)
        if word and any(c.isalnum() for c in word) and word not in words:
            words.append(word)
    return words[:_MAX_WORDS]


class OpenSourceEngine(Engine):
    name = "opensource"
    capabilities = {
        "tone": False,
        "alternatives": True,
        "alternative_notes": False,
        "word_details": False,
        "romanize": True,
    }

    def _split(self, text: str) -> tuple[list[str], list[str]]:
        reply = engine_client.post("/split", {"text": text})
        return reply["sentences"], reply["separators"]

    def _translate_sentences(
        self,
        sentences: list[str],
        target: str,
        sources: list[str] | None = None,
        alternatives: int = 0,
    ) -> list[dict]:
        results: list[dict] = []
        for start in range(0, len(sentences), _MAX_SENTENCES_PER_CALL):
            end = start + _MAX_SENTENCES_PER_CALL
            reply = engine_client.post(
                "/translate-sentences",
                {
                    "sentences": sentences[start:end],
                    "source_languages": sources[start:end] if sources else None,
                    "target_language": target,
                    "num_alternatives": alternatives,
                },
            )
            results.extend(reply["results"])
        return results

    def _build(
        self, sentences: list[str], separators: list[str], results: list[dict], target: str
    ) -> EngineTranslation:
        translations = [r["translation"] for r in results]
        return EngineTranslation(
            sentences=[
                EngineSentence(
                    original=s, detected_language=r["source_language"], translation=r["translation"]
                )
                for s, r in zip(sentences, results)
            ],
            translation=_join(translations, separators, target),
        )

    def translate(self, text: str, target: str, tone: str) -> EngineTranslation:
        sentences, separators = self._split(text)
        if not sentences:
            return EngineTranslation(sentences=[], translation="")
        return self._build(sentences, separators, self._translate_sentences(sentences, target), target)

    def translate_split(
        self, text: str, sentences: list[EngineSentence], target: str, tone: str
    ) -> EngineTranslation:
        originals = [s.original for s in sentences]
        split, separators = self._split(text)
        if split != originals:
            separators = [" "] * len(originals)
        results = self._translate_sentences(
            originals, target, [s.detected_language for s in sentences]
        )
        return self._build(originals, separators, results, target)

    def translate_multi(self, text: str, targets: list[str], tone: str) -> list[EngineTranslation]:
        """Split and detect once, then every target in parallel."""

        sentences, separators = self._split(text)
        if not sentences:
            return [EngineTranslation(sentences=[], translation="") for _ in targets]
        sources = engine_client.post("/detect", {"sentences": sentences})["languages"]
        futures = [
            _fanout.submit(self._translate_sentences, sentences, target, sources)
            for target in targets
        ]
        return [
            self._build(sentences, separators, future.result(), target)
            for future, target in zip(futures, targets)
        ]

    def alternatives(
        self, sentence: str, target: str, current_translation: str, tone: str
    ) -> list[EngineAlternative]:
        result = self._translate_sentences([sentence], target, alternatives=3)[0]
        # The best result is offered too: it may differ from the current one
        # (which came from a whole-text call); the caller drops duplicates.
        texts = [result["translation"], *result["alternatives"]]
        return [EngineAlternative(translation=text, note=None) for text in texts]

    def words(
        self,
        sentence: str,
        language: str,
        explanation_language: str,
        tokens: list[str] | None,
    ) -> list[EngineWord]:
        words = _word_items(sentence, tokens)
        if not words:
            return []
        if language == explanation_language:
            return [EngineWord(text=word, meaning=word) for word in words]
        results = self._translate_sentences(words, explanation_language, [language] * len(words))
        return [
            EngineWord(text=word, meaning=result["translation"])
            for word, result in zip(words, results)
        ]

    def translate_paragraphs(self, paragraphs: list[str], target: str, tone: str) -> list[str]:
        splits = [self._split(paragraph) for paragraph in paragraphs]
        flat = [sentence for sentences, _ in splits for sentence in sentences]
        translations = [r["translation"] for r in self._translate_sentences(flat, target)] if flat else []
        out, position = [], 0
        for sentences, separators in splits:
            count = len(sentences)
            out.append(_join(translations[position : position + count], separators, target))
            position += count
        return out
