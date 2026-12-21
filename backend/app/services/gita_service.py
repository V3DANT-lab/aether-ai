"""Resolve ANY Bhagavad Gita verse by chapter/verse reference.

Lookup order:
  1. Local curated verses (backend/app/data/gita_verses.json)
  2. Vedic Scriptures public API (free, no key):
     https://vedicscriptures.github.io/bhagavad-gita/{chapter}/{verse}/

The result is always a WisdomVerse, so callers don't care where it came from.
"""
from __future__ import annotations

import re
from typing import Optional

import httpx

from ..data import get_verses
from ..models.schemas import WisdomVerse

GITA_API = "https://vedicscriptures.github.io/bhagavad-gita/{chapter}/{verse}/"
_TIMEOUT = httpx.Timeout(15.0)

# Preferred translators, in order. Sivananda's English and Tejomayananda's /
# Ramsukhdas's Hindi renderings are the most widely used and consistent.
_EN_AUTHOR_KEYS = ("siva", "sankar", "adi", "gambir", "purohit", "san", "prabhu")
_HI_AUTHOR_KEYS = ("tej", "rams", "sankar", "chinmay")

# Translators prefix/suffix their texts with markers like "।।18.78।।",
# "||2-47||" or a bare "18.78". Strip any run of them from both ends.
_LEADING_REF_RE = re.compile(r"^(?:\s*(?:।।+|\|\||\d{1,2}[.\-]\d{1,2}))+")
_TRAILING_REF_RE = re.compile(r"(?:\s*(?:।।+|\|\||\d{1,2}[.\-]\d{1,2}))+\s*$")


def _clean_text(value: str) -> str:
    """Strip leading/trailing verse-reference markers translators add."""
    text = (value or "").strip()
    text = _LEADING_REF_RE.sub("", text)
    text = _TRAILING_REF_RE.sub("", text).strip()
    return text


def _sanskrit(slok: str) -> str:
    """Remove the trailing ||ch-vs|| colophon marker from the Sanskrit text."""
    text = (slok or "").strip()
    text = re.sub(r"\s*\|\|[^|]*\|\|\s*$", "", text).strip()
    return text


def _pick_author_field(payload: dict, keys: tuple[str, ...], field: str) -> str:
    for key in keys:
        entry = payload.get(key)
        if isinstance(entry, dict):
            value = entry.get(field)
            if value:
                return _clean_text(value)
    return ""


def _from_api_payload(payload: dict) -> Optional[WisdomVerse]:
    chapter = payload.get("chapter")
    verse = payload.get("verse")
    sanskrit = _sanskrit(payload.get("slok", ""))
    english = _pick_author_field(payload, _EN_AUTHOR_KEYS, "et")
    hindi = _pick_author_field(payload, _HI_AUTHOR_KEYS, "ht")
    transliteration = payload.get("transliteration") or ""
    if not isinstance(transliteration, str):
        transliteration = ""

    if not (chapter and verse and sanskrit):
        return None
    if not english:
        english = _clean_text(transliteration) or sanskrit
    if not hindi:
        hindi = english

    return WisdomVerse(
        id=0,
        reference=f"Bhagavad Gita {chapter}.{verse}",
        chapter=int(chapter),
        verse=int(verse),
        sanskrit=sanskrit,
        english=english,
        hindi=hindi,
    )


async def get_verse_reference(chapter: int, verse: int) -> Optional[WisdomVerse]:
    """Return the requested verse, or None if it cannot be found."""
    if not (1 <= chapter <= 18 and verse >= 1):
        return None

    # 1) curated local verses first (instant, no network)
    for v in get_verses():
        if v.chapter == chapter and v.verse == verse:
            return v

    # 2) public API fallback
    url = GITA_API.format(chapter=chapter, verse=verse)
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT, follow_redirects=True) as client:
            resp = await client.get(url, headers={"Accept": "application/json"})
        if resp.status_code != 200:
            return None
        return _from_api_payload(resp.json())
    except (httpx.HTTPError, ValueError):
        return None
