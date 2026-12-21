import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useAssistantContext } from '../context/AssistantContext.jsx';
import { audioEngine } from '../services/audioEngine.js';

// Small canvas waveform driven by the real TTS audio analyser.
function Waveform() {
  const ref = useRef(null);
  useEffect(() => {
    let raf;
    const data = new Uint8Array(64);
    const draw = () => {
      const c = ref.current;
      if (c) {
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        audioEngine.getByteFrequency(data);
        const bars = 28;
        const bw = c.width / bars;
        for (let i = 0; i < bars; i++) {
          const v = audioEngine.playing ? (data[i * 2] || 0) / 255 : 0.02;
          const h = Math.max(1, v * c.height);
          ctx.fillStyle = `rgba(25,227,255,${0.25 + v * 0.75})`;
          ctx.fillRect(i * bw + 1, c.height - h, bw - 2, h);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={220} height={40} className="w-full" />;
}

function Row({ label, value, ok }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-blue-500/10 last:border-0">
      <span className="text-[11px] tracking-[0.14em] text-blue-300/70 uppercase">{label}</span>
      <span className={`text-[12px] tracking-wide ${ok === undefined ? 'text-blue-100' : ok ? 'text-emerald-300' : 'text-red-300'}`}>
        {value}
      </span>
    </div>
  );
}

export default function DiagnosticsPanel() {
  const { apiStatus, fps, quality, lang, backendOnline, wsConnected, state, messages, speechSupported } =
    useAssistantContext();

  const langNames = { 'en-IN': 'English', 'hi-IN': 'Hindi', 'mr-IN': 'Marathi' };

  const activity = messages.slice(-5).reverse();

  return (
    <motion.aside
      initial={{ x: -60, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.7, delay: 0.2, ease: 'easeOut' }}
      className="pointer-events-auto hud-panel hud-scan absolute left-4 top-20 z-10 w-[248px] rounded-md p-3.5"
    >
      <div className="scanline" />
      <div className="font-display text-[11px] tracking-[0.25em] text-cyan-300/90 mb-2">
        SYSTEM DIAGNOSTICS
      </div>

      <Row label="AI Provider" value={apiStatus?.ai_provider?.configured ? 'GROQ · READY' : 'NOT CONFIGURED'} ok={!!apiStatus?.ai_provider?.configured} />
      <Row label="Voice Engine" value={apiStatus?.voice_provider?.configured ? 'ELEVENLABS' : 'BROWSER FALLBACK'} ok={!!apiStatus?.voice_provider?.configured} />
      <Row label="Backend" value={backendOnline ? 'ONLINE' : 'OFFLINE'} ok={backendOnline} />
      <Row label="WebSocket" value={wsConnected ? 'CONNECTED' : 'DISCONNECTED'} ok={wsConnected} />
      <Row label="Speech Input" value={speechSupported ? 'AVAILABLE' : 'UNSUPPORTED'} ok={speechSupported} />
      <Row label="Language" value={langNames[lang] || lang} />
      <Row label="Perf. Mode" value={quality === 'high' ? 'HIGH QUALITY' : 'LOW POWER'} />
      <Row label="FPS" value={String(fps)} ok={fps === 0 ? undefined : fps >= 25} />

      <div className="mt-3 pt-2 border-t border-blue-500/15">
        <div className="text-[10px] tracking-[0.2em] text-blue-300/60 mb-1">AUDIO SPECTRUM</div>
        <Waveform />
      </div>

      <div className="mt-2 pt-2 border-t border-blue-500/15">
        <div className="text-[10px] tracking-[0.2em] text-blue-300/60 mb-1.5">ASSISTANT ACTIVITY</div>
        <div className="space-y-1 max-h-[92px] overflow-hidden">
          {activity.length === 0 ? (
            <div className="text-[11px] text-blue-300/40">Awaiting interaction…</div>
          ) : (
            activity.map((m) => (
              <div key={m.id} className="text-[11px] truncate">
                <span className={m.role === 'user' ? 'text-blue-300' : m.role === 'system' ? 'text-cyan-300' : 'text-emerald-300'}>
                  {m.role === 'user' ? '› YOU' : m.role === 'system' ? '› SYS' : '› AETHER'}
                </span>{' '}
                <span className="text-blue-100/70">{m.text}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </motion.aside>
  );
}
