"""Shared assistant runtime state (mirrored to clients over WebSocket)."""
from __future__ import annotations

import threading
import time

VALID_STATES = {"booting", "idle", "listening", "thinking", "speaking", "error"}

_lock = threading.Lock()


class AssistantState:
    def __init__(self) -> None:
        self._state = "idle"
        self.started_at = time.time()
        self.last_error: str = ""

    @property
    def state(self) -> str:
        with _lock:
            return self._state

    def set(self, state: str) -> None:
        if state not in VALID_STATES:
            raise ValueError(f"Invalid assistant state: {state}")
        with _lock:
            self._state = state

    @property
    def uptime(self) -> float:
        return time.time() - self.started_at


assistant_state = AssistantState()
