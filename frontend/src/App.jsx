import { lazy, Suspense } from 'react';
import { useAssistant } from './hooks/useAssistant.js';
import { AssistantContext } from './context/AssistantContext.jsx';
import HUD from './components/HUD.jsx';

// Three.js + R3F are loaded lazily: keeps the first paint fast and the core
// bundle small on modest hardware.
const RoboticFace = lazy(() => import('./components/RoboticFace.jsx'));

export default function App() {
  const a = useAssistant();

  return (
    <AssistantContext.Provider value={a}>
      <div className="relative h-screen w-screen overflow-hidden bg-[#01040a]">
        {/* deep-space background gradient */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 60% at 50% 42%, rgba(10,60,160,0.20), transparent 70%), radial-gradient(ellipse 100% 80% at 50% 110%, rgba(5,20,60,0.35), transparent 60%), #01040a',
          }}
        />

        {/* 3D particle robotic face (signature element) */}
        <Suspense fallback={null}>
          <RoboticFace
            quality={a.quality}
            stateRef={a.stateRef}
            audioRef={a.audioLevelRef}
            intensity={a.intensity}
            reducedMotion={a.settings.reducedMotion}
            onFps={a.setFps}
            onQualityEvent={a.onQualityEvent}
            auto={a.settings.quality === 'auto' && !a.settings.lowPower}
          />
        </Suspense>

        {/* HUD overlay */}
        <HUD />
      </div>
    </AssistantContext.Provider>
  );
}
