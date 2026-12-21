import { motion } from 'framer-motion';
import { AetherLogo } from './StatusBar.jsx';

// Startup sequence overlay:
// 1. black screen -> 2. logo materialises -> 3. fades out as the particles
// form the face (the face geometry itself animates the reformation).
export default function BootOverlay({ visible }) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.9, ease: 'easeOut' }}
      style={{ pointerEvents: visible ? 'auto' : 'none' }}
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#01040a]"
    >
      <motion.div
        initial={{ scale: 0.7, opacity: 0, filter: 'blur(8px)' }}
        animate={visible ? { scale: 1, opacity: 1, filter: 'blur(0px)' } : {}}
        transition={{ duration: 1.4, ease: 'easeOut' }}
        className="flex flex-col items-center"
      >
        <AetherLogo size={86} />
        <div className="font-display font-bold text-[26px] tracking-[0.45em] text-white glow-text mt-5">
          AETHER <span className="text-aether-cyan">AI</span>
        </div>
        <div className="text-[11px] tracking-[0.4em] text-blue-300/70 mt-2">
          FUTURISTIC VOICE ASSISTANT
        </div>

        <div className="w-[260px] h-[2px] bg-blue-900/60 rounded mt-8 overflow-hidden">
          <motion.div
            initial={{ width: '0%' }}
            animate={visible ? { width: '100%' } : {}}
            transition={{ duration: 3.0, ease: 'easeInOut' }}
            className="h-full bg-gradient-to-r from-aether-blue to-aether-cyan"
            style={{ boxShadow: '0 0 12px #19E3FF' }}
          />
        </div>
        <div className="text-[10px] tracking-[0.35em] text-cyan-300/60 mt-3 live-dot">
          INITIALISING NEURAL INTERFACE
        </div>
      </motion.div>
    </motion.div>
  );
}
