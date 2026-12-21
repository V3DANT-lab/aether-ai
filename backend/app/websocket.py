"""Real-time assistant communication: WS /ws/assistant.

Message protocol (JSON):

  client -> server:
    {"type": "chat", "text": "...", "language": "hi-IN", "session_id": "..."}
    {"type": "command", "text": "...", "language": "en-IN", "session_id": "..."}
    {"type": "ping"}

  server -> client:
    {"type": "state", "state": "thinking"|"speaking"|"idle"|"error"|"listening"}
    {"type": "response", "text": "...", "language": "hi-IN"}
    {"type": "command_result", "action": "...", "text": "...", "data": {...}}
    {"type": "error", "code": "...", "message": "..."}
    {"type": "status", ...}
    {"type": "pong"}
"""
from __future__ import annotations

import asyncio
import json
import logging
import uuid
from typing import Dict, Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from .config import settings
from .models.schemas import VALID_LANGUAGES
from .services.groq_client import ProviderError, chat_completion
from .services.state import VALID_STATES, assistant_state
from .data import get_random_verse

logger = logging.getLogger("aether.websocket")

router = APIRouter()


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: Dict[str, WebSocket] = {}
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket) -> str:
        await websocket.accept()
        cid = uuid.uuid4().hex[:12]
        async with self._lock:
            self._connections[cid] = websocket
        return cid

    def disconnect(self, cid: str) -> None:
        self._connections.pop(cid, None)

    def count(self) -> int:
        return len(self._connections)

    async def send(self, cid: str, payload: dict) -> None:
        ws = self._connections.get(cid)
        if ws is None:
            return
        try:
            await ws.send_text(json.dumps(payload))
        except Exception:
            self.disconnect(cid)

    async def broadcast(self, payload: dict) -> None:
        for cid in list(self._connections.keys()):
            await self.send(cid, payload)


manager = ConnectionManager()


def _safe_lang(value) -> str:
    return value if value in VALID_LANGUAGES else "en-IN"


@router.websocket("/ws/assistant")
async def assistant_socket(websocket: WebSocket):
    cid = await manager.connect(websocket)
    assistant_state.set("idle")
    await manager.send(cid, {
        "type": "status",
        "state": assistant_state.state,
        "ai_configured": settings.groq_configured,
        "tts_configured": settings.elevenlabs_configured,
        "version": settings.version,
    })
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await manager.send(cid, {"type": "error", "code": "BAD_JSON", "message": "Message must be valid JSON."})
                continue

            mtype = msg.get("type", "")

            if mtype == "ping":
                await manager.send(cid, {"type": "pong", "state": assistant_state.state})

            elif mtype in ("chat", "command"):
                text = str(msg.get("text", "")).strip()
                language = _safe_lang(msg.get("language"))
                session_id = str(msg.get("session_id") or cid)[:64]
                if not text:
                    await manager.send(cid, {"type": "error", "code": "EMPTY_TEXT", "message": "Text is required."})
                    continue
                if len(text) > 4000:
                    await manager.send(cid, {"type": "error", "code": "TEXT_TOO_LONG", "message": "Text exceeds 4000 characters."})
                    continue

                assistant_state.set("thinking")
                await manager.send(cid, {"type": "state", "state": "thinking"})
                try:
                    if mtype == "command":
                        from .services.command_service import handle_command
                        result = await handle_command(text, language, session_id)
                        if result["action"] == "wisdom" and result.get("data"):
                            await manager.send(cid, {"type": "wisdom", "verse": result["data"]})
                        await manager.send(cid, {
                            "type": "command_result",
                            "action": result["action"],
                            "text": result["text"],
                            "data": result.get("data"),
                        })
                    else:
                        reply = await chat_completion(text, language, session_id)
                        await manager.send(cid, {"type": "response", "text": reply, "language": language})
                except ProviderError as exc:
                    assistant_state.set("error")
                    assistant_state.last_error = f"{exc.code}: {exc.message}"
                    await manager.send(cid, {"type": "state", "state": "error"})
                    await manager.send(cid, {"type": "error", "code": exc.code, "message": exc.message})
                    await asyncio.sleep(0.5)
                    assistant_state.set("idle")
                    await manager.send(cid, {"type": "state", "state": "idle"})
                    continue

                assistant_state.set("idle")
                await manager.send(cid, {"type": "state", "state": "idle"})

            else:
                await manager.send(cid, {"type": "error", "code": "UNKNOWN_TYPE", "message": f"Unknown message type '{mtype}'."})

    except WebSocketDisconnect:
        pass
    except Exception as exc:  # keep the server alive on any socket failure
        logger.warning("WebSocket error: %s", exc)
    finally:
        manager.disconnect(cid)
