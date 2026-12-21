"""ElevenLabs text-to-speech service (async, httpx).

Voice configuration per language lives in .env:
  ELEVENLABS_VOICE_ID       -> default multilingual voice
  ELEVENLABS_VOICE_ID_EN/HI/MR -> optional per-language overrides

If ElevenLabs is not configured or fails, the frontend transparently falls
back to the browser Web Speech API (and finally to on-screen text).
"""
from __future__ import annotations

import httpx

from ..config import settings


class TTSError(Exception):
    def __init__(self, code: str, message: str, status: int = 502):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


ELEVENLABS_BASE = "https://api.elevenlabs.io/v1"

# Voice settings tuned for a confident, mature, slightly energetic but clear
# delivery. Speed slightly below 1.0 keeps Hindi/Marathi pronunciation natural
# and avoids distortion; the frontend volume slider handles loudness and a
# compressor node in the browser prevents clipping.
VOICE_SETTINGS = {
    "stability": 0.55,
    "similarity_boost": 0.80,
    "style": 0.25,
    "use_speaker_boost": True,
}


def _translate_status(status_code: int, body: str) -> TTSError:
    if status_code == 401:
        return TTSError(
            "INVALID_API_KEY",
            "ElevenLabs rejected the API key. Check ELEVENLABS_API_KEY in your .env file.",
            502,
        )
    if status_code == 404:
        return TTSError(
            "VOICE_UNAVAILABLE",
            "The configured ElevenLabs voice id was not found for this language. "
            "Set ELEVENLABS_VOICE_ID (or the per-language override) to a valid voice id.",
            502,
        )
    if status_code == 429:
        return TTSError(
            "RATE_LIMITED",
            "ElevenLabs quota/rate limit reached. Falling back to browser voice.",
            429,
        )
    snippet = (body or "")[:300]
    return TTSError("TTS_PROVIDER_ERROR", f"ElevenLabs error (HTTP {status_code}): {snippet}", 502)


async def synthesize_speech(text: str, language: str) -> bytes:
    """Generate MP3 audio for `text` in `language`. Raises TTSError on failure."""
    if not settings.elevenlabs_configured:
        raise TTSError(
            "NO_TTS_PROVIDER",
            "No TTS provider is configured. Add ELEVENLABS_API_KEY to your .env file. "
            "The browser voice will be used as a fallback.",
            503,
        )

    voice_id = settings.voice_id_for(language)
    url = f"{ELEVENLABS_BASE}/text-to-speech/{voice_id}"
    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }

    # Try with a natural speaking rate first; if the provider/model rejects the
    # "speed" field, retry once without it.
    base_payload = {
        "text": text,
        "model_id": settings.elevenlabs_model,
        "voice_settings": dict(VOICE_SETTINGS),
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        for attempt_payload in (
            {**base_payload, "voice_settings": {**VOICE_SETTINGS, "speed": 0.95}},
            base_payload,
        ):
            try:
                resp = await client.post(url, json=attempt_payload, headers=headers)
            except httpx.TimeoutException as exc:
                raise TTSError(
                    "TTS_TIMEOUT", "The TTS provider took too long to respond.", 504
                ) from exc
            except httpx.HTTPError as exc:
                raise TTSError(
                    "NETWORK_ERROR",
                    "Could not reach the TTS provider. Check your internet connection.",
                    502,
                ) from exc

            if resp.status_code == 200:
                audio = resp.content
                if not audio:
                    raise TTSError("EMPTY_AUDIO", "TTS provider returned empty audio.", 502)
                return audio

            if attempt_payload is base_payload or resp.status_code not in (400, 422):
                raise _translate_status(resp.status_code, resp.text)
            # else: retry once without the speed field

    raise TTSError("TTS_PROVIDER_ERROR", "Unexpected TTS failure.", 502)
