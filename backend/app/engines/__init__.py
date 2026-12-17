"""Picks the translation engine named by TRANSLATION_ENGINE."""

from app.config import settings
from app.engines.base import Engine

_engines: dict[str, Engine] = {}


def get_engine() -> Engine:
    name = settings.translation_engine.strip().lower()
    if name not in _engines:
        if name == "opensource":
            from app.engines.opensource import OpenSourceEngine

            _engines[name] = OpenSourceEngine()
        else:
            from app.engines.gemini import GeminiEngine

            _engines[name] = GeminiEngine()
    return _engines[name]
