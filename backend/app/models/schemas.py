"""Pydantic request/response models for AETHER AI."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator

VALID_LANGUAGES = {"en-IN", "hi-IN", "mr-IN"}


class ChatRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000, description="User utterance")
    language: str = Field("en-IN", description="Language code: en-IN, hi-IN or mr-IN")
    session_id: str = Field("default", max_length=64)

    @field_validator("language")
    @classmethod
    def _lang(cls, v: str) -> str:
        if v not in VALID_LANGUAGES:
            raise ValueError(f"Unsupported language '{v}'. Supported: {sorted(VALID_LANGUAGES)}")
        return v


class ChatResponse(BaseModel):
    response: str
    language: str
    session_id: str
    state: str = "idle"


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1200)
    language: str = Field("en-IN")

    @field_validator("language")
    @classmethod
    def _lang(cls, v: str) -> str:
        if v not in VALID_LANGUAGES:
            raise ValueError(f"Unsupported language '{v}'. Supported: {sorted(VALID_LANGUAGES)}")
        return v


class CommandRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    language: str = Field("en-IN")
    session_id: str = Field("default", max_length=64)


class CommandResponse(BaseModel):
    handled: bool
    action: str = "chat"  # chat | wisdom | stop_speaking | clear | time | unknown
    text: str = ""
    data: Optional[Dict[str, Any]] = None


class ProviderInfo(BaseModel):
    name: str
    configured: bool
    model: str


class StatusResponse(BaseModel):
    app: str
    version: str
    state: str
    ai_provider: ProviderInfo
    voice_provider: ProviderInfo
    active_sessions: int
    supported_languages: List[str]


class WisdomVerse(BaseModel):
    id: int
    reference: str
    chapter: int
    verse: int
    sanskrit: str
    english: str
    hindi: str
