"""Picks the translation engine named by TRANSLATION_ENGINE."""

from app.config import settings
from app.engines.base import Engine

ENGINE_NAMES = ("gemini", "opensource")
_engines: dict[str, Engine] = {}


def engine_named(name: str) -> Engine:
    """One shared instance per engine; unknown names mean Gemini."""

    name = name.strip().lower()
    if name not in _engines:
        if name == "opensource":
            from app.engines.opensource import OpenSourceEngine

            _engines[name] = OpenSourceEngine()
        else:
            from app.engines.gemini import GeminiEngine

            _engines[name] = GeminiEngine()
    return _engines[name]


def get_engine() -> Engine:
    return engine_named(settings.translation_engine)
