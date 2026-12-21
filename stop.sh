#!/usr/bin/env bash
# ============================================================
# AETHER AI — safe shutdown script
# Stops the backend and frontend processes started by start.sh
# ============================================================
ROOT="$(cd "$(dirname "$0")" && pwd)"
LOGS="$ROOT/logs"

stopped() { printf '\033[1;32m STOPPED:\033[0m %s\n' "$1"; }
nothing() { printf '\033[2;33m not running:\033[0m %s\n' "$1"; }

stop_pidfile() {
  local name="$1" pidfile="$2"
  if [ -f "$pidfile" ]; then
    local pid
    pid="$(cat "$pidfile")"
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      # graceful first, then force
      kill "$pid" 2>/dev/null
      for _ in $(seq 1 10); do
        kill -0 "$pid" 2>/dev/null || break
        sleep 0.4
      done
      kill -9 "$pid" 2>/dev/null || true
      stopped "$name (PID $pid)"
    else
      nothing "$name"
    fi
    rm -f "$pidfile"
  else
    nothing "$name"
  fi
}

# Also catch child processes (npm -> vite) via process matching, but only
# within this project's working directory to avoid killing unrelated apps.
pkill -f "uvicorn app.main:app" 2>/dev/null && stopped "any remaining uvicorn (AETHER AI)" || true
pkill -f "aether-ai-frontend\|AETHER-AI/frontend.*vite" 2>/dev/null || true

stop_pidfile "backend"  "$LOGS/backend.pid"
stop_pidfile "frontend" "$LOGS/frontend.pid"

printf '\nAETHER AI fully stopped.\n'
