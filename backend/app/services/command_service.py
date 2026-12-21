"""Shared assistant command handling (used by POST /api/command and WS /ws/assistant)."""
from __future__ import annotations

import re
from datetime import datetime

from ..data import get_random_verse
from .gita_service import get_verse_reference
from .groq_client import ProviderError, chat_completion  # noqa: F401 (ProviderError re-exported)
from .state import assistant_state

WISDOM_RE = re.compile(
    r"\b(gita|geeta|wisdom|shloka|slok|verse)\b|गीता|श्लोक|ज्ञान|गीत|ज्ञानाचे", re.IGNORECASE
)

# Specific verse references: "2.47", "अध्याय 2 श्लोक 47", "chapter 2 verse 47",
# "gita shloka 18.78", etc.
_DOT_REF_RE = re.compile(r"(\d{1,2})\s*[.।]\s*(\d{1,2})")
_CHAPTER_NUM_RE = re.compile(
    r"(?:अध्याय|chapter|adhy[aā]y)\s*(?:number|no\.?|नंबर|क्रमांक)?\s*(\d{1,2})",
    re.IGNORECASE,
)
_VERSE_NUM_RE = re.compile(
    r"(?:श्लोक|verse|sloka|shloka|श्लोका)\s*(?:number|no\.?|नंबर|क्रमांक)?\s*(\d{1,2})",
    re.IGNORECASE,
)


def _extract_verse_ref(text: str) -> tuple[int, int] | None:
    """Pull a (chapter, verse) pair out of a wisdom request, if present."""
    m = _DOT_REF_RE.search(text)
    if m:
        return int(m.group(1)), int(m.group(2))
    ch = _CHAPTER_NUM_RE.search(text)
    vs = _VERSE_NUM_RE.search(text)
    if ch and vs:
        return int(ch.group(1)), int(vs.group(1))
    return None


STOP_RE = re.compile(r"\b(stop|silence|be quiet)\b|रुको|चुप|बंद करो|थांब|शांत राहा", re.IGNORECASE)
CLEAR_RE = re.compile(r"\b(clear|reset)\b|साफ करो|स्क्रीन साफ|पुसून टाक", re.IGNORECASE)
TIME_RE = re.compile(r"\b(what.*time|time now|current time)\b|समय क्या|किती वाजले|समय बताओ|वेळ काय", re.IGNORECASE)


async def handle_command(text: str, language: str, session_id: str) -> dict:
    """Returns a structured result dict. Raises ProviderError only for chat fallbacks."""
    lowered = text.strip().lower()

    if STOP_RE.search(lowered):
        return {"handled": True, "action": "stop_speaking", "text": "Voice output stopped.", "data": None}

    if CLEAR_RE.search(lowered):
        return {"handled": True, "action": "clear", "text": "Conversation cleared.", "data": None}

    if WISDOM_RE.search(lowered):
        ref = _extract_verse_ref(text)
        verse = None
        if ref:
            verse = await get_verse_reference(*ref)
        if verse is None:
            verse = get_random_verse()
        speak = (
            f"{verse.sanskrit}. "
            f"{verse.english if language == 'en-IN' else verse.hindi} "
            f"({verse.reference})"
        )
        return {
            "handled": True,
            "action": "wisdom",
            "text": speak,
            "data": verse.model_dump(),
        }

    if TIME_RE.search(lowered):
        now = datetime.now().strftime("%H:%M")
        phrases = {
            "en-IN": f"The current time is {now}.",
            "hi-IN": f"अभी समय {now} है।",
            "mr-IN": f"आत्ताची वेळ {now} आहे.",
        }
        return {
            "handled": True,
            "action": "time",
            "text": phrases.get(language, phrases["en-IN"]),
            "data": None,
        }

    # Not a built-in command -> normal AI chat (never fakes a response).
    assistant_state.set("thinking")
    reply = await chat_completion(text, language, session_id)
    assistant_state.set("idle")
    return {"handled": True, "action": "chat", "text": reply, "data": None}
