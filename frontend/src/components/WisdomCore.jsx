import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAssistantContext } from '../context/AssistantContext.jsx';
import { GITA_VERSES } from '../data/gitaVerses.js';

const TABS = [
  { id: 'all', label: 'ALL' },
  { id: 'sa', label: 'संस्कृत' },
  { id: 'en', label: 'ENGLISH' },
  { id: 'hi', label: 'हिंदी' },
];

function Mandala() {
  // subtle mandala-inspired geometry (pure SVG, no cost)
  return (
    <svg className="absolute inset-0 m-auto opacity-[0.12] pointer-events-none" width="480" height="480" viewBox="0 0 200 200" aria-hidden="true">
      {[30, 50, 70, 90].map((r, i) => (
        <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="#19E3FF" strokeWidth="0.4" strokeDasharray={i % 2 ? '4 6' : 'none'} />
      ))}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <line key={i} x1={100 + Math.cos(a) * 30} y1={100 + Math.sin(a) * 30} x2={100 + Math.cos(a) * 90} y2={100 + Math.sin(a) * 90} stroke="#0A6CFF" strokeWidth="0.35" />
        );
      })}
    </svg>
  );
}

export default function WisdomCore() {
  const { wisdomOpen, setWisdomOpen, wisdomVerse, askAboutVerse, lang, settings, updateSettings } =
    useAssistantContext();

  const [index, setIndex] = useState(() => Math.floor(Math.random() * GITA_VERSES.length));
  const [tab, setTab] = useState('all');
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState([]);

  const verse = wisdomVerse || GITA_VERSES[index];

  // wisdom history: remember every verse that has been displayed
  useEffect(() => {
    if (!wisdomOpen) return;
    setHistory((h) => {
      const entry = `${verse.reference}`;
      if (h[0]?.reference === verse.reference) return h;
      return [{ reference: verse.reference, ts: Date.now() }, ...h].slice(0, 8);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wisdomOpen, verse.reference]);

  // periodic rotation
  useEffect(() => {
    if (!wisdomOpen || !settings.autoRotateWisdom) return;
    const iv = setInterval(() => setIndex((i) => (i + 1) % GITA_VERSES.length), 45000);
    return () => clearInterval(iv);
  }, [wisdomOpen, settings.autoRotateWisdom]);

  const whenWisdomVerseChosen = useMemo(() => wisdomVerse != null, [wisdomVerse]);

  const goto = (dir) => {
    setWisdomVerse(null);
    setIndex((i) => (i + dir + GITA_VERSES.length) % GITA_VERSES.length);
  };

  const copyVerse = async () => {
    const text = `${verse.sanskrit}\n\n${verse.english}\n${verse.hindi}\n— ${verse.reference}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AnimatePresence>
      {wisdomOpen ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setWisdomOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.92, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 12, opacity: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="hud-panel hud-scan relative w-[720px] max-w-[94vw] max-h-[86vh] overflow-y-auto thin-scroll rounded-lg p-7"
            style={{ background: 'linear-gradient(165deg, rgba(3,10,30,0.97), rgba(1,6,18,0.96))' }}
          >
            <div className="scanline" />
            <Mandala />

            <div className="relative flex items-start justify-between mb-1">
              <div>
                <div className="font-display text-[15px] tracking-[0.3em] text-cyan-200 glow-text">
                  WISDOM CORE
                </div>
                <div className="text-[10px] tracking-[0.32em] text-blue-300/60 mt-0.5">
                  ANCIENT WISDOM • MODERN INTELLIGENCE
                </div>
              </div>
              <button
                onClick={() => setWisdomOpen(false)}
                className="text-blue-300/60 hover:text-white text-[13px] tracking-widest"
                title="Close"
              >
                ✕
              </button>
            </div>

            <div className="relative mt-4 rounded border border-cyan-400/25 bg-cyan-500/[0.04] p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-[11px] tracking-[0.2em] text-cyan-300/90 font-display">
                  {verse.reference}
                </div>
                <div className="text-[10px] text-blue-300/50">
                  CHAPTER {verse.chapter} · VERSE {verse.verse}
                </div>
              </div>

              <div
                className="dev text-[21px] leading-relaxed text-aether-cyan glow-text whitespace-pre-line mb-4"
                style={{ textShadow: '0 0 14px rgba(25,227,255,0.55)' }}
              >
                {verse.sanskrit}
              </div>

              <div className="space-y-2.5">
                <div>
                  <div className="text-[9px] tracking-[0.25em] text-blue-300/50 mb-0.5">ENGLISH</div>
                  <div className="text-[13.5px] text-white/90 leading-snug">{verse.english}</div>
                </div>
                <div>
                  <div className="text-[9px] tracking-[0.25em] text-blue-300/50 mb-0.5">हिंदी</div>
                  <div className="dev text-[13.5px] text-blue-100/90 leading-snug">{verse.hindi}</div>
                </div>
              </div>
            </div>

            {/* controls */}
            <div className="relative mt-4 flex flex-wrap items-center gap-2">
              <button onClick={() => goto(-1)} className="hud-panel rounded px-3 py-1.5 text-[11px] tracking-[0.15em] text-blue-200 hover:text-white">
                ← PREV
              </button>
              <button onClick={() => goto(1)} className="hud-panel rounded px-3 py-1.5 text-[11px] tracking-[0.15em] text-blue-200 hover:text-white">
                NEXT →
              </button>
              <button onClick={copyVerse} className="hud-panel rounded px-3 py-1.5 text-[11px] tracking-[0.15em] text-blue-200 hover:text-white">
                {copied ? 'COPIED ✓' : 'COPY VERSE'}
              </button>
              <button
                onClick={() => askAboutVerse(verse, lang)}
                className="rounded px-3 py-1.5 text-[11px] tracking-[0.15em] text-cyan-100 border border-cyan-300/50 bg-cyan-400/15 hover:bg-cyan-400/30"
              >
                ASK AETHER AI
              </button>
              <label className="ml-auto flex items-center gap-1.5 text-[10px] tracking-[0.15em] text-blue-300/70">
                <input
                  type="checkbox"
                  checked={settings.autoRotateWisdom}
                  onChange={(e) => updateSettings({ autoRotateWisdom: e.target.checked })}
                />
                AUTO-ROTATE (45s)
              </label>
            </div>

            {/* history */}
            {history.length > 0 ? (
              <div className="relative mt-4 pt-3 border-t border-blue-500/15">
                <div className="text-[9px] tracking-[0.25em] text-blue-300/50 mb-1.5">WISDOM HISTORY</div>
                <div className="flex flex-wrap gap-1.5">
                  {history.map((h) => (
                    <span key={h.ts} className="rounded border border-blue-400/25 px-2 py-0.5 text-[10px] text-blue-200/80">
                      {h.reference}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
