"""Translation use-cases on top of the selected engine: single and
multi-target /translate, with optional romanization of the result."""

from app.engines import get_engine
from app.engines.base import Engine, EngineTranslation

# Re-exported: tests patch `app.translator._client.models.generate_content`.
from app.engines.gemini_calls import _client  # noqa: F401
from app.errors import TranslationFailed, TranslationTimedOut  # noqa: F401
from app.languages import is_latin_script, typed_in_english_letters
from app.models import MultiTranslateResponse, SentenceResult, TranslateResponse
from app.romanize import romanize as romanize_text


def effective_tone(tone: str, engine: Engine | None = None) -> str:
    """Engines without tone support always get "natural"."""
    engine = engine or get_engine()
    return tone if engine.capabilities.get("tone") else "natural"


def _to_response(result: EngineTranslation, target: str, romanize: bool) -> TranslateResponse:
    detected: list[str] = []
    for sentence in result.sentences:
        if sentence.detected_language not in detected:
            detected.append(sentence.detected_language)

    show_romanized = romanize and not is_latin_script(target)

    def roman(text: str) -> str | None:
        return romanize_text(text, target) if show_romanized else None

    return TranslateResponse(
        target_language=target,
        sentences=[
            SentenceResult(
                original=s.original,
                detected_language=s.detected_language,
                translation=s.translation,
                romanized=roman(s.translation),
                english_letters=typed_in_english_letters(s.original, s.detected_language),
            )
            for s in result.sentences
        ],
        translation=result.translation,
        romanized=roman(result.translation),
        detected_languages=detected,
    )


def translate(
    text: str,
    target_language: str,
    tone: str = "natural",
    romanize: bool = False,
    engine: Engine | None = None,
) -> TranslateResponse:
    engine = engine or get_engine()
    result = engine.translate(text, target_language, effective_tone(tone, engine))
    return _to_response(result, target_language, romanize)


def translate_multi(
    text: str, target_languages: list[str], tone: str = "natural", romanize: bool = False
) -> MultiTranslateResponse:
    results = get_engine().translate_multi(text, target_languages, effective_tone(tone))
    return MultiTranslateResponse(
        results=[
            _to_response(result, target, romanize)
            for result, target in zip(results, target_languages)
        ]
    )
