"""/words: word-by-word meanings of one (translated) sentence."""

from app.cache import LRUCache
from app.engines import get_engine
from app.engines.base import EngineWord
from app.languages import is_latin_script
from app.models import WordInfo, WordsRequest
from app.romanize import romanize
from app.services.segment import segment

_cache = LRUCache(max_entries=500)


def get_words(body: WordsRequest) -> list[WordInfo]:
    engine = get_engine()
    key = (engine.name, body.sentence, body.language, body.explanation_language)

    raw: list[EngineWord] | None = _cache.get(key)
    if raw is None:
        tokens = segment(body.sentence, body.language)
        raw = engine.words(body.sentence, body.language, body.explanation_language, tokens)
        _cache.put(key, raw)

    details = engine.capabilities.get("word_details", False)
    show_romanized = not is_latin_script(body.language)
    return [
        WordInfo(
            text=word.text,
            romanized=romanize(word.text, body.language) if show_romanized else None,
            meaning=word.meaning,
            part_of_speech=word.part_of_speech if details else None,
            note=word.note if details else None,
        )
        for word in raw
        if word.text.strip()
    ]


def clear_cache() -> None:
    _cache.clear()
