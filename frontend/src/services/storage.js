// Local (non-sensitive) preference persistence.
// API keys are NEVER stored here — they live only in the backend .env file.

const SETTINGS_KEY = 'aether.settings';
const HISTORY_KEY = 'aether.history';
const SESSION_KEY = 'aether.session';

export const DEFAULT_SETTINGS = {
  language: 'en-IN',
  voiceOutput: true,
  startupIntro: true,
  volume: 0.9,
  quality: 'auto', // 'auto' | 'low' | 'high'
  lowPower: false,
  animationIntensity: 1.0, // 0.4 .. 1.5
  reducedMotion: false,
  autoRotateWisdom: true,
  preferredVoice: '', // browser speechSynthesis voiceURI ('' = auto)
};

function safeParse(json, fallback) {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

export function loadSettings() {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
  const stored = safeParse(localStorage.getItem(SETTINGS_KEY) || '{}', {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable — settings stay in memory only */
  }
}

export function loadHistory() {
  if (typeof localStorage === 'undefined') return [];
  return safeParse(localStorage.getItem(HISTORY_KEY) || '[]', []).slice(-80);
}

export function saveHistory(messages) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-80)));
  } catch {
    /* ignore */
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
}

export function getSessionId() {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = 's-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 's-anon';
  }
}
