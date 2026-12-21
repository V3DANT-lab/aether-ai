import { useEffect, useState } from 'react';
import StatusBar from './StatusBar.jsx';
import DiagnosticsPanel from './DiagnosticsPanel.jsx';
import ConversationPanel from './ConversationPanel.jsx';
import ControlBar from './ControlBar.jsx';
import WisdomCore from './WisdomCore.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import BootOverlay from './BootOverlay.jsx';
import { useAssistantContext } from '../context/AssistantContext.jsx';

function NoticeToast() {
  const { notice, setNotice, replayIntro } = useAssistantContext();
  if (!notice) return null;
  return (
    <div className="pointer-events-auto absolute left-1/2 -translate-x-1/2 bottom-[132px] z-40 w-[560px] max-w-[90vw]">
      <div
        className={`hud-panel rounded p-3.5 text-[12.5px] leading-snug ${
          notice.kind === 'error' ? 'border-red-400/40 text-red-200' : 'text-blue-100'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="flex-1">{notice.text}</div>
          <button onClick={() => setNotice(null)} className="text-blue-300/60 hover:text-white" title="Dismiss">
            ✕
          </button>
        </div>
        {notice.kind === 'audio-blocked' ? (
          <button
            onClick={replayIntro}
            className="mt-2.5 rounded border border-cyan-300/60 bg-cyan-400/15 px-4 py-1.5 text-[12px] tracking-[0.15em] text-cyan-100 hover:bg-cyan-400/30"
          >
            PLAY HINDI INTRODUCTION
          </button>
        ) : null}
      </div>
    </div>
  );
}

function IntroCaption() {
  const { introCaption } = useAssistantContext();
  if (!introCaption) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[124px] z-30 w-[640px] max-w-[88vw] text-center">
      <div className="dev rounded border border-cyan-400/30 bg-black/50 px-5 py-3 text-[13.5px] leading-relaxed text-cyan-100 glow-text">
        {introCaption}
      </div>
    </div>
  );
}

export default function HUD() {
  const a = useAssistantContext();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // keep clock-driven panels cheap: re-render once a minute is handled inside StatusBar

  return (
    <div className="absolute inset-0 pointer-events-none">
      <StatusBar onOpenWisdom={() => a.setWisdomOpen(true)} />
      <DiagnosticsPanel />
      <ConversationPanel />
      <ControlBar onOpenSettings={() => setSettingsOpen(true)} />
      <NoticeToast />
      <IntroCaption />
      <WisdomCore />
      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <BootOverlay visible={a.phase === 'booting'} />
    </div>
  );
}
