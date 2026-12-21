"""POST /api/command — lightweight assistant commands (wisdom, stop, clear, time).

Anything that is not a recognised command falls through to the normal AI chat
pipeline so the assistant never pretends a command succeeded.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models.schemas import CommandRequest, CommandResponse
from ..services.command_service import handle_command
from ..services.groq_client import ProviderError
from ..services.state import assistant_state

router = APIRouter()


@router.post("/api/command", response_model=CommandResponse)
async def command(req: CommandRequest):
    try:
        result = await handle_command(req.text, req.language, req.session_id)
    except ProviderError as exc:
        assistant_state.set("error")
        assistant_state.last_error = f"{exc.code}: {exc.message}"
        raise HTTPException(status_code=exc.status, detail={"code": exc.code, "message": exc.message})
    return CommandResponse(**result)
