"""GET /api/wisdom/* — Bhagavad Gita Wisdom Core endpoints."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query

from ..data import get_random_verse, get_verses, get_verse_by_index

router = APIRouter(prefix="/api/wisdom")


@router.get("/verses")
async def verses():
    return {"count": len(get_verses()), "verses": [v.model_dump() for v in get_verses()]}


@router.get("/verse")
async def verse(index: int | None = Query(default=None, description="Verse index (optional; random if omitted)")):
    if index is None:
        return get_random_verse().model_dump()
    all_verses = get_verses()
    if index < 0 or index >= len(all_verses):
        raise HTTPException(status_code=404, detail={"code": "VERSE_NOT_FOUND", "message": f"No verse at index {index}"})
    return get_verse_by_index(index).model_dump()
