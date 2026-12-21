#!/usr/bin/env bash
# ============================================================
# AETHER AI — one-command startup script (Linux)
# Checks dependencies, creates a Python venv, installs
# dependencies, then starts the backend and the frontend.
# ============================================================
set -u

ROOT="$(cd "$(dirname "$0")" && pwd)"
LOGS="$ROOT/logs"
mkdir -p "$LOGS"

bold() { printf '\033[1;36m%s\033[0m\n' "$1"; }
err()  { printf '\033[1;31mERROR:\033[0m %s\n' "$1"; }
ok()   { printf '\033[1;32m OK:\033[0m  %s\n' "$1"; }

bold "=========================================="
bold "  AETHER AI — starting"
bold "=========================================="

# ---------- 1. dependency checks ----------
if ! command -v python3 >/dev/null 2>&1; then
  err "python3 not found. Install Python 3.11+ first:  sudo apt install python3 python3-venv"
  exit 1
fi
ok "python3 found: $(python3 --version)"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  err "node/npm not found. Install Node.js 18+ first (https://nodejs.org) or:"
  err "  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs"
  exit 1
fi
ok "node found: $(node --version)"

# ---------- 2. python virtual environment ----------
if [ ! -d "$ROOT/backend/venv" ]; then
  bold "Creating Python virtual environment..."
  python3 -m venv "$ROOT/backend/venv" || { err "Failed to create venv (try: sudo apt install python3-venv)"; exit 1; }
fi
# shellcheck disable=SC1091
source "$ROOT/backend/venv/bin/activate"

bold "Installing backend dependencies (this may take a minute)..."
pip install --quiet --upgrade pip
pip install --quiet -r "$ROOT/backend/requirements.txt" || { err "pip install failed — check your internet connection"; exit 1; }
ok "Backend dependencies installed"

# ---------- 3. .env ----------
if [ ! -f "$ROOT/.env" ]; then
  cp "$ROOT/.env.example" "$ROOT/.env"
  err "No .env file found — one was created from .env.example."
  echo "  -> Add your Groq API key (and optionally ElevenLabs) to $ROOT/.env for full AI features."
  echo "     The app still starts without keys (browser voice fallback is used)."
fi

# ---------- 4. frontend dependencies ----------
if [ ! -d "$ROOT/frontend/node_modules" ]; then
  bold "Installing frontend dependencies (this may take a few minutes)..."
  (cd "$ROOT/frontend" && npm install --no-audit --no-fund) || { err "npm install failed"; exit 1; }
fi
ok "Frontend dependencies ready"

# ---------- 5. start backend ----------
bold "Starting FastAPI backend on http://localhost:8000 ..."
(
  cd "$ROOT/backend"
  nohup python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 > "$LOGS/backend.log" 2>&1 &
  echo $! > "$LOGS/backend.pid"
)

BACKEND_UP=0
for i in $(seq 1 30); do
  if curl -sf http://localhost:8000/health >/dev/null 2>&1; then BACKEND_UP=1; break; fi
  sleep 1
done
if [ "$BACKEND_UP" -eq 1 ]; then
  ok "Backend is healthy  (PID $(cat "$LOGS/backend.pid"))"
else
  err "Backend did not become healthy within 30s. Check logs/backend.log:"
  tail -n 20 "$LOGS/backend.log"
  exit 1
fi

# ---------- 6. start frontend ----------
bold "Starting frontend dev server on http://localhost:5173 ..."
(
  cd "$ROOT/frontend"
  nohup npm run dev -- --host 0.0.0.0 --port 5173 > "$LOGS/frontend.log" 2>&1 &
  echo $! > "$LOGS/frontend.pid"
)
sleep 3
if curl -sf http://localhost:5173 >/dev/null 2>&1; then
  ok "Frontend is running  (PID $(cat "$LOGS/frontend.pid"))"
else
  err "Frontend may still be starting — check logs/frontend.log"
fi

bold "=========================================="
ok  "AETHER AI is live!"
echo ""
echo "  Open the app :  http://localhost:5173"
echo "  API docs     :  http://localhost:8000/docs"
echo "  Backend log  :  logs/backend.log"
echo "  Frontend log :  logs/frontend.log"
echo ""
echo "  Stop everything with:  ./stop.sh"
bold "=========================================="
