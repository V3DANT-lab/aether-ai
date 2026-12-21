# AETHER AI — Futuristic 3D Particle Robotic Face Voice Assistant

AETHER AI is a complete, working, desktop-friendly AI voice assistant with a
large **electric-blue 3D robotic human face built from thousands of glowing
particles**, a futuristic HUD command-centre interface, real voice input /
output, a real AI backend and an authentic **Bhagavad Gita Wisdom Core**.

This is **not a UI mockup** — the backend is a real FastAPI server, the AI
brain is a real provider (Groq), the speech is real (ElevenLabs / browser
Web Speech), and the face is real 3D geometry (Three.js / React Three Fiber).

## 🎥 Demo Video

Watch a short demo of AETHER AI in action — the 3D particle robotic face,
the HUD command centre, real voice conversation, and the Bhagavad Gita
Wisdom Core — recorded from the running application:

<video controls src="demo_aether_ai.mp4" width="100%"></video>

<p><em>demo_aether_ai.mp4 (5.3 MB MP4, committed to this repo) — plays
directly on GitHub.</em></p>

---

## Screenshots

| | |
|---|---|
| ![Main interface — particle robotic face](assets/screenshots/01_idle_main.png) | ![Wisdom Core](assets/screenshots/02_wisdom_core.png) |
| ![Settings panel](assets/screenshots/03_settings.png) | ![Error state — face turns red, honest error shown](assets/screenshots/04_error_handling.png) |
| ![Boot sequence](assets/screenshots/05_boot_sequence.png) | ![Face formed, system online](assets/screenshots/06_forming_face.png) |

---

## Features

### 3D robotic particle face (the signature element)
- A recognisable **human face** — forehead, eyebrows, eyes, nose, cheeks,
  lips, chin and jawline — mapped onto an ellipsoid head, built from
  **~4,200 particles (Low Power) / ~18,000 particles (High Quality)**.
- Glowing robotic eyes, holographic scanning lines, connecting constellation
  lines (High Quality), circular HUD rings that pulse with the audio.
- GPU-side animations (no per-frame CPU particle work):
  1. Idle breathing, 2. subtle particle movement, 3. eye illumination,
  4. particle dispersion, 5. reformation (startup assembly),
  6. facial scanning, 7. listening animation, 8. thinking orbit,
  9. speaking animation, 10. **audio-reactive mouth/eyes driven by the real
  TTS audio** (Web Audio API `AnalyserNode`).
- Face state is driven by **real application events** — IDLE / LISTENING /
  THINKING / SPEAKING / ERROR (the face turns red on errors, see screenshot).
- **Two automatic quality levels** with FPS-based auto-selection (React
  Three Fiber `PerformanceMonitor`) plus a manual selector.

### Hindi startup introduction (mandatory, exact script)
On startup the assistant introduces itself in clear, confident **Hindi**
using the exact prescribed script, with ElevenLabs first and the browser
voice as fallback. If audio cannot play (e.g. browser autoplay policy), the
introduction is shown on screen with a replay button. It plays **once per
startup**, never on re-render, never activates the microphone, and respects
the "startup introduction" setting.

### Three languages — English / Hindi / Marathi
- Speech recognition (`en-IN`, `hi-IN`, `mr-IN`), AI replies and speech
  output all follow the selected language; switching never restarts the app.
- No silent language switching: if a TTS voice is unavailable you get an
  explicit notice and a browser fallback.

### AI brain — Groq
- Real chat with conversation memory (per session), configurable model,
  structured errors for missing keys / rate limits / timeouts / network.
- API keys live **only** in the backend `.env` — never in the frontend.

### Bhagavad Gita — WISDOM CORE
- Authentic verses only (2.47, 2.50, 6.5, 4.38, 4.7) with Sanskrit /
  English / Hindi, chapter & verse references, prev/next navigation,
  auto-rotation, copy button, wisdom history and "Ask AETHER AI".
- Voice commands: *"Tell me today's Gita wisdom"*, *"Explain Bhagavad Gita
  2.47"*, *"मुझे गीता का ज्ञान बताओ"* etc.

### HUD command centre
Top status bar (logo, date/time, connection), system diagnostics panel
(providers, WebSocket, FPS, performance mode, audio spectrum waveform),
conversation log, bottom control bar (microphone, text input, send, stop
speaking, voice output toggle, volume slider, language selector, settings).

