"""POST /api/tts — generate speech audio (audio/mpeg) via ElevenLabs."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from ..models.schemas import TTSRequest
from ..services.tts_service import TTSError, synthesize_speech
from ..services.state import assistant_state

router = APIRouter()


@router.post("/api/tts")
async def tts(req: TTSRequest):
    assistant_state.set("speaking")
    try:
        audio = await synthesize_speech(req.text, req.language)
    except TTSError as exc:
        assistant_state.set("error")
        assistant_state.last_error = f"{exc.code}: {exc.message}"
        raise HTTPException(status_code=exc.status, detail={"code": exc.code, "message": exc.message})
    except Exception:
        assistant_state.set("error")
        raise HTTPException(
            status_code=500,
            detail={"code": "INTERNAL_ERROR", "message": "Unexpected TTS failure."},
        )
    assistant_state.set("idle")
    return Response(content=audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})
