import os

# Set these before anything imports app.config, so tests never need a real
# .env file or a real key.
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
def _reset_rate_limit():
    reset_rate_limit_state()
    yield


@pytest.fixture
def client():
    return TestClient(app)
