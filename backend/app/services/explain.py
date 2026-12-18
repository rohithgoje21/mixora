"""/explain: what a sentence really means, plus idioms and cultural notes."""

from app.cache import LRUCache
from app.engines import get_engine
from app.models import ExplainNote, ExplainRequest, ExplainResponse

_cache = LRUCache(max_entries=300)


def get_explanation(body: ExplainRequest) -> ExplainResponse:
    engine = get_engine()
    key = (engine.name, body.sentence, body.language, body.explanation_language)
    result = _cache.get(key)
    if result is None:
        result = engine.explain(body.sentence, body.language, body.explanation_language)
        _cache.put(key, result)
    return ExplainResponse(
        meaning=result.meaning,
        notes=[ExplainNote(phrase=p, explanation=e) for p, e in result.notes],
    )


def clear_cache() -> None:
    _cache.clear()
