import os

# Set these before anything imports app.config, so tests never need a real
# .env file or a real key.
os.environ.setdefault("ANTHROPIC_API_KEY", "sk-ant-test-key-not-real")
os.environ.setdefault("ANTHROPIC_MODEL", "claude-haiku-5-5")

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    return TestClient(app)
