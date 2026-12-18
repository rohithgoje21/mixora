"""The Gemini engine (free tier): every feature, via structured JSON output."""

import json

from pydantic import BaseModel

from app.engines import gemini_prompts as prompts
from app.engines.base import (
    Engine,
    EngineAlternative,
    EngineExplanation,
    EngineSentence,
    EngineTranslation,
    EngineWord,
)
from app.engines.gemini_calls import ask
from app.errors import TranslationFailed


class _SplitReply(BaseModel):
    translations: list[str]
    translation: str


class _AlternativeItem(BaseModel):
    translation: str
    note: str


class _AlternativesReply(BaseModel):
    alternatives: list[_AlternativeItem]


class _WordItem(BaseModel):
    text: str
    meaning: str
    part_of_speech: str
    note: str


class _WordsReply(BaseModel):
    words: list[_WordItem]


class _ExplainNote(BaseModel):
    phrase: str
    explanation: str


class _ExplainReply(BaseModel):
    meaning: str
    notes: list[_ExplainNote]


class _ParagraphsReply(BaseModel):
    translations: list[str]


def _expect_count(expected: int):
    def check(reply) -> None:
        if len(reply.translations) != expected:
            raise TranslationFailed("wrong number of translations")

    return check


class GeminiEngine(Engine):
    name = "gemini"
    capabilities = {
        "tone": True,
        "alternatives": True,
        "alternative_notes": True,
        "word_details": True,
        "romanize": True,
        "explain": True,
    }

    def translate(self, text: str, target: str, tone: str) -> EngineTranslation:
        contents = (
            f"{prompts.target_line(target)}\n{prompts.tone_line(tone)}\n\n<text>\n{text}\n</text>"
        )
        return ask(contents, prompts.SYSTEM_PROMPT, EngineTranslation)

    def translate_split(
        self, text: str, sentences: list[EngineSentence], target: str, tone: str
    ) -> EngineTranslation:
        split = [{"original": s.original, "language": s.detected_language} for s in sentences]
        contents = (
            f"{prompts.target_line(target)}\n{prompts.tone_line(tone)}\n\n"
            f"<sentences>\n{json.dumps(split, ensure_ascii=False)}\n</sentences>\n\n"
            f"<text>\n{text}\n</text>"
        )
        reply = ask(contents, prompts.SPLIT_PROMPT, _SplitReply, _expect_count(len(sentences)))
        return EngineTranslation(
            sentences=[
                EngineSentence(
                    original=s.original, detected_language=s.detected_language, translation=t
                )
                for s, t in zip(sentences, reply.translations)
            ],
            translation=reply.translation,
        )

    def alternatives(
        self, sentence: str, target: str, current_translation: str, tone: str
    ) -> list[EngineAlternative]:
        contents = (
            f"{prompts.target_line(target)}\n{prompts.tone_line(tone)}\n\n"
            f"<sentence>\n{sentence}\n</sentence>\n\n"
            f"<current_translation>\n{current_translation}\n</current_translation>"
        )
        reply = ask(contents, prompts.ALTERNATIVES_PROMPT, _AlternativesReply, max_tokens=2000)
        return [
            EngineAlternative(translation=item.translation, note=item.note.strip() or None)
            for item in reply.alternatives
        ]

    def words(
        self,
        sentence: str,
        language: str,
        explanation_language: str,
        tokens: list[str] | None,
    ) -> list[EngineWord]:
        contents = (
            f"Sentence language: {language}\nExplanation language: {explanation_language}\n\n"
            f"<sentence>\n{sentence}\n</sentence>"
        )
        if tokens:
            contents += (
                "\n\nThe sentence is already split into these tokens. Use them as building "
                "blocks: join neighbouring tokens that form one word or fixed phrase, but "
                f"never split a token.\n<tokens>\n{json.dumps(tokens, ensure_ascii=False)}\n</tokens>"
            )
        reply = ask(contents, prompts.WORDS_PROMPT, _WordsReply, max_tokens=4000)
        return [
            EngineWord(
                text=item.text,
                meaning=item.meaning,
                part_of_speech=item.part_of_speech.strip() or None,
                note=item.note.strip() or None,
            )
            for item in reply.words
        ]

    def explain(
        self, sentence: str, language: str, explanation_language: str
    ) -> EngineExplanation:
        contents = (
            f"Sentence language: {language}\nExplanation language: {explanation_language}\n\n"
            f"<sentence>\n{sentence}\n</sentence>"
        )
        reply = ask(contents, prompts.EXPLAIN_PROMPT, _ExplainReply, max_tokens=2000)
        notes = [
            (n.phrase.strip(), n.explanation.strip())
            for n in reply.notes
            if n.phrase.strip() and n.explanation.strip()
        ]
        return EngineExplanation(meaning=reply.meaning.strip(), notes=notes[:4])

    def translate_paragraphs(self, paragraphs: list[str], target: str, tone: str) -> list[str]:
        numbered = [{"n": i + 1, "paragraph": p} for i, p in enumerate(paragraphs)]
        contents = (
            f"{prompts.target_line(target)}\n{prompts.tone_line(tone)}\n"
            f"Number of paragraphs: {len(paragraphs)}\n\n"
            f"<paragraphs>\n{json.dumps(numbered, ensure_ascii=False)}\n</paragraphs>"
        )
        reply = ask(
            contents, prompts.PARAGRAPHS_PROMPT, _ParagraphsReply, _expect_count(len(paragraphs))
        )
        return reply.translations
