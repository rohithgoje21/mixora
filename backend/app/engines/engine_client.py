"""HTTP calls to the self-hosted engine service (engine/ in this repo),
with its failures turned into the backend's friendly errors."""

import logging

import httpx

from app.config import settings
from app.errors import FeatureUnavailable, TranslationFailed, TranslationTimedOut

logger = logging.getLogger("engine.opensource")

_UNREACHABLE = "The open-source translation engine is not reachable right now. Please try again soon."
_MISSING_MODEL = "This language pair is not installed on this server's translation engine."

_client: httpx.Client | None = None


def _http() -> httpx.Client:
    global _client
    if _client is None:
        _client = httpx.Client(
            base_url=settings.engine_url, timeout=settings.engine_timeout_seconds
        )
    return _client


def post(path: str, payload: dict) -> dict:
    try:
        response = _http().post(path, json=payload)
    except httpx.TimeoutException as exc:
        raise TranslationTimedOut from exc
    except httpx.HTTPError as exc:
        # Type name only: never log request content.
        logger.error("engine %s failed: %s", path, type(exc).__name__)
        raise FeatureUnavailable(_UNREACHABLE) from exc

    if response.status_code == 503:
        logger.error("engine %s: %s", path, response.text[:200])
        raise FeatureUnavailable(_MISSING_MODEL)
    if response.status_code >= 400:
        logger.error("engine %s answered %d", path, response.status_code)
        raise TranslationFailed(f"engine answered {response.status_code}")
    return response.json()


def reset() -> None:
    """Test-only: forget the client so a changed ENGINE_URL takes effect."""
    global _client
    _client = None
