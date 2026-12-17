import os

# Set these before anything imports app.config, so tests never need a real
# .env file or a real key.
os.environ.setdefault("ANTHROPIC_API_KEY", "sk-ant-test-key-not-real")
os.environ.setdefault("ANTHROPIC_MODEL", "claude-haiku-5-5")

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
