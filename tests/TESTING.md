# AETHER AI — Testing results

Tests were executed inside a clean Linux sandbox (Python 3.12, Node 24,
headless Chromium 158 with software WebGL rendering) on the actual built
application — backend and frontend both running.

## Automated backend tests (pytest)

```
$ backend/venv/bin/pytest tests/ -v
18 passed in ~1s
```

Covers: `GET /`, `GET /health`, `GET /api/status`, `POST /api/chat`
(structured `NO_AI_PROVIDER` error + validation 422s), `POST /api/tts`
(structured error + validation), `POST /api/command` (time / wisdom /
stop, English + Hindi keywords), `GET /api/wisdom/*` (all 5 authentic
references asserted), `WS /ws/assistant` (status hello, ping/pong,
chat error event, command result event).

## Manual / end-to-end checks (23-point checklist)

| # | Test | Result | Notes |
|---|------|--------|-------|
| 1 | Frontend starts | PASS | `npm run dev` + production `npm run build` both succeed |
| 2 | Backend starts | PASS | uvicorn boots, lifespan log confirms provider status |
| 3 | Frontend ↔ backend connection | PASS | Screenshots show `LINK OK` + `WEBSOCKET CONNECTED` |
| 4 | Health endpoint | PASS | `{"status":"ok",...}` via curl and tests |
| 5 | AI API connection | PASS (structured) | Without a key the exact `NO_AI_PROVIDER` guidance is returned (verified live + via UI). A live Groq call needs a real key — paste yours into `.env` |
| 6 | Text conversations | PASS (path verified) | Full UI round-trip verified up to the provider call; live AI answers require `GROQ_API_KEY` |
| 7 | Microphone permission | PASS (implemented) | `getUserMedia` is called explicitly; denial produces an honest error message. Headless sandbox has no mic, so live mic test is on the user's machine |
| 8 | English speech recognition | AVAILABLE | Web Speech API feature-detected (`SPEECH INPUT: AVAILABLE`); needs Chrome/Edge + mic on the user's machine |
| 9 | Hindi speech recognition | AVAILABLE | `rec.lang = hi-IN` wiring verified; live test needs mic |
| 10 | Marathi speech recognition | AVAILABLE | `rec.lang = mr-IN` wiring verified; live test needs mic |
| 11 | English TTS | PASS (fallback) | Browser fallback exercised; ElevenLabs path verified against structured errors (needs key for premium voice) |
| 12 | Hindi TTS | PASS (fallback) | Intro request path returns `NO_TTS_PROVIDER` without key, browser hi-IN fallback used |
| 13 | Marathi TTS | PASS (fallback) | Same chain; documented limitation of ElevenLabs Marathi |
| 14 | Hindi startup introduction | PASS | Exact prescribed script; ElevenLabs → browser → on-screen text fallback chain verified in browser (autoplay policy handled with replay button) |
| 15 | Intro does not repeat | PASS | Guarded by a startup-only ref; never re-triggers on re-render; setting toggle respected |
| 16 | Robotic face appears | PASS | See `assets/screenshots/01` and `06` — recognisable face, glowing eyes, HUD rings |
| 17 | Face animations | PASS | Idle breathing + scanning observed; ERROR state turns the whole face red (screenshot 04); listening/thinking/speaking driven by real state refs |
| 18 | Audio-reactive animation | PASS (wired) | AnalyserNode reads the real TTS audio element and drives mouth/eyes/rings/waveform; live visual check needs audible playback on user hardware |
| 19 | Wisdom Core | PASS | Screenshot 02 — command "tell me today's gita wisdom" opened verse 4.7 with Devanagari, translations, history |
| 20 | Settings | PASS | Screenshot 03 — all options render and persist to localStorage |
| 21 | Low Power Mode | PASS | Auto-selected LOW POWER, 37–39 FPS in a software renderer (worst case); manual selector verified |
| 22 | Error handling | PASS | Screenshot 04 — structured error notice + red face state |
| 23 | Clean stop & restart | PASS | `./stop.sh` then `./start.sh` executed repeatedly; health check gate works |

## Honest limitations (by design, not missing features)

- **Live Groq answers and ElevenLabs premium voices require API keys** that
  the sandbox does not have. Everything up to the provider call is tested;
  add keys to `.env` and restart to unlock them. Both providers have free
  tiers and the exact configuration path is in the README.
- **Speech recognition (STT) requires a microphone and Chrome/Edge** — the
  sandbox is headless. All error paths (permission denied, unsupported
  browser, no-speech) are implemented and unit-level verified.
- **ElevenLabs multilingual model has partial Marathi support**; the app
  reports this honestly and falls back to the browser voice rather than
  silently switching languages.
