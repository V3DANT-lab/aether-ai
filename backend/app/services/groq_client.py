"""Groq chat completion client (async, httpx) with per-session history."""
from __future__ import annotations

import time
from typing import Dict, List

import httpx

from ..config import settings, system_prompt_for

GROQ_TIMEOUT_MESSAGE = (
    "The AI provider took too long to respond. Please try again."
)


class ProviderError(Exception):
    """Structured provider error: carries a short machine code + human message."""

    def __init__(self, code: str, message: str, status: int = 502):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


class SessionStore:
    """In-memory conversational memory, keyed by session id (capped)."""

    def __init__(self, max_sessions: int = 200, max_messages: int = 24):
        self._store: Dict[str, List[dict]] = {}
        self._max_sessions = max_sessions
        self._max_messages = max_messages

    def history(self, session_id: str) -> List[dict]:
        return list(self._store.get(session_id, []))

    def append(self, session_id: str, role: str, content: str) -> None:
        if session_id not in self._store:
            if len(self._store) >= self._max_sessions:
                # Drop the oldest session (dicts preserve insertion order).
                oldest = next(iter(self._store))
                self._store.pop(oldest, None)
            self._store[session_id] = []
        self._store[session_id].append({"role": role, "content": content})
        if len(self._store[session_id]) > self._max_messages:
            self._store[session_id] = self._store[session_id][-self._max_messages:]

    def clear(self, session_id: str) -> None:
        self._store.pop(session_id, None)


session_store = SessionStore()


def _translate_http_status(status_code: int, body: str) -> ProviderError:
    if status_code == 401:
        return ProviderError(
            "INVALID_API_KEY",
            "The AI provider rejected the API key. Check GROQ_API_KEY in your .env file.",
            502,
        )
    if status_code == 429:
        return ProviderError(
            "RATE_LIMITED",
            "The AI provider rate limit was reached. Please wait a moment and try again.",
            429,
        )
    if status_code == 404:
        return ProviderError(
            "MODEL_NOT_FOUND",
            f"Model '{settings.groq_model}' was not found on the provider. "
            "Set GROQ_MODEL to an available model in your .env file.",
            502,
        )
    snippet = (body or "")[:300]
    return ProviderError(
        "PROVIDER_ERROR",
        f"AI provider error (HTTP {status_code}): {snippet}",
        502,
    )


async def chat_completion(user_text: str, language: str, session_id: str) -> str:
    """Send the user text (with session history) to Groq and return the reply."""
    if not settings.groq_configured:
        raise ProviderError(
            "NO_AI_PROVIDER",
            "No AI provider is configured. Add your Groq API key to the .env file "
            "(GROQ_API_KEY=...). See .env.example and README.md.",
            503,
        )

    session_store.append(session_id, "user", user_text)
    messages = [{"role": "system", "content": system_prompt_for(language)}]
    messages.extend(session_store.history(session_id))

    payload = {
        "model": settings.groq_model,
        "messages": messages,
        "temperature": 0.7,
        "max_tokens": settings.max_chat_tokens,
        "stream": False,
    }
    headers = {
        "Authorization": f"Bearer {settings.groq_api_key}",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            resp = await client.post(
                f"{settings.groq_base_url.rstrip('/')}/chat/completions",
                json=payload,
                headers=headers,
            )
    except httpx.TimeoutException as exc:  # provider timeout
        raise ProviderError("PROVIDER_TIMEOUT", GROQ_TIMEOUT_MESSAGE, 504) from exc
    except httpx.HTTPError as exc:  # network failure
        raise ProviderError(
            "NETWORK_ERROR",
            "Could not reach the AI provider. Check your internet connection.",
            502,
        ) from exc

    if resp.status_code != 200:
        raise _translate_http_status(resp.status_code, resp.text)

    try:
        content = resp.json()["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, ValueError) as exc:
        raise ProviderError(
            "PROVIDER_MALFORMED_RESPONSE",
            "The AI provider returned an unexpected response format.",
            502,
        ) from exc

    if not content:
        raise ProviderError("EMPTY_RESPONSE", "The AI provider returned an empty answer.", 502)

    session_store.append(session_id, "assistant", content)
    return content
