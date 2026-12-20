from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

from app.core.config import settings
from app.routers.ai import router as ai_router

INTERNAL_KEY = 'test-internal-key'


@pytest.fixture
def api_client(monkeypatch):
    """AI router with no lifespan/DB, plus the internal header needed for every /ai call."""
    monkeypatch.setattr(settings, 'internal_service_key', INTERNAL_KEY)
    app = FastAPI()
    app.include_router(ai_router)
    client = TestClient(app, raise_server_exceptions=False)
    return client, {'X-Internal-Service-Key': INTERNAL_KEY}
