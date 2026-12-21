"""AETHER AI backend test suite.

Run from the project root:
    backend/venv/bin/pytest tests/ -v

These tests verify real behaviour of the FastAPI backend. AI/TTS provider
tests assert the honest, structured errors returned when API keys are not
configured (no network calls are made — keys are absent by design here).
"""
import os
import sys
from pathlib import Path

import pytest

# Make the backend package importable
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

# Guarantee the tests run WITHOUT provider keys (no accidental network calls).
# Set them to empty strings rather than popping: load_dotenv() in app.config
# only fills vars that are absent, so empty values keep .env keys out.
os.environ["GROQ_API_KEY"] = ""
os.environ["ELEVENLABS_API_KEY"] = ""

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)


# --------------------------------------------------------------- basic routes
def test_root():
    r = client.get("/")
    assert r.status_code == 200
    data = r.json()
    assert data["app"] == "AETHER AI"
    assert "endpoints" in data


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_status_reports_providers_unconfigured():
    r = client.get("/api/status")
    assert r.status_code == 200
    data = r.json()
    assert data["ai_provider"]["configured"] is False
    assert data["voice_provider"]["configured"] is False
    assert set(data["supported_languages"]) == {"en-IN", "hi-IN", "mr-IN"}


# ------------------------------------------------------------------- chat API
def test_chat_without_api_key_returns_structured_503():
    r = client.post("/api/chat", json={"text": "hello", "language": "en-IN"})
    assert r.status_code == 503
    detail = r.json()["detail"]
    assert detail["code"] == "NO_AI_PROVIDER"
    assert "GROQ_API_KEY" in detail["message"]


def test_chat_rejects_invalid_language():
    r = client.post("/api/chat", json={"text": "hello", "language": "fr-FR"})
    assert r.status_code == 422  # pydantic validation


def test_chat_rejects_empty_text():
    r = client.post("/api/chat", json={"text": "", "language": "en-IN"})
    assert r.status_code == 422


# -------------------------------------------------------------------- tts API
def test_tts_without_api_key_returns_structured_503():
    r = client.post("/api/tts", json={"text": "नमस्कार", "language": "hi-IN"})
    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "NO_TTS_PROVIDER"


def test_tts_rejects_oversized_text():
    r = client.post("/api/tts", json={"text": "x" * 1500, "language": "en-IN"})
    assert r.status_code == 422


# --------------------------------------------------------------- commands API
def test_command_time_is_handled_offline():
    r = client.post("/api/command", json={"text": "what is the time now", "language": "en-IN"})
    assert r.status_code == 200
    data = r.json()
    assert data["handled"] is True
    assert data["action"] == "time"
    assert "current time" in data["text"].lower()


def test_command_wisdom_returns_authentic_verse():
    r = client.post("/api/command", json={"text": "tell me today's gita wisdom", "language": "en-IN"})
    assert r.status_code == 200
    data = r.json()
    assert data["action"] == "wisdom"
    verse = data["data"]
    assert verse["reference"].startswith("Bhagavad Gita ")
    assert verse["chapter"] >= 1 and verse["verse"] >= 1
    assert len(verse["sanskrit"]) > 4


def test_command_stop_speaking():
    r = client.post("/api/command", json={"text": "stop", "language": "en-IN"})
    assert r.json()["action"] == "stop_speaking"


def test_command_hindi_wisdom_keyword():
    r = client.post("/api/command", json={"text": "मुझे गीता का ज्ञान बताओ", "language": "hi-IN"})
    assert r.json()["action"] == "wisdom"


# ----------------------------------------------------------------- wisdom API
EXPECTED_REFS = {
    "Bhagavad Gita 2.47",
    "Bhagavad Gita 2.50",
    "Bhagavad Gita 6.5",
    "Bhagavad Gita 4.38",
    "Bhagavad Gita 4.7",
}


def test_wisdom_verses_complete_and_authentic():
    r = client.get("/api/wisdom/verses")
    assert r.status_code == 200
    data = r.json()
    assert data["count"] == 5
    refs = {v["reference"] for v in data["verses"]}
    assert refs == EXPECTED_REFS
    for v in data["verses"]:
        assert v["sanskrit"].strip()
        assert v["english"].strip()
        assert v["hindi"].strip()


def test_wisdom_random_verse_shape():
    r = client.get("/api/wisdom/verse")
    assert r.status_code == 200
    v = r.json()
    for key in ("reference", "chapter", "verse", "sanskrit", "english", "hindi"):
        assert key in v


def test_wisdom_verse_by_index_and_out_of_range():
    assert client.get("/api/wisdom/verse?index=0").json()["reference"] == "Bhagavad Gita 2.47"
    assert client.get("/api/wisdom/verse?index=99").status_code == 404


# ------------------------------------------------------------------ websocket
def test_ws_status_and_ping():
    with client.websocket_connect("/ws/assistant") as ws:
        hello = ws.receive_json()
        assert hello["type"] == "status"
        assert hello["ai_configured"] is False
        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["type"] == "pong"


def test_ws_chat_without_key_returns_error_event():
    with client.websocket_connect("/ws/assistant") as ws:
        ws.receive_json()  # status
        ws.send_json({"type": "chat", "text": "hi", "language": "en-IN"})
        # state thinking
        assert ws.receive_json()["type"] == "state"
        # state error
        assert ws.receive_json()["type"] == "state"
        err = ws.receive_json()
        assert err["type"] == "error"
        assert err["code"] == "NO_AI_PROVIDER"


def test_ws_command_time_works_without_any_provider():
    with client.websocket_connect("/ws/assistant") as ws:
        ws.receive_json()  # status
        ws.send_json({"type": "command", "text": "what time is it", "language": "en-IN"})
        assert ws.receive_json()["type"] == "state"  # thinking
        result = ws.receive_json()
        assert result["type"] == "command_result"
        assert result["action"] == "time"
