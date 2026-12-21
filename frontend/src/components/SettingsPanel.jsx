import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useAssistantContext } from '../context/AssistantContext.jsx';
import { LANGUAGES } from '../data/gitaVerses.js';

function Toggle({ checked, onChange, label, hint }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-blue-500/10">
      <div className="pr-4">
        <div className="text-[13px] text-blue-50">{label}</div>
        {hint ? <div className="text-[10.5px] text-blue-300/50">{hint}</div> : null}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 w-11 h-6 rounded-full transition-colors ${checked ? 'bg-cyan-400/60' : 'bg-blue-900/70'}`}
        role="switch"
        aria-checked={checked}
      >
        <span
          className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
        />
      </button>
    </div>
  );
}

export default function SettingsPanel({ open, onClose }) {
  const {
    settings,
    updateSettings,
    setLanguage,
    lang,
    apiStatus,
    clearConversation,
    quality,
    fps,
  } = useAssistantContext();

  // browser voice selection ("where supported" — Web Speech synthesis)
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (!open || !('speechSynthesis' in window)) return;
    const load = () => {
      const base = lang.split('-')[0];
      const matching = window.speechSynthesis.getVoices().filter((v) => (v.lang || '').startsWith(base));
      setVoices(matching.slice(0, 24));
    };
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    const t = setTimeout(load, 600); // voices load async in Chrome
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', load);
      clearTimeout(t);
    };
  }, [open, lang]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="hud-panel hud-scan relative w-[560px] max-w-[94vw] max-h-[86vh] overflow-y-auto thin-scroll rounded-lg p-6"
          >
            <div className="scanline" />
            <div className="flex items-center justify-between mb-4">
              <div className="font-display text-[14px] tracking-[0.3em] text-cyan-200 glow-text">SETTINGS</div>
              <button onClick={onClose} className="text-blue-300/60 hover:text-white tracking-widest" title="Close">
                ✕
              </button>
            </div>

            {/* language */}
            <div className="py-3 border-b border-blue-500/10">
              <div className="text-[13px] text-blue-50 mb-2">Language</div>
              <div className="flex gap-2">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => setLanguage(l.code)}
                    className={`rounded px-3 py-1.5 text-[12px] border transition-colors ${
                      lang === l.code
                        ? 'border-cyan-300/70 bg-cyan-400/20 text-white'
                        : 'border-blue-400/30 text-blue-200/80 hover:text-white'
                    }`}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
              <div className="text-[10.5px] text-blue-300/50 mt-1.5">
                Speech recognition, AI replies and speech output all follow this language — switching never restarts the app.
              </div>
            </div>

            {/* voice selection (browser voices, where supported) */}
            {voices.length > 0 ? (
              <div className="py-3 border-b border-blue-500/10">
                <div className="text-[13px] text-blue-50 mb-1.5">Voice (browser fallback)</div>
                <select
                  value={settings.preferredVoice || ''}
                  onChange={(e) => updateSettings({ preferredVoice: e.target.value })}
                  className="w-full rounded border border-blue-400/30 bg-[#020b1c] px-3 py-2 text-[13px] text-blue-50"
                >
                  <option value="">Automatic (best match)</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
                <div className="text-[10.5px] text-blue-300/50 mt-1">
                  Used when ElevenLabs is not configured. List shows voices for {lang}.
                </div>
              </div>
            ) : null}

            <Toggle
              checked={settings.voiceOutput}
              onChange={(v) => updateSettings({ voiceOutput: v })}
              label="Voice output"
              hint="Speak AI responses aloud (ElevenLabs, browser fallback)"
            />
            <Toggle
              checked={settings.startupIntro}
              onChange={(v) => updateSettings({ startupIntro: v })}
              label="Hindi startup introduction"
              hint="Play the AETHER AI introduction once on startup"
            />
            <Toggle
              checked={settings.lowPower}
              onChange={(v) => updateSettings({ lowPower: v })}
              label="Low Power Mode"
              hint="Force ~4,200 particles and minimal effects — recommended on old GPUs"
            />

            {/* particle quality */}
            <div className="py-3 border-b border-blue-500/10">
              <div className="text-[13px] text-blue-50 mb-1.5">Particle quality</div>
              <div className="flex gap-2">
                {[
                  { id: 'auto', label: 'AUTO' },
                  { id: 'low', label: 'LOW (~4K)' },
                  { id: 'high', label: 'HIGH (~18K)' },
                ].map((q) => (
                  <button
                    key={q.id}
                    onClick={() => updateSettings({ quality: q.id })}
                    className={`rounded px-3 py-1.5 text-[11px] tracking-[0.1em] border transition-colors ${
                      settings.quality === q.id
                        ? 'border-cyan-300/70 bg-cyan-400/20 text-white'
                        : 'border-blue-400/30 text-blue-200/80 hover:text-white'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <div className="text-[10.5px] text-blue-300/50 mt-1.5">
                Current mode: {quality === 'high' ? 'HIGH QUALITY' : 'LOW POWER'} · {fps} FPS
              </div>
            </div>

            {/* animation intensity */}
            <div className="py-3 border-b border-blue-500/10">
              <div className="flex justify-between text-[13px] text-blue-50 mb-1">
                <span>Animation intensity</span>
                <span className="text-cyan-300">{settings.animationIntensity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.4"
                max="1.5"
                step="0.1"
                value={settings.animationIntensity}
                onChange={(e) => updateSettings({ animationIntensity: parseFloat(e.target.value) })}
                className="w-full"
              />
            </div>

            <Toggle
              checked={settings.reducedMotion}
              onChange={(v) => updateSettings({ reducedMotion: v })}
              label="Reduced motion"
              hint="Minimise all animation for accessibility and battery saving"
            />

            {/* volume */}
            <div className="py-3 border-b border-blue-500/10">
              <div className="flex justify-between text-[13px] text-blue-50 mb-1">
                <span>Voice volume</span>
                <span className="text-cyan-300">{Math.round(settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.volume}
                onChange={(e) => updateSettings({ volume: parseFloat(e.target.value) })}
                className="w-full"
              />
              <div className="text-[10.5px] text-blue-300/50 mt-1">
                Application-level volume only — the operating system master volume is never modified. A compressor
                prevents audio clipping.
              </div>
            </div>

            {/* API status */}
            <div className="py-3 border-b border-blue-500/10">
              <div className="text-[13px] text-blue-50 mb-2">API connection status</div>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded border border-blue-400/25 p-2.5">
                  <div className="text-[9px] tracking-[0.2em] text-blue-300/60">AI (GROQ)</div>
                  <div className={apiStatus?.ai_provider?.configured ? 'text-emerald-300' : 'text-red-300'}>
                    {apiStatus?.ai_provider?.configured ? 'CONFIGURED' : 'NOT CONFIGURED'}
                  </div>
                </div>
                <div className="rounded border border-blue-400/25 p-2.5">
                  <div className="text-[9px] tracking-[0.2em] text-blue-300/60">TTS (ELEVENLABS)</div>
                  <div className={apiStatus?.voice_provider?.configured ? 'text-emerald-300' : 'text-amber-300'}>
                    {apiStatus?.voice_provider?.configured ? 'CONFIGURED' : 'BROWSER FALLBACK'}
                  </div>
                </div>
              </div>
              <div className="text-[10.5px] text-blue-300/50 mt-2">
                API keys are stored only in the backend <span className="text-cyan-300">.env</span> file — never in the
                browser or in localStorage.
              </div>
            </div>

            <button
              onClick={clearConversation}
              className="mt-4 w-full rounded border border-red-400/40 bg-red-500/10 py-2 text-[12px] tracking-[0.15em] text-red-300 hover:bg-red-500/25 hover:text-white transition-colors"
            >
              CLEAR CONVERSATION HISTORY
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
