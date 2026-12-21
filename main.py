"""Vercel entrypoint — exposes the FastAPI app and serves the built frontend.

The real application lives in backend/app; this file only makes it importable
from the repo root (where Vercel looks for Python entrypoints) and mounts the
pre-built React bundle (frontend/dist) for static serving.
"""
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, "backend"))

from app.main import app  # noqa: E402  FastAPI instance

DIST_DIR = os.path.join(ROOT, "frontend", "dist")

# Serve the built React frontend. Vercel's FastAPI preset promotes
# frontend/dist to the CDN via app.frontend(); on plain FastAPI we fall back
# to a StaticFiles mount. "/" itself is rewritten to /index.html in
# vercel.json, so the API's JSON root route can stay untouched.
if hasattr(app, "frontend"):
    app.frontend("/", directory="frontend/dist")
else:
    from fastapi.staticfiles import StaticFiles

    app.mount("/", StaticFiles(directory=DIST_DIR, html=True), name="frontend")
