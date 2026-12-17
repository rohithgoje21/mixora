import os
import sys


def _running_live_tests() -> bool:
    """True for `pytest -m live`: those tests need the real key from .env."""
    args = sys.argv[1:]
    return "-m" in args and args.index("-m") + 1 < len(args) and args[args.index("-m") + 1] == "live"


# Set these before anything imports app.config, so the mocked tests never
# need a real .env file or a real key.
if not _running_live_tests():
    os.environ.setdefault("GEMINI_API_KEY", "test-key-not-real")
    os.environ.setdefault("GEMINI_MODEL", "gemini-3.5-flash-lite")
# Never let tests pick up a real DSN from a developer's own .env and send
# real events to GlitchTip.
os.environ["GLITCHTIP_DSN"] = ""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.security import reset_rate_limit_state


@pytest.fixture(autouse=True)
def _reset_rate_limit(monkeypatch):
    reset_rate_limit_state()
    # No pause before the retry after a (mocked) API error.
    monkeypatch.setattr("app.engines.gemini_calls.RETRY_DELAY_SECONDS", 0)
    yield


@pytest.fixture
def client():
    return TestClient(app)
