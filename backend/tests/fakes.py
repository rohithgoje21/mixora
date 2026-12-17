"""Builds fake Gemini SDK responses, so tests never make a real API call."""

import json
from types import SimpleNamespace


def fake_translation_response(sentences: list[dict], translation: str):
    """A response shaped like the real `google-genai` SDK's
    generate_content result: a `.text` attribute holding the JSON string."""

    body = json.dumps({"sentences": sentences, "translation": translation})
    return SimpleNamespace(text=body)


def fake_empty_response():
    """A response with no usable text -- simulates Gemini returning nothing
    or refusing (e.g. safety block), which should be treated as invalid."""

    return SimpleNamespace(text=None)
