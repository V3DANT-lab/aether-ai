import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../services/api';
import { audioEngine } from '../services/audioEngine';
import {
  loadSettings,
  saveSettings,
  loadHistory,
  saveHistory,
  clearHistory,
  getSessionId,
} from '../services/storage';
import { INTRO_TEXT_HI } from '../data/gitaVerses';
import { useSpeechRecognition } from './useSpeechRecognition';

const WS_PATH = '/ws/assistant';

function wsUrl() {
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (base) return base.replace(/^http/, 'ws') + WS_PATH;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}${WS_PATH}`;
}

// client-side pre-check: short utterances that look like commands go through
// POST /api/command first (which falls back to real AI chat itself)
const CMD_RE = /\b(gita|geeta|wisdom|shloka|slok|stop|silence|clear|reset|time)\b|गीता|श्लोक|ज्ञान|समय|रुको|थांब/i;

let uid = 0;
const nextId = () => `m${++uid}`;

export function useAssistant() {
  // ---------------- settings ----------------
  const [settings, setSettings] = useState(loadSettings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const updateSettings = useCallback((patch) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  // ---------------- core state ----------------
  const [phase, setPhase] = useState('booting'); // booting -> ready
  const [state, setStateRaw] = useState('booting');
  const stateRef = useRef('booting');
  const setState = useCallback((s) => {
    stateRef.current = s;
    setStateRaw(s);
  }, []);

  const [messages, setMessages] = useState(loadHistory);
  const [lang, setLangState] = useState(settings.language);
  const langRef = useRef(settings.language);
  langRef.current = lang;

  const [backendOnline, setBackendOnline] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [apiStatus, setApiStatus] = useState(null);
  const [notice, setNotice] = useState(null);
  const [fps, setFps] = useState(0);
  const [autoQuality, setAutoQuality] = useState('low');
  const [introDone, setIntroDone] = useState(false);
  const [introCaption, setIntroCaption] = useState(null);
  const [wisdomOpen, setWisdomOpen] = useState(false);
  const [wisdomVerse, setWisdomVerse] = useState(null);

  const wsRef = useRef(null);
  const sessionIdRef = useRef(getSessionId());
  const introRef = useRef(false);
  const unmountedRef = useRef(false);
  // stable ref the 3D face reads every frame (audioEngine has .level)
  const audioLevelRef = useRef(audioEngine);

  const addMessage = useCallback((role, text, language) => {
    const msg = { id: nextId(), role, text, ts: Date.now(), language: language || null };
    setMessages((m) => {
      const next = [...m, msg];
      saveHistory(next);
      return next;
    });
  }, []);

  // ---------------- error handling ----------------
  const handleApiError = useCallback(
    (err) => {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unexpected error. Please check the backend logs.';
      setNotice({ kind: 'error', text: message });
      setState('error');
      setTimeout(() => {
        if (stateRef.current === 'error') setState('idle');
      }, 3200);
    },
    [setState]
  );

  // ---------------- speech output ----------------
  const speak = useCallback(
    async (text, language = langRef.current) => {
      if (!settingsRef.current.voiceOutput) {
        setState('idle');
        return;
      }
      setState('speaking');
      // 1) ElevenLabs via backend
      try {
        const blob = await api.tts(text, language);
        const url = URL.createObjectURL(blob);
        try {
          audioEngine.ensureContext();
          await audioEngine.playBlobUrl(url, settingsRef.current.volume);
        } finally {
          URL.revokeObjectURL(url);
        }
        setState('idle');
        return;
      } catch {
        /* fall through to browser TTS */
      }
      // 2) browser Web Speech synthesis
      try {
        const r = await audioEngine.speakBrowser(text, language, settingsRef.current.volume, {
          voiceURI: settingsRef.current.preferredVoice,
        });
        if (r === 'no-voice') {
          setNotice({
            kind: 'info',
            text: `No installed TTS voice found for ${language}; the default browser voice was used.`,
          });
        }
        setState('idle');
        return;
      } catch (err) {
        setNotice({
          kind: 'error',
          text: 'Speech output is unavailable (no TTS provider configured and the browser voice failed). The response is shown as text.',
        });
        setState('idle');
      }
    },
    [setState]
  );

  const dispatchResponse = useCallback(
    (text, language) => {
      addMessage('ai', text, language);
      return speak(text, language);
    },
    [addMessage, speak]
  );

  const stopSpeaking = useCallback(() => {
    audioEngine.stop();
    setState('idle');
  }, [setState]);

  // ---------------- command results (REST + WS) ----------------
  const applyCommandResult = useCallback(
    async (res) => {
      if (!res || !res.handled) return false;
      if (res.action === 'wisdom' && res.data) {
        setWisdomVerse(res.data);
        setWisdomOpen(true);
      }
      if (res.action === 'stop_speaking') {
        stopSpeaking();
      }
      if (res.action === 'clear') {
        setMessages([]);
        clearHistory();
        audioEngine.stop();
        setState('idle');
        return true;
      }
      if (res.text) {
        await dispatchResponse(res.text, langRef.current);
      } else {
        setState('idle');
      }
      return true;
    },
    [dispatchResponse, stopSpeaking, setState]
  );

  // ---------------- send text ----------------
  const sendText = useCallback(
    async (text) => {
      const t = (text || '').trim();
      if (!t || stateRef.current === 'speaking') return;
      addMessage('user', t, langRef.current);
      setState('thinking');

      const ws = wsRef.current;
      const isCommand = CMD_RE.test(t);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: isCommand ? 'command' : 'chat',
            text: t,
            language: langRef.current,
            session_id: sessionIdRef.current,
          })
        );
        return; // response arrives via WS
      }

      // HTTP fallback (backend routes /api/command to chat itself)
      try {
        const res = await api.command(t, langRef.current, sessionIdRef.current);
        await applyCommandResult(res);
      } catch (err) {
        handleApiError(err);
      }
    },
    [addMessage, applyCommandResult, handleApiError, setState]
  );

  // ---------------- speech recognition ----------------
  const rec = useSpeechRecognition({
    lang,
    onFinal: (t) => {
      sendText(t);
    },
  });

  useEffect(() => {
    if (!rec.error) return;
    const map = {
      'permission-denied': 'Microphone permission denied. Enable it in your browser settings to use voice input.',
      unsupported:
        'Speech recognition is not supported in this browser. Use Chrome or Edge on desktop, or type your question below.',
      'no-microphone-api': 'This browser does not expose microphone access. Voice input is unavailable.',
      'not-allowed': 'Microphone access was blocked. Voice input is unavailable.',
      'no-speech': 'No speech detected. Tap the microphone and try again.',
      network: 'Speech recognition needs an internet connection.',
      'microphone-error': 'Microphone error. Check that a microphone is connected.',
    };
    setNotice({ kind: 'error', text: map[rec.error] || `Speech recognition error: ${rec.error}` });
    if (stateRef.current === 'listening') {
      setState('error');
      setTimeout(() => {
        if (stateRef.current === 'error') setState('idle');
      }, 2500);
    }
    rec.setError(null);
  }, [rec.error, setState]);

  const toggleListening = useCallback(() => {
    if (rec.listening) {
      rec.stop();
      setState('idle');
      return;
    }
    if (stateRef.current === 'speaking') stopSpeaking();
    setState('listening');
    rec.start().then((ok) => {
      if (!ok) setState('idle');
    });
  }, [rec, setState, stopSpeaking]);

  // ---------------- WebSocket ----------------
  useEffect(() => {
    let closed = false;
    let retry = 0;
    let timer = null;

    const connect = () => {
      if (closed) return;
      try {
        const ws = new WebSocket(wsUrl());
        wsRef.current = ws;
        ws.onopen = () => {
          retry = 0;
          setWsConnected(true);
        };
        ws.onmessage = (e) => {
          let msg;
          try {
            msg = JSON.parse(e.data);
          } catch {
            return;
          }
          if (msg.type === 'response') {
            dispatchResponse(msg.text, msg.language);
          } else if (msg.type === 'command_result') {
            applyCommandResult(msg);
          } else if (msg.type === 'wisdom') {
            setWisdomVerse(msg.verse);
            setWisdomOpen(true);
          } else if (msg.type === 'error') {
            setNotice({ kind: 'error', text: msg.message || 'Assistant error.' });
            setState('error');
            setTimeout(() => {
              if (stateRef.current === 'error') setState('idle');
            }, 3200);
          } else if (msg.type === 'status') {
            setWsConnected(true);
            setBackendOnline(true);
          }
        };
        ws.onclose = () => {
          setWsConnected(false);
          if (!closed) {
            retry = Math.min(retry + 1, 5);
            timer = setTimeout(connect, Math.min(1000 * 2 ** retry, 10000));
          }
        };
        ws.onerror = () => {
          try {
            ws.close();
          } catch {
            /* ignore */
          }
        };
      } catch {
        timer = setTimeout(connect, 5000);
      }
    };
    connect();
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      try {
        wsRef.current?.close();
      } catch {
        /* ignore */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------- backend health / status polling ----------------
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        await api.health();
        if (alive) setBackendOnline(true);
      } catch {
        if (alive) setBackendOnline(false);
      }
      try {
        const st = await api.status();
        if (alive) setApiStatus(st);
      } catch {
        /* backend offline — keep last status */
      }
    };
    poll();
    const iv = setInterval(poll, 10000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, []);

  // ---------------- boot phase + Hindi introduction ----------------
  useEffect(() => {
    const t = setTimeout(() => setPhase('ready'), 3600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== 'ready' || introRef.current) return;
    introRef.current = true;
    setIntroDone(true);
    if (!settingsRef.current.startupIntro || !settingsRef.current.voiceOutput) {
      setState('idle');
      return;
    }
    (async () => {
      setState('speaking');
      setIntroCaption(INTRO_TEXT_HI);
      let spoke = false;
      let blocked = false;
      // 1) ElevenLabs Hindi voice via backend
      try {
        const blob = await api.tts(INTRO_TEXT_HI, 'hi-IN');
        const url = URL.createObjectURL(blob);
        try {
          audioEngine.ensureContext();
          await audioEngine.playBlobUrl(url, settingsRef.current.volume);
        } finally {
          URL.revokeObjectURL(url);
        }
        spoke = true;
      } catch (err) {
        blocked = err?.name === 'NotAllowedError' || (err instanceof ApiError && err.status === 0);
      }
      // 2) browser Hindi voice fallback
      if (!spoke) {
        try {
          const r = await audioEngine.speakBrowser(INTRO_TEXT_HI, 'hi-IN', settingsRef.current.volume, {
            voiceURI: settingsRef.current.preferredVoice || undefined,
          });
          spoke = true;
          if (r === 'no-voice') {
            setNotice({
              kind: 'info',
              text: 'No Hindi voice is installed in this browser; the introduction used the default voice. Install a Hindi TTS voice or configure ElevenLabs for the best result.',
            });
          }
        } catch (err) {
          blocked = blocked || err?.message?.includes('NotAllowedError');
        }
      }
      setIntroCaption(null);
      // 3) honest fallback: show the introduction on screen + offer replay
      if (!spoke) {
        setNotice({
          kind: 'audio-blocked',
          text: blocked
            ? 'Audio was blocked by the browser autoplay policy. Click below to play the Hindi introduction.'
            : 'The Hindi introduction could not be played (no TTS provider configured and browser voice unavailable). It is shown here instead.',
        });
        setIntroCaption(INTRO_TEXT_HI);
        setTimeout(() => setIntroCaption(null), 15000);
      }
      setState('idle');
    })();
  }, [phase, setState]);

  // replay intro after a user gesture (autoplay policy recovery)
  const replayIntro = useCallback(async () => {
    setNotice(null);
    setIntroCaption(INTRO_TEXT_HI);
    setState('speaking');
    let spoke = false;
    try {
      const blob = await api.tts(INTRO_TEXT_HI, 'hi-IN');
      const url = URL.createObjectURL(blob);
      try {
        audioEngine.ensureContext();
        await audioEngine.playBlobUrl(url, settingsRef.current.volume);
      } finally {
        URL.revokeObjectURL(url);
      }
      spoke = true;
    } catch {
      try {
        await audioEngine.speakBrowser(INTRO_TEXT_HI, 'hi-IN', settingsRef.current.volume, {
          voiceURI: settingsRef.current.preferredVoice || undefined,
        });
        spoke = true;
      } catch {
        /* ignore */
      }
    }
    setIntroCaption(null);
    if (!spoke) {
      setNotice({ kind: 'error', text: 'Speech output failed. Check the backend .env and browser voice availability.' });
    }
    setState('idle');
  }, [setState]);

  // ---------------- misc actions ----------------
  const setLanguage = useCallback(
    (code) => {
      setLangState(code);
      updateSettings({ language: code });
      addMessage('system', `Language switched to ${code}.`, code);
    },
    [updateSettings, addMessage]
  );

  const clearConversation = useCallback(() => {
    setMessages([]);
    clearHistory();
    setNotice({ kind: 'info', text: 'Conversation history cleared.' });
  }, []);

  const askAboutVerse = useCallback(
    (verse, language = langRef.current) => {
      setWisdomOpen(false);
      const langName = language === 'hi-IN' ? 'Hindi' : language === 'mr-IN' ? 'Marathi' : 'English';
      sendText(`Explain the meaning of ${verse.reference} ("${verse.english}") in ${langName}, in simple words.`);
    },
    [sendText]
  );

  // effective particle quality
  const quality = settings.lowPower
    ? 'low'
    : settings.quality === 'auto'
      ? autoQuality
      : settings.quality;

  const onQualityEvent = useCallback(
    (kind) => {
      if (settingsRef.current.quality !== 'auto' || settingsRef.current.lowPower) return;
      if (kind === 'decline') setAutoQuality('low');
      if (kind === 'incline') setAutoQuality('high');
    },
    []
  );

  const intensity = settings.reducedMotion ? 0.3 : settings.animationIntensity;

  return {
    // state
    phase,
    state,
    stateRef,
    messages,
    lang,
    settings,
    quality,
    intensity,
    fps,
    backendOnline,
    wsConnected,
    apiStatus,
    notice,
    introDone,
    introCaption,
    wisdomOpen,
    wisdomVerse,
    setFps,
    audioLevelRef,
    speechSupported: rec.supported,
    listening: rec.listening,
    interim: rec.interim,
    // actions
    setNotice,
    updateSettings,
    setLanguage,
    sendText,
    toggleListening,
    stopSpeaking,
    clearConversation,
    setWisdomOpen,
    askAboutVerse,
    replayIntro,
    onQualityEvent,
    // audio
    audioEngine,
  };
}
