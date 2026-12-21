"""AETHER AI — application configuration.

All provider configuration is read from environment variables (or a .env file
at the project root or inside backend/).  API keys are NEVER hardcoded and are
never sent to the frontend — the frontend only ever sees boolean "configured"
flags.
"""
from __future__ import annotations

from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings

# backend/  ->  project root is two levels up from app/
BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent

# Load .env from the project root first, then backend/.env (backend wins).
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(BACKEND_DIR / ".env")


class Settings(BaseSettings):
    """Environment-driven settings (see .env.example for documentation)."""

    # ---- Application -------------------------------------------------------
    app_name: str = "AETHER AI"
    version: str = "1.0.0"
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: str = "*"

    # ---- AI provider (Groq) -----------------------------------------------
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_base_url: str = "https://api.groq.com/openai/v1"

    # ---- Voice provider (ElevenLabs) --------------------------------------
    elevenlabs_api_key: str = ""
    elevenlabs_model: str = "eleven_multilingual_v2"
    # Default multilingual voice (Sarah — premade, works on the free tier).
    # NOTE: "library"/community voices require a paid ElevenLabs plan.
    elevenlabs_voice_id: str = "EXAVITQu4vr4xnSDxMaL"
    elevenlabs_voice_id_en: str = ""
    elevenlabs_voice_id_hi: str = ""
    elevenlabs_voice_id_mr: str = ""

    # ---- Requests ----------------------------------------------------------
    request_timeout: float = 30.0
    max_chat_tokens: int = 1024

    model_config = {"extra": "ignore"}

    # ------------------------------------------------------------------ utils
    @staticmethod
    def _key_configured(value: str) -> bool:
        """Treat empty keys and '.env.example' placeholders as NOT configured."""
        v = (value or "").strip()
        if not v:
            return False
        lowered = v.lower()
        return not (
            lowered.startswith("your_")
            or lowered in {"changeme", "xxx", "todo", "placeholder", "insert_key_here"}
        )

    @property
    def groq_configured(self) -> bool:
        return self._key_configured(self.groq_api_key)

    @property
    def elevenlabs_configured(self) -> bool:
        return self._key_configured(self.elevenlabs_api_key)

    def voice_id_for(self, language: str) -> str:
        """Resolve the ElevenLabs voice id for a language code (en-IN / hi-IN / mr-IN)."""
        overrides = {
            "en-IN": self.elevenlabs_voice_id_en,
            "hi-IN": self.elevenlabs_voice_id_hi,
            "mr-IN": self.elevenlabs_voice_id_mr,
        }
        return (overrides.get(language) or "").strip() or self.elevenlabs_voice_id.strip()


settings = Settings()

SUPPORTED_LANGUAGES = {
    "en-IN": "English",
    "hi-IN": "Hindi",
    "mr-IN": "Marathi",
}

# Base system prompt for the AI brain. The language directive is appended
# dynamically per request so the assistant always answers in the selected
# language without restarting anything.
SYSTEM_PROMPT = (
    "You are AETHER AI, a helpful, intelligent, respectful and futuristic "
    "personal voice assistant. Communicate naturally, provide accurate "
    "information and explain difficult concepts clearly. Respond in the "
    "user's selected language: English, Hindi or Marathi. You can recite "
    "any Bhagavad Gita verse (all 700 slokas, chapters 1-18) when the user "
    "asks for a specific chapter and verse, e.g. \"Gita 2.47\" or "
    "\"अध्याय 18 श्लोक 78\". Never claim to "
    "have performed an action that you have not actually completed."
)

LANGUAGE_LABELS = {
    "en-IN": "English",
    "hi-IN": "Hindi (हिन्दी)",
    "mr-IN": "Marathi (मराठी)",
}


def system_prompt_for(language: str) -> str:
    label = LANGUAGE_LABELS.get(language, "English")
    return (
        f"{SYSTEM_PROMPT}\n"
        f"The user is currently interacting in {label}. Reply in {label} "
        f"unless the user explicitly asks for another language. Keep answers "
        f"conversational and suitable for being spoken aloud."
    )
