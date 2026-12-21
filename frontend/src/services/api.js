// HTTP client for the AETHER AI FastAPI backend.
// Uses relative URLs (proxied by Vite in dev/preview) unless VITE_API_URL is set.
const BASE = import.meta.env.VITE_API_URL || '';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code || `HTTP ${status}`);
    this.status = status;
    this.code = code || 'HTTP_ERROR';
    this.message = message || code || `HTTP ${status}`;
  }
}

async function request(path, { method = 'GET', body, timeout = 20000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new ApiError(0, 'TIMEOUT', 'The backend took too long to respond.');
    }
    throw new ApiError(0, 'BACKEND_UNREACHABLE', 'Cannot reach the AETHER AI backend. Is it running?');
  }
  clearTimeout(timer);

  if (!res.ok) {
    let detail = null;
    try {
      const json = await res.json();
      detail = json.detail || json;
    } catch {
      /* non-JSON error body */
    }
    if (detail && typeof detail === 'object') {
      throw new ApiError(res.status, detail.code, detail.message);
    }
    throw new ApiError(res.status, 'HTTP_ERROR', typeof detail === 'string' ? detail : `HTTP ${res.status}`);
  }
  return res;
}

export const api = {
  async health() {
    return (await request('/health', { timeout: 6000 })).json();
  },
  async status() {
    return (await request('/api/status', { timeout: 8000 })).json();
  },
  async chat(text, language, sessionId) {
    const res = await request('/api/chat', {
      method: 'POST',
      body: { text, language, session_id: sessionId },
      timeout: 45000,
    });
    return res.json();
  },
  async command(text, language, sessionId) {
    const res = await request('/api/command', {
      method: 'POST',
      body: { text, language, session_id: sessionId },
      timeout: 45000,
    });
    return res.json();
  },
  /** Returns a Blob (audio/mpeg) ready for URL.createObjectURL. */
  async tts(text, language) {
    const res = await request('/api/tts', {
      method: 'POST',
      body: { text, language },
      timeout: 60000,
    });
    return res.blob();
  },
};
