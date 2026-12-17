"""Low-level Gemini calls: one shared client, a timeout per call, and one
retry on a bad reply shape or a transient error (e.g. free-tier overload)."""

import concurrent.futures
import logging
import time
from typing import Callable, TypeVar

from google import genai
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.config import settings
from app.errors import TranslationFailed, TranslationTimedOut

logger = logging.getLogger("engine.gemini")

# Without a key every call fails with a 502, but the server still starts
# (useful when TRANSLATION_ENGINE is not gemini).
_client = genai.Client(api_key=settings.gemini_api_key or "not-configured")
_executor = concurrent.futures.ThreadPoolExecutor(max_workers=8)
_REQUEST_TIMEOUT_SECONDS = 55
RETRY_DELAY_SECONDS = 2.0
_SHAPE_ERRORS = {"empty reply", "wrong number of translations"}

Schema = TypeVar("Schema", bound=BaseModel)


def _generate(contents: str, system_prompt: str, schema: type[BaseModel], max_tokens: int):
    return _client.models.generate_content(
        model=settings.gemini_model,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            response_mime_type="application/json",
            response_schema=schema,
            max_output_tokens=max_tokens,
        ),
    )


def _call(contents: str, system_prompt: str, schema: type[BaseModel], max_tokens: int):
    future = _executor.submit(_generate, contents, system_prompt, schema, max_tokens)
    try:
        return future.result(timeout=_REQUEST_TIMEOUT_SECONDS)
    except concurrent.futures.TimeoutError:
        future.cancel()
        raise TranslationTimedOut
    except Exception as exc:
        # Only the type name: SDK messages could echo request content.
        raise TranslationFailed(type(exc).__name__) from exc


def ask(
    contents: str,
    system_prompt: str,
    schema: type[Schema],
    check: Callable[[Schema], None] | None = None,
    max_tokens: int = 8000,
) -> Schema:
    """Calls Gemini and parses its JSON reply into `schema`. `check` may raise
    TranslationFailed (e.g. wrong item count) to trigger the one retry."""

    for attempt in range(2):
        try:
            response = _call(contents, system_prompt, schema, max_tokens)
            text = getattr(response, "text", None)
            if not text:
                raise TranslationFailed("empty reply")
            result = schema.model_validate_json(text)
            if check is not None:
                check(result)
            return result
        except TranslationTimedOut:
            raise
        except ValidationError:
            # Never log the error's text: it includes the model's reply.
            logger.warning("gemini attempt %d failed: reply did not match the schema", attempt + 1)
        except TranslationFailed as exc:
            # Safe to log: our own short message or the SDK error's type name.
            logger.warning("gemini attempt %d failed: %s", attempt + 1, exc)
            if attempt == 0 and str(exc) not in _SHAPE_ERRORS:
                # An API error (often a free-tier overload): pause briefly.
                time.sleep(RETRY_DELAY_SECONDS)

    raise TranslationFailed("Gemini's reply did not match the expected shape")
