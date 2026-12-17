"""Word segmentation for languages written without spaces: Chinese with
jieba (MIT), Japanese with fugashi + unidic-lite (MIT). Both are imported
lazily so they only cost memory once /words is actually used."""

import logging
from functools import lru_cache

logging.getLogger("jieba").setLevel(logging.WARNING)


@lru_cache(maxsize=1)
def _jieba():
    import jieba

    jieba.setLogLevel(logging.WARNING)
    return jieba


def _is_word(token: str) -> bool:
    return any(char.isalnum() for char in token)


def segment(sentence: str, language: str) -> list[str] | None:
    """Tokens for Chinese/Japanese, or None when the engine should split by
    itself (languages written with spaces)."""

    if language == "Chinese (Simplified)":
        return [t for t in _jieba().cut(sentence) if _is_word(t)]
    if language == "Japanese":
        from app.romanize.japanese import tagger

        return [w.surface for w in tagger()(sentence) if _is_word(w.surface)]
    return None