### Performance — built for modest hardware
- Low Power Mode (~4,200 particles, reduced effects, reduced render
  resolution) is the default until the FPS monitor proves the machine can
  handle more.
- No real-time shadows, no heavy post-processing, additive-blended point
  sprites instead of bloom, `BufferGeometry` reuse, lazy-loaded Three.js
  chunk, throttled React re-renders, reduced-motion option.

---

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, JavaScript, Tailwind CSS, Framer Motion |
| 3D | Three.js, React Three Fiber, React Three Drei |
| Audio | Web Audio API (analyser + compressor), Browser Web Speech API |
| Backend | Python 3.11+, FastAPI, Uvicorn, WebSockets, Pydantic, HTTPX, python-dotenv |
| AI | Groq API (configurable, OpenAI-compatible base URL) |
| TTS | ElevenLabs API (configurable per language), browser speechSynthesis fallback |

---

## Architecture

```
Browser (React)                        FastAPI backend
┌─────────────────────────┐            ┌──────────────────────────┐
│  RoboticFace (R3F)      │            │  /api/chat    -> Groq    │
│  HUD panels             │  HTTP/WS   │  /api/tts     -> ElevenLabs
│  useAssistant hook      │ ─────────> │  /api/command (wisdom…)  │
│  Web Speech (STT)       │            │  /api/wisdom  (Gita)     │
│  Web Audio (TTS analys) │ <───────── │  /ws/assistant (realtime)│
└─────────────────────────┘            └──────────────────────────┘
```

- The frontend talks to the backend over **HTTP + a WebSocket** (`/ws/assistant`)
  carrying state events (`thinking` / `speaking` / `idle` / `error`),
  responses and errors. If the WebSocket is down it falls back to HTTP.
- The backend never exposes API keys; `/api/status` only reports booleans.
- No fake responses anywhere: when a provider is missing you get a
  structured, human-readable error (e.g. `NO_AI_PROVIDER`).

### Folder structure

```
AETHER-AI/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── RoboticFace.jsx      # 3D particle face (R3F + shaders)
│   │   │   ├── faceGeometry.js      # procedural face particle geometry
│   │   │   ├── faceShaders.js       # GPU animation shaders
│   │   │   ├── HUD.jsx              # layout / overlays
│   │   │   ├── StatusBar.jsx        # top bar
│   │   │   ├── DiagnosticsPanel.jsx # left panel + waveform
│   │   │   ├── ConversationPanel.jsx# right panel
│   │   │   ├── ControlBar.jsx       # bottom bar
│   │   │   ├── Microphone.jsx       # mic button
│   │   │   ├── WisdomCore.jsx       # Bhagavad Gita overlay
│   │   │   ├── SettingsPanel.jsx    # settings modal
│   │   │   └── BootOverlay.jsx      # startup sequence
│   │   ├── hooks/                   # useAssistant, useSpeechRecognition
│   │   ├── services/                # api, audioEngine, storage
│   │   ├── context/                 # AssistantContext
│   │   ├── data/                    # Gita verses, intro script
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entry
│   │   ├── config.py                # env-driven settings
│   │   ├── routes/                  # general, chat, tts, command, wisdom
│   │   ├── services/                # groq_client, tts_service, command_service, state
│   │   ├── models/schemas.py        # Pydantic models
│   │   ├── data/gita_verses.json    # authentic verses
│   │   └── websocket.py             # WS /ws/assistant
│   └── requirements.txt
├── assets/screenshots/              # real screenshots of the running app
├── scripts/
├── tests/                           # pytest suite + TESTING.md results
├── .env.example
├── .gitignore
├── start.sh                         # one-command startup
├── stop.sh                          # safe shutdown
└── README.md
```

---

## Installation (Linux, beginner-friendly)

### 1. Install the prerequisites (once)

