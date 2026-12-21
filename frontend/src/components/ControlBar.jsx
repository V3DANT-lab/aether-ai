import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAssistantContext } from '../context/AssistantContext.jsx';
import { LANGUAGES } from '../data/gitaVerses.js';
import Microphone from './Microphone.jsx';

function IconBtn({ onClick, title, active, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-9 h-9 rounded flex items-center justify-center border transition-colors ${
        active
          ? 'border-cyan-300/70 bg-cyan-400/15 text-cyan-200'
          : 'border-blue-400/30 bg-blue-600/10 text-blue-200/80 hover:border-cyan-300/60 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

export function SpeakerIcon({ off }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4z" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.3" />
      {off ? (
        <path d="M16 9l5 6M21 9l-5 6" stroke="#f87171" strokeWidth="1.6" />
      ) : (
        <>
          <path d="M16 9a4 4 0 0 1 0 6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M18.5 7a7 7 0 0 1 0 10" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
        </>
      )}
    </svg>
  );
}

export default function ControlBar({ onOpenSettings }) {
  const {
    sendText,
    stopSpeaking,
    settings,
    updateSettings,
    setLanguage,
    lang,
    interim,
    speechSupported,
    state,
  } = useAssistantContext();
  const [text, setText] = useState('');

  const submit = (e) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t || state === 'speaking') return;
    setText('');
    sendText(t);
  };

  return (
    <motion.footer
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, delay: 0.3, ease: 'easeOut' }}
      className="pointer-events-auto absolute bottom-0 left-0 right-0 z-20 px-6 pb-4"
    >
      <div className="hud-panel rounded-lg px-5 py-3 flex items-center gap-4 max-w-[1180px] mx-auto">
        {/* mic */}
        <Microphone />

        {/* text input */}
        <form onSubmit={submit} className="flex-1 flex items-center gap-2">
          <div className="flex-1 relative">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                interim
                  ? interim
                  : 'Type a message, or press the microphone to speak…'
              }
              className="w-full rounded border border-blue-400/30 bg-[#020b1c]/80 px-3.5 py-2.5 text-[14px] text-blue-50 placeholder:text-blue-300/40 focus:border-cyan-300/70 transition-colors"
            />
          </div>
          <button
            type="submit"
            title="Send message"
            className="w-10 h-10 rounded flex items-center justify-center border border-cyan-300/50 bg-cyan-400/15 text-cyan-200 hover:bg-cyan-400/30 hover:text-white transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 12l18-8-6 8 6 8-18-8z" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.25" />
            </svg>
          </button>
        </form>

        {/* stop speaking */}
        <IconBtn onClick={stopSpeaking} title="Stop speaking" active={state === 'speaking'}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />
          </svg>
        </IconBtn>

        {/* voice output toggle */}
        <IconBtn
          onClick={() => updateSettings({ voiceOutput: !settings.voiceOutput })}
          title={settings.voiceOutput ? 'Voice output: ON' : 'Voice output: OFF'}
          active={settings.voiceOutput}
        >
          <SpeakerIcon off={!settings.voiceOutput} />
        </IconBtn>

        {/* volume */}
        <div className="hidden lg:flex items-center gap-2" title="Voice volume (application only — never changes the system volume)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="text-blue-300/70" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9H4z" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={settings.volume}
            onChange={(e) => updateSettings({ volume: parseFloat(e.target.value) })}
            className="w-[90px]"
          />
        </div>

        {/* language selector */}
        <div className="flex items-center rounded border border-blue-400/30 overflow-hidden" title="Assistant language">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => setLanguage(l.code)}
              className={`px-2.5 py-1.5 text-[12px] transition-colors ${
                lang === l.code ? 'bg-cyan-400/25 text-white' : 'text-blue-300/70 hover:text-white'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>

        {/* settings */}
        <IconBtn onClick={onOpenSettings} title="Settings" active={false}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M12 2.8l1.2 2.6 2.8-.6 .6 2.8 2.6 1.2-1.2 2.6 1.2 2.6-2.6 1.2-.6 2.8-2.8-.6L12 21.2l-1.2-2.6-2.8.6-.6-2.8-2.6-1.2 1.2-2.6-1.2-2.6 2.6-1.2 .6-2.8 2.8.6L12 2.8z"
              stroke="currentColor"
              strokeWidth="1.1"
              fill="none"
            />
          </svg>
        </IconBtn>
      </div>
      {!speechSupported ? (
        <div className="text-center text-[10px] tracking-[0.15em] text-amber-300/70 mt-1.5">
          SPEECH RECOGNITION UNAVAILABLE IN THIS BROWSER — USE CHROME / EDGE, OR TYPE YOUR QUESTION
        </div>
      ) : null}
    </motion.footer>
  );
}
