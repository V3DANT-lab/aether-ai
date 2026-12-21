import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAssistantContext } from '../context/AssistantContext.jsx';

export function AetherLogo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <polygon
        points="24,3 43,14 43,34 24,45 5,34 5,14"
        stroke="#19E3FF"
        strokeWidth="1.6"
        fill="rgba(10,108,255,0.10)"
      />
      <polygon points="24,10 37,18 37,30 24,38 11,30 11,18" stroke="#0A6CFF" strokeWidth="1.2" fill="none" />
      <circle cx="24" cy="24" r="4.5" fill="#19E3FF" />
      <circle cx="24" cy="24" r="8.5" stroke="#19E3FF" strokeWidth="0.8" fill="none" opacity="0.7" />
    </svg>
  );
}

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(iv);
  }, []);
  const date = now.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short' });
  const time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <div className="text-right hidden sm:block">
      <div className="font-display text-[13px] tracking-widest text-white/90">{time}</div>
      <div className="text-[10px] tracking-[0.2em] text-blue-300/60 uppercase">{date}</div>
    </div>
  );
}

export default function StatusBar({ onOpenWisdom }) {
  const { backendOnline, wsConnected, state } = useAssistantContext();
  const online = backendOnline;

  return (
    <motion.header
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
      className="pointer-events-auto absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 py-2.5"
    >
      {/* logo */}
      <div className="flex items-center gap-3">
        <AetherLogo />
        <div>
          <div className="font-display font-bold text-[17px] tracking-[0.22em] text-white glow-text">
            AETHER <span className="text-aether-cyan">AI</span>
          </div>
          <div className="text-[10px] tracking-[0.3em] text-blue-300/60">NEURAL VOICE INTERFACE</div>
        </div>
      </div>

      {/* current state */}
      <div className="hidden md:flex items-center gap-2">
        <span
          className={`inline-block w-2 h-2 rounded-full ${state === 'error' ? 'bg-red-400' : 'bg-cyan-300 live-dot'}`}
          style={{ boxShadow: state === 'error' ? '0 0 8px #f87171' : '0 0 8px #19E3FF' }}
        />
        <span className="text-[11px] tracking-[0.2em] text-cyan-200/80 uppercase">{state} · v1.0</span>
      </div>

      {/* clock + wisdom + connection */}
      <div className="flex items-center gap-4">
        <Clock />
        <button
          onClick={onOpenWisdom}
          className="hud-panel rounded px-3 py-1.5 text-[11px] tracking-[0.15em] text-cyan-200 hover:text-white hover:border-cyan-300/60 transition-colors"
        >
          WISDOM CORE
        </button>
        <div
          className="hud-panel rounded px-3 py-1.5 flex items-center gap-2"
          title={`Backend: ${online ? 'online' : 'offline'} · WebSocket: ${wsConnected ? 'connected' : 'disconnected'}`}
        >
          <span
            className={`inline-block w-2 h-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-red-400'}`}
            style={{ boxShadow: online ? '0 0 8px #34d399' : '0 0 8px #f87171' }}
          />
          <span className="text-[11px] tracking-[0.18em] text-blue-200/90">
            {online ? 'LINK OK' : 'OFFLINE'}
          </span>
        </div>
      </div>
    </motion.header>
  );
}