```bash
# Python 3.11+ and venv support
sudo apt update
sudo apt install -y python3 python3-venv python3-pip

# Node.js 18+ (NodeSource example for Ubuntu/Debian)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

### 2. Get the project and configure API keys

```bash
cd AETHER-AI
cp .env.example .env
nano .env
```

Fill in:

- `GROQ_API_KEY` — **required for chat**. Free key: https://console.groq.com/keys
- `ELEVENLABS_API_KEY` — optional. Without it the assistant uses your
  browser's built-in voice. Key: https://elevenlabs.io → Profile → API Keys

> The app **starts and runs fine without any keys** — you will simply see
> structured "not configured" errors when you ask AI questions, and the
> browser voice will be used for speech.

### 3. Start everything

```bash
./start.sh
```

The script checks dependencies, creates a Python virtual environment
(`backend/venv`), installs backend + frontend dependencies, starts the
backend on **http://localhost:8000** and the frontend on
**http://localhost:5173**, and waits until the backend health check passes.

Then open **http://localhost:5173** in Chrome or Edge (speech recognition
needs a Chromium browser), allow the microphone when asked, and enjoy.

### 4. Stop everything

```bash
./stop.sh
```

### Manual setup (if you prefer doing it yourself)

```bash
# backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# frontend (second terminal)
cd frontend
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

---

## Testing

An automated pytest suite for the backend lives in `tests/`:

```bash
backend/venv/bin/pytest tests/ -v
```

**18 tests** cover health, status, chat/TTS validation and structured
errors, commands (time/wisdom/stop in English + Hindi), the Wisdom Core
data (all 5 authentic verse references) and the WebSocket protocol.
Real results are recorded in [`tests/TESTING.md`](tests/TESTING.md).

---

## Troubleshooting

| Problem | What to do |
|---|---|
| "No AI provider is configured" | Add `GROQ_API_KEY` to `.env`, restart with `./stop.sh && ./start.sh` |
| "The AI provider rejected the API key" | The key is wrong/expired — re-check it at console.groq.com |
| Speech recognition does nothing | Use Chrome/Edge (Firefox does not ship the Web Speech API). Check mic permission (padlock icon → Microphone → Allow) |
| No Hindi voice on startup | ElevenLabs not configured and no Hindi voice installed in the OS. Install a Hindi voice (e.g. `sudo apt install speech-dispatcher`) or add `ELEVENLABS_API_KEY` |
| Audio blocked at startup | Browsers block autoplay audio until you interact — click **PLAY HINDI INTRODUCTION** in the notice |
| Face is laggy | Keep **Low Power Mode** on (Settings), or reduce animation intensity / enable reduced motion |
| Port 8000/5173 already in use | `./stop.sh`, or change `PORT` in `.env` |
| Marathi TTS sounds wrong | ElevenLabs multilingual model has limited Marathi support; set `ELEVENLABS_VOICE_ID_MR` to a suitable voice, or rely on the browser fallback |

---

## Performance recommendations

- On integrated GPUs (e.g. AMD Radeon 2-core) keep **Low Power Mode** ON —
  it renders ~4,200 particles at reduced resolution and comfortably hits
  30+ FPS (measured 37–39 FPS even in the sandbox's software renderer).
- Enable **Reduced motion** for maximum battery savings.
- The app renders efficiently at any resolution; the layout targets
  1920×1080 but scales down cleanly.
- The heavy Three.js code is a **lazy-loaded chunk** — the first paint
  downloads only ~100 kB of core code.

---

## Privacy & security notes

- API keys are read **only** by the backend from `.env` and are never sent
  to the browser or stored in `localStorage`.
- Conversation history and UI preferences are stored locally in your
  browser only ("Clear conversation" removes them).
- The app never changes your operating system master volume; loudness is
  an app-level slider and a compressor prevents clipping.

---

## Uploading to GitHub

```bash
cd AETHER-AI
git init
git add .
git commit -m "AETHER AI — futuristic 3D particle robotic face voice assistant"
git branch -M main
git remote add origin https://github.com/<your-username>/aether-ai.git
git push -u origin main
```

`.gitignore` already excludes `.env`, `venv/`, `node_modules/`, `dist/`,
`logs/` and caches — **your API keys will never be committed**. Add your
Groq/ElevenLabs keys only on your machine (`.env`) and, if you deploy,
as environment secrets of your hosting provider.

## Reference projects studied (architecture inspiration only — original code)

- Three.js — https://github.com/mrdoob/three.js
- React Three Fiber — https://github.com/pmndrs/react-three-fiber
- Drei — https://github.com/pmndrs/drei
- FastAPI — https://github.com/fastapi/fastapi
- TalkingHead — https://github.com/met4citizen/TalkingHead
- Jarvis-style assistant — https://github.com/cam-hm/jarvis
