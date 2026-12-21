"""Loader for the Bhagavad Gita Wisdom Core verses.

IMPORTANT: only authentic, user-supplied/verifiable verses are included.
No verse is ever invented or paraphrased into Sanskrit.
"""
from __future__ import annotations

import json
import random
from pathlib import Path
from typing import List

from ..models.schemas import WisdomVerse

_DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "gita_verses.json"


def load_verses() -> List[WisdomVerse]:
    with open(_DATA_FILE, "r", encoding="utf-8") as fh:
        raw = json.load(fh)
    return [WisdomVerse(**item) for item in raw["verses"]]


def get_verses() -> List[WisdomVerse]:
    return load_verses()


def get_random_verse() -> WisdomVerse:
    return random.choice(load_verses())


def get_verse_by_index(index: int) -> WisdomVerse:
    verses = load_verses()
    return verses[index % len(verses)]
