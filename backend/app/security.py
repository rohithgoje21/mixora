"""Simple, dependency-free request guards: a per-IP rate limit and an
optional shared-secret header check for deployed builds."""

import time
from collections import defaultdict
from threading import Lock

from fastapi import HTTPException, Request

from app.config import settings

_WINDOW_SECONDS = 60
_MAX_REQUESTS_PER_WINDOW = 30
_lock = Lock()
_hits: dict[str, list[float]] = defaultdict(list)


def rate_limit(request: Request) -> None:
    """About 30 requests per minute per IP, so a single caller can't run up
    the Gemini API bill. In-memory, so it resets per process/replica -- fine
    for this app's scale."""

    ip = request.client.host if request.client else "unknown"
    now = time.time()
    with _lock:
        timestamps = _hits[ip]
        cutoff = now - _WINDOW_SECONDS
        while timestamps and timestamps[0] < cutoff:
            timestamps.pop(0)
        if len(timestamps) >= _MAX_REQUESTS_PER_WINDOW:
            raise HTTPException(status_code=429, detail="Too many requests, please slow down")
        timestamps.append(now)


def reset_rate_limit_state() -> None:
    """Test-only: clears in-memory hit counters between tests."""
    with _lock:
        _hits.clear()


def require_app_key(request: Request) -> None:
    """Blocks casual misuse of a deployed backend with a shared secret. Does
    nothing while APP_KEY is unset, so local development is unaffected. This
    is not real auth -- the key ships inside the app bundle -- it only stops
    a deployed URL from being scraped and reused by strangers."""

    if not settings.app_key:
        return
    if request.headers.get("X-App-Key") != settings.app_key:
        raise HTTPException(status_code=403, detail="Missing or invalid app key")
