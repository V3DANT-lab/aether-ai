"""POST /api/chat — send user text to the AI provider and return the reply."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models.schemas import ChatRequest, ChatResponse
from ..services.groq_client import ProviderError, chat_completion
from ..services.state import assistant_state

router = APIRouter()


@router.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    assistant_state.set("thinking")
    try:
        reply = await chat_completion(req.text, req.language, req.session_id)
    except ProviderError as exc:
        assistant_state.set("error")
        assistant_state.last_error = f"{exc.code}: {exc.message}"
        raise HTTPException(status_code=exc.status, detail={"code": exc.code, "message": exc.message})
    except Exception as exc:  # unexpected — still answer with a structured error
        assistant_state.set("error")
        assistant_state.last_error = f"UNEXPECTED: {exc}"
        raise HTTPException(
            status_code=500,
            detail={"code": "INTERNAL_ERROR", "message": "Unexpected backend error."},
        )
    assistant_state.set("idle")
    return ChatResponse(response=reply, language=req.language, session_id=req.session_id)
