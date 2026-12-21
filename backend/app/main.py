"""AETHER AI — FastAPI application entry point."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .routes import chat, command, general, tts, wisdom
from .websocket import router as ws_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("aether")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info(
        "AETHER AI backend starting — Groq configured: %s | ElevenLabs configured: %s",
        settings.groq_configured,
        settings.elevenlabs_configured,
    )
    yield

app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description="Backend API for the AETHER AI futuristic 3D particle robotic face voice assistant.",
    lifespan=lifespan,
)

# CORS — configurable via CORS_ORIGINS (comma separated) in .env
_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins if _origins != ["*"] else ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(general.router)
app.include_router(chat.router)
app.include_router(tts.router)
app.include_router(command.router)
app.include_router(wisdom.router)
app.include_router(ws_router)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": {"code": "INTERNAL_ERROR", "message": "Unexpected backend error."}},
    )
