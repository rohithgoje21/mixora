"""/alternatives: up to 3 other ways to translate one sentence."""

from app.cache import LRUCache
from app.engines import get_engine
from app.engines.base import EngineAlternative
from app.languages import is_latin_script
from app.models import Alternative, AlternativesRequest
from app.romanize import romanize
from app.translator import effective_tone

_cache = LRUCache(max_entries=500)
MAX_ALTERNATIVES = 3


def _same(a: str, b: str) -> bool:
    return " ".join(a.split()).casefold() == " ".join(b.split()).casefold()


def get_alternatives(body: AlternativesRequest) -> list[Alternative]:
    engine = get_engine()
    tone = effective_tone(body.tone)
    key = (engine.name, body.sentence, body.target_language, tone)

    raw: list[EngineAlternative] | None = _cache.get(key)
    if raw is None:
        raw = engine.alternatives(body.sentence, body.target_language, body.current_translation, tone)
        _cache.put(key, raw)

    show_notes = engine.capabilities.get("alternative_notes", False)
    show_romanized = not is_latin_script(body.target_language)
    results: list[Alternative] = []
    for item in raw:
        text = item.translation.strip()
        if not text or _same(text, body.current_translation):
            continue
        if any(_same(text, kept.translation) for kept in results):
            continue
        results.append(
            Alternative(
                translation=text,
                note=item.note if show_notes else None,
                romanized=romanize(text, body.target_language) if show_romanized else None,
            )
        )
        if len(results) == MAX_ALTERNATIVES:
            break
    return results


def clear_cache() -> None:
    _cache.clear()
