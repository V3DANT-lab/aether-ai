import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useAssistantContext } from '../context/AssistantContext.jsx';

const STATE_COLORS = {
  booting: 'text-blue-300/60',
  idle: 'text-blue-200/80',
  listening: 'text-cyan-300',
  thinking: 'text-amber-200/90',
  speaking: 'text-emerald-200/90',
  error: 'text-red-300',
};

export default function ConversationPanel() {
  const { messages, interim, listening, state, clearConversation } = useAssistantContext();
  const bottomRef = useRef(null);
  const lastAi = [...messages].reverse().find((m) => m.role === 'ai');

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, interim]);

  return (
    <motion.aside
      initial={{ x: 60, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.7, delay: 0.2, ease: 'easeOut' }}
      className="pointer-events-auto hud-panel hud-scan absolute right-4 top-20 bottom-[168px] z-10 flex w-[330px] flex-col rounded-md p-3.5"
    >
      <div className="scanline" />
      <div className="flex items-center justify-between mb-2">
        <div className="font-display text-[11px] tracking-[0.25em] text-cyan-300/90">
          CONVERSATION LOG
        </div>
        <button
          onClick={clearConversation}
          className="text-[10px] tracking-[0.15em] text-blue-300/60 hover:text-red-300 transition-colors"
          title="Clear conversation"
        >
          CLEAR
        </button>
      </div>

      {/* latest AI response highlight */}
      {lastAi ? (
        <div className="mb-2.5 rounded border border-cyan-400/25 bg-cyan-500/5 p-2.5">
          <div className="text-[9px] tracking-[0.25em] text-cyan-300/70 mb-1">LATEST AI RESPONSE</div>
          <div className="text-[13px] leading-snug text-white/90 max-h-[92px] overflow-y-auto thin-scroll whitespace-pre-wrap">
            {lastAi.text}
          </div>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto thin-scroll pr-1 space-y-2">
        {messages.length === 0 ? (
          <div className="text-[12px] text-blue-300/40 leading-relaxed">
            Conversation history is empty. Press the microphone or type a message to begin.
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded px-2.5 py-1.5 text-[12.5px] leading-snug border ${
                  m.role === 'user'
                    ? 'bg-blue-600/15 border-blue-400/30 text-blue-100'
                    : m.role === 'system'
                      ? 'bg-cyan-500/10 border-cyan-400/25 text-cyan-200 text-[11px]'
                      : 'bg-blue-500/8 border-cyan-400/20 text-blue-50'
                }`}
              >
                <div className="text-[9px] tracking-[0.2em] opacity-60 mb-0.5">
                  {m.role === 'user' ? 'YOU' : m.role === 'system' ? 'SYSTEM' : 'AETHER'}
                </div>
                <div className="whitespace-pre-wrap break-words">{m.text}</div>
              </div>
            </div>
          ))
        )}
        {interim ? (
          <div className="flex justify-end">
            <div className="max-w-[85%] rounded px-2.5 py-1.5 text-[12.5px] border border-cyan-300/40 bg-cyan-400/10 text-cyan-100 italic">
              {interim}…
            </div>
          </div>
        ) : null}
        {listening ? (
          <div className="text-[10px] tracking-[0.2em] text-cyan-300/70 live-dot">● LISTENING…</div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      <div className={`pt-2 text-[10px] tracking-[0.2em] ${STATE_COLORS[state]} uppercase border-t border-blue-500/10 mt-2`}>
        assistant state: {state}
      </div>
    </motion.aside>
  );
}
