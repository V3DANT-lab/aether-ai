// GLSL shaders for the AETHER AI particle face.
//
// All animation runs on the GPU through uniforms (no per-frame CPU particle
// updates) which keeps the face smooth even on old integrated GPUs.

export const faceVertex = /* glsl */ `
attribute vec3 aScatter;
attribute vec3 aColor;
attribute vec3 aNormal;
attribute float aFeature;
attribute float aSize;

uniform float uTime;
uniform float uForm;      // 0 = fully dispersed, 1 = formed face
uniform float uState;     // 0 idle, 1 listening, 2 thinking, 3 speaking, 4 error
uniform float uAudio;     // 0..1 smoothed audio level
uniform float uEyeGlow;
uniform float uScanY;
uniform float uScanOn;
uniform float uError;
uniform float uPixelRatio;
uniform float uIntensity; // animation intensity setting
uniform float uScale;     // point size scale

varying vec3 vColor;
varying float vGlow;
varying float vAlpha;

void main() {
  float form = smoothstep(0.0, 1.0, uForm);
  vec3 p = mix(aScatter, position, form);
  vec3 n = normalize(aNormal);

  // 1) idle breathing (expansion/contraction along the surface normal)
  float breathe = sin(uTime * 1.3) * 0.012 + sin(uTime * 0.7) * 0.005;
  p += n * breathe * uIntensity;

  // 2) subtle organic particle movement
  float wob = sin(uTime * 0.9 + position.y * 6.0) * cos(uTime * 0.7 + position.x * 5.0);
  p += n * wob * 0.006 * uIntensity;

  // state helpers
  float isListening = step(0.5, uState) * step(uState, 1.5);
  float isThinking  = step(1.5, uState) * step(uState, 2.5);
  float isSpeaking  = step(2.5, uState) * step(uState, 3.5);

  // 7) listening: gentle ripple across the face
  p += n * sin(uTime * 3.0 + position.y * 9.0) * 0.010 * isListening * uIntensity;

  // 8) thinking: particles orbit subtly around the vertical axis
  vec3 tangent = normalize(vec3(-position.z, 0.0, position.x) + vec3(0.0001));
  p += tangent * sin(uTime * 1.6 + position.y * 4.0) * 0.022 * isThinking * uIntensity;

  // 9) speaking: mouth region reacts to the real audio level
  float lipW = 0.10;
  if (aFeature > 3.5 && aFeature < 4.5) lipW = 1.0;       // lips
  else if (aFeature > 4.5 && aFeature < 5.5) lipW = 0.45; // jaw / chin
  else if (aFeature > 5.5) lipW = 0.30;                   // cheeks
  p += n * uAudio * 0.14 * lipW * isSpeaking;
  if (aFeature > 4.5 && aFeature < 5.5) p.y -= uAudio * 0.02 * isSpeaking; // jaw drop

  // 6) facial scanning line
  float scan = exp(-pow((position.y - uScanY) * 16.0, 2.0)) * uScanOn;

  // 3) eye illumination
  float isEye = step(0.5, aFeature) * step(aFeature, 1.5);

  float glow = 0.55
    + scan * 1.6
    + isEye * uEyeGlow * 1.8
    + uAudio * (0.35 + lipW) * isSpeaking
    + form * 0.10;

  vec3 col = mix(aColor, vec3(1.0, 0.25, 0.30), uError * 0.75); // 5) error tint
  col = mix(col, vec3(0.55, 0.95, 1.0), scan * 0.5);

  vColor = col * (0.75 + 0.45 * form);
  vGlow = glow * (1.0 - uError * 0.3);
  vAlpha = 0.28 + 0.72 * form;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aSize * uPixelRatio * (uScale / max(0.1, -mv.z));
  gl_Position = projectionMatrix * mv;
}
`;

export const faceFragment = /* glsl */ `
precision mediump float;

varying vec3 vColor;
varying float vGlow;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float alpha = smoothstep(0.5, 0.08, d);
  float core = smoothstep(0.18, 0.0, d);

  vec3 col = vColor * (0.55 + vGlow * 0.8) + vec3(0.7, 0.95, 1.0) * core * vGlow * 0.5;
  gl_FragColor = vec4(col, alpha * vAlpha);
}
`;
