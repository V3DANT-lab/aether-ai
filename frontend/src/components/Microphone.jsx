import { useAssistantContext } from '../context/AssistantContext.jsx';

function MicIcon({ active }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke={active ? '#19E3FF' : '#7fb6ff'} strokeWidth="1.6" fill={active ? 'rgba(25,227,255,0.25)' : 'none'} />
      <path d="M5 11a7 7 0 0 0 14 0" stroke={active ? '#19E3FF' : '#7fb6ff'} strokeWidth="1.6" />
      <line x1="12" y1="18" x2="12" y2="21" stroke={active ? '#19E3FF' : '#7fb6ff'} strokeWidth="1.6" />
      <line x1="8.5" y1="21" x2="15.5" y2="21" stroke={active ? '#19E3FF' : '#7fb6ff'} strokeWidth="1.6" />
    </svg>
  );
}

export default function Microphone() {
  const { toggleListening, listening, speechSupported, state } = useAssistantContext();
  const busy = state === 'speaking' || state === 'thinking';

  return (
    <button
      onClick={toggleListening}
      disabled={busy}
      title={
        !speechSupported
          ? 'Speech recognition is not supported in this browser — use Chrome or Edge'
          : listening
            ? 'Stop listening'
            : 'Start voice input'
      }
      className={`relative w-[64px] h-[64px] rounded-full flex items-center justify-center transition-all duration-300 ${
        listening ? 'mic-pulse bg-cyan-400/20 border-2 border-cyan-300 glow-box' : 'bg-blue-600/15 border border-blue-400/40 hover:border-cyan-300/70'
      } ${busy ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      <MicIcon active={listening} />
    </button>
  );
}
