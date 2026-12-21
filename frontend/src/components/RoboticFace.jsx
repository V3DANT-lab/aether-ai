import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { buildFaceGeometry } from './faceGeometry.js';
import { faceVertex, faceFragment } from './faceShaders.js';

const STATE_INDEX = { idle: 0, listening: 1, thinking: 2, speaking: 3, error: 4 };

function FaceCore({ quality, stateRef, audioRef, intensity, reducedMotion, onFps }) {
  const groupRef = useRef();
  const ringGroupRef = useRef();
  const arcRef = useRef();
  const { size, viewport } = useThree();

  const formRef = useRef(reducedMotion ? 1 : 0);
  const eyeRef = useRef(0);
  const errRef = useRef(0);
  const scanOnRef = useRef(0);
  const scanYRef = useRef(0);
  const fpsFrames = useRef(0);
  const fpsAcc = useRef(0);

  const { points, material, lines, ringMatA, ringMatB } = useMemo(() => {
    const data = buildFaceGeometry(quality);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    g.setAttribute('aScatter', new THREE.BufferAttribute(data.scatter, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(data.colors, 3));
    g.setAttribute('aNormal', new THREE.BufferAttribute(data.normals, 3));
    g.setAttribute('aFeature', new THREE.BufferAttribute(data.features, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));

    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uForm: { value: reducedMotion ? 1 : 0 },
        uState: { value: 0 },
        uAudio: { value: 0 },
        uEyeGlow: { value: 0 },
        uScanY: { value: 0 },
        uScanOn: { value: 0 },
        uError: { value: 0 },
        uPixelRatio: { value: 1 },
        uIntensity: { value: intensity },
        uScale: { value: 16.0 },
      },
      vertexShader: faceVertex,
      fragmentShader: faceFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;

    let ln = null;
    if (data.linePositions) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.BufferAttribute(data.linePositions, 3));
      const lm = new THREE.LineBasicMaterial({
        color: 0x1558ff,
        transparent: true,
        opacity: 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      ln = new THREE.LineSegments(lg, lm);
      ln.frustumCulled = false;
    }

    const rmA = new THREE.MeshBasicMaterial({
      color: 0x0a5cff,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rmB = new THREE.MeshBasicMaterial({
      color: 0x19e3ff,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    return { points: pts, material: m, lines: ln, ringMatA: rmA, ringMatB: rmB };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality]);

  // tick marks around the outer ring
  const tickGeo = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r1 = 1.9;
      const r2 = i % 6 === 0 ? 2.04 : 1.96;
      arr.push(Math.cos(a) * r1, Math.sin(a) * r1, 0, Math.cos(a) * r2, Math.sin(a) * r2, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    return g;
  }, []);

  const tickMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: 0x0a5cff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  // dispose GPU resources when the geometry/materials change or unmount
  useEffect(() => {
    return () => {
      points.geometry.dispose();
      material.dispose();
      ringMatA.dispose();
      ringMatB.dispose();
      if (lines) {
        lines.geometry.dispose();
        lines.material.dispose();
      }
    };
  }, [points, material, lines, ringMatA, ringMatB]);

  useFrame((st, delta) => {
    const t = st.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const u = material.uniforms;
    u.uTime.value = t;

    // startup reformation (1): particles fly in and assemble the face
    if (formRef.current < 1) {
      formRef.current = Math.min(1, formRef.current + dt / (reducedMotion ? 0.2 : 3.4));
    }
    u.uForm.value = formRef.current;

    const sIdx = STATE_INDEX[stateRef.current] ?? 0;
    u.uState.value = sIdx;

    // audio-reactive displacement from the shared analyser ref
    const lvl = audioRef.current?.level || 0;
    u.uAudio.value += (lvl - u.uAudio.value) * 0.35;

    // eye illumination
    const eyeTarget =
      formRef.current > 0.72
        ? sIdx === 1
          ? 1.25
          : sIdx === 3
            ? 0.9 + u.uAudio.value * 0.6
            : sIdx === 4
              ? 0.35
              : 0.6 + 0.15 * Math.sin(t * 1.2)
        : 0;
    eyeRef.current += (eyeTarget - eyeRef.current) * 0.08;
    u.uEyeGlow.value = eyeRef.current;

    // error tint
    errRef.current += ((sIdx === 4 ? 1 : 0) - errRef.current) * 0.1;
    u.uError.value = errRef.current;

    // facial scanning
    let so = 0;
    let sy = 0;
    if (sIdx === 1) {
      so = 1;
      sy = Math.sin(t * 1.8) * 0.8;
    } else if (sIdx === 2) {
      so = 1;
      sy = Math.sin(t * 2.8) * 0.9;
    } else {
      const cyc = (t % 7.5) / 7.5;
      if (cyc > 0.86) {
        so = 1;
        sy = ((cyc - 0.86) / 0.14) * 1.8 - 0.9;
      }
    }
    scanOnRef.current += (so - scanOnRef.current) * 0.15;
    u.uScanOn.value = scanOnRef.current;
    scanYRef.current += (sy - scanYRef.current) * 0.2;
    u.uScanY.value = scanYRef.current;

    u.uPixelRatio.value = viewport.dpr || 1;
    u.uIntensity.value = intensity;

    // gentle sway + pointer parallax + responsive scale
    const g = groupRef.current;
    if (g) {
      const sway = reducedMotion ? 0 : 1;
      const px = st.pointer?.x || 0;
      const py = st.pointer?.y || 0;
      const tx = Math.sin(t * 0.25) * 0.055 * sway + px * 0.1 * sway;
      const ty = Math.sin(t * 0.4) * 0.02 * sway - py * 0.06 * sway;
      g.rotation.y += (tx - g.rotation.y) * 0.05;
      g.rotation.x += (ty - g.rotation.x) * 0.05;
      const sTarget = Math.min(1.12, Math.max(0.55, Math.min(size.width / 1050, size.height / 820)));
      const s = g.scale.x + (sTarget - g.scale.x) * 0.08;
      g.scale.setScalar(s);
    }

    // HUD rings
    const rg = ringGroupRef.current;
    if (rg) {
      rg.rotation.z += dt * (reducedMotion ? 0.02 : 0.08);
      const pulse = 0.25 + u.uAudio.value * 0.35;
      ringMatA.opacity = 0.2 + pulse * 0.4;
      ringMatB.opacity = 0.28 + pulse * 0.5;
    }
    if (arcRef.current) {
      const speed = sIdx === 1 || sIdx === 2 ? 1.6 : 0.35;
      arcRef.current.rotation.z = -t * speed * (reducedMotion ? 0.2 : 1);
    }

    // FPS reporting (1 Hz, cheap)
    fpsFrames.current++;
    fpsAcc.current += dt;
    if (fpsAcc.current >= 1) {
      onFps?.(Math.round(fpsFrames.current / fpsAcc.current));
      fpsFrames.current = 0;
      fpsAcc.current = 0;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={points} />
      {lines ? <primitive object={lines} /> : null}
      {/* futuristic circular HUD elements surrounding the face */}
      <group ref={ringGroupRef} rotation={[Math.PI / 2.15, 0, 0]}>
        <mesh>
          <ringGeometry args={[1.5, 1.515, 96]} />
          <primitive object={ringMatA} attach="material" />
        </mesh>
        <mesh rotation={[0.25, 0.35, 0]}>
          <ringGeometry args={[1.78, 1.788, 96]} />
          <primitive object={ringMatA} attach="material" />
        </mesh>
        <mesh ref={arcRef}>
          <ringGeometry args={[1.58, 1.66, 64, 1, 0, 1.1]} />
          <primitive object={ringMatB} attach="material" />
        </mesh>
        <primitive object={new THREE.LineSegments(tickGeo, tickMat)} />
      </group>
    </group>
  );
}

export default function RoboticFace({ quality, stateRef, audioRef, intensity, reducedMotion, onFps, onQualityEvent, auto }) {
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      setWebglOk(!!gl);
    } catch {
      setWebglOk(false);
    }
  }, []);

  if (!webglOk) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="hud-panel max-w-md rounded-lg p-6 text-center">
          <div className="font-display text-cyan-300 glow-text mb-2">RENDERER OFFLINE</div>
          <p className="text-sm text-blue-200/80">
            WebGL is not available in this browser. The 3D particle face cannot be rendered.
            Please use a browser with hardware acceleration enabled (Chrome / Firefox / Edge).
          </p>
        </div>
      </div>
    );
  }

  const high = quality === 'high';

  return (
    <Canvas
      className="absolute inset-0"
      dpr={high ? [1, 1.75] : [0.7, 1]}
      gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
      camera={{ fov: 42, position: [0, 0.08, 3.7] }}
    >
      {auto ? (
        <PerformanceMonitor
          onDecline={() => onQualityEvent?.('decline')}
          onIncline={() => onQualityEvent?.('incline')}
          flipflops={4}
        />
      ) : null}
      {high ? <Stars radius={70} depth={30} count={1200} factor={3} saturation={0.4} fade speed={0.5} /> : null}
      <FaceCore
        quality={quality}
        stateRef={stateRef}
        audioRef={audioRef}
        intensity={intensity}
        reducedMotion={reducedMotion}
        onFps={onFps}
      />
    </Canvas>
  );
}
