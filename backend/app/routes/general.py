"""Core API routes: application info, health and status."""
from __future__ import annotations

import time

from fastapi import APIRouter

from ..config import settings
from ..models.schemas import ProviderInfo, StatusResponse
from ..services.state import assistant_state
from ..websocket import manager

router = APIRouter()
_START_TIME = time.time()


@router.get("/")
async def root():
    return {
        "app": settings.app_name,
        "version": settings.version,
        "description": "Futuristic 3D particle robotic face voice assistant API",
        "docs": "/docs",
        "health": "/health",
        "status": "/api/status",
        "endpoints": [
            "GET /",
            "GET /health",
            "GET /api/status",
            "POST /api/chat",
            "POST /api/command",
            "POST /api/tts",
            "GET /api/wisdom/verses",
            "GET /api/wisdom/verse",
            "WS  /ws/assistant",
        ],
        "uptime_seconds": round(time.time() - _START_TIME, 1),
    }


@router.get("/health")
async def health():
    return {
        "status": "ok",
        "app": settings.app_name,
        "time": time.time(),
        "uptime_seconds": round(time.time() - _START_TIME, 1),
    }


@router.get("/api/status", response_model=StatusResponse)
async def status():
    return StatusResponse(
        app=settings.app_name,
        version=settings.version,
        state=assistant_state.state,
        ai_provider=ProviderInfo(
            name="groq",
            configured=settings.groq_configured,
            model=settings.groq_model,
        ),
        voice_provider=ProviderInfo(
            name="elevenlabs",
            configured=settings.elevenlabs_configured,
            model=settings.elevenlabs_model,
        ),
        active_sessions=manager.count(),
        supported_languages=["en-IN", "hi-IN", "mr-IN"],
    )
