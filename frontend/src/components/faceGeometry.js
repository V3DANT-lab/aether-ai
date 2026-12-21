// Procedural 3D face geometry for the AETHER AI particle face.
//
// The face is built from thousands of 3D particles sampled on an ellipsoid
// head (skull) plus dense feature curves (eyes, eyebrows, nose, lips, jaw,
// chin, cheeks) mapped onto the front surface — giving a recognisable human
// silhouette, not an abstract sphere.
//
// Feature codes: 0 skin, 1 eye, 2 eyebrow, 3 nose, 4 lips, 5 jaw/chin, 6 cheek.

const AX = 1.0; // head half-width
const AY = 1.30; // head half-height
const AZ = 0.86; // head depth

const C_ELECTRIC = [0.0, 0.55, 1.0];
const C_CYAN = [0.15, 0.9, 1.0];
const C_WHITE = [0.8, 0.98, 1.0];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Front-surface z of the head ellipsoid at (x, y), with optional inflate. */
function surfZ(x, y, inflate = 0) {
  const t = 1 - (x * x) / (AX * AX) - (y * y) / (AY * AY);
  if (t <= 0.0005) return null;
  return Math.sqrt(t) * AZ * (1 + inflate);
}

export function buildFaceGeometry(quality = 'low') {
  const high = quality === 'high';
  const pos = [];
  const scl = [];
  const col = [];
  const nor = [];
  const feat = [];
  const siz = [];
  const featurePts = []; // [x, y, z] for constellation lines

  function push(x, y, z, f, size, colorT, bright, isFeature) {
    pos.push(x, y, z);
    // scatter target for dispersion / reformation animations
    let u = Math.random() * 2 - 1;
    let v = Math.random() * 2 - 1;
    let w = Math.random() * 2 - 1;
    const l = Math.hypot(u, v, w) || 1;
    const d = 2.2 + Math.random() * 3.4;
    scl.push(x + (u / l) * d, y + (v / l) * d, z + (w / l) * d);
    const c = mixColor(C_ELECTRIC, colorT > 1.2 ? C_WHITE : C_CYAN, Math.min(1, colorT));
    const jitter = 0.85 + Math.random() * 0.3;
    const b = bright * jitter;
    col.push(c[0] * b, c[1] * b, c[2] * b);
    // approximate normal: radial from the ellipsoid centre
    let nx = x / (AX * AX);
    let ny = y / (AY * AY);
    let nz = z / (AZ * AZ);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nor.push(nx / nl, ny / nl, nz / nl);
    feat.push(f);
    siz.push(size);
    if (isFeature) featurePts.push(x, y, z);
  }

  // ---------------- skull / skin shell (denser on the face, sparse on the back)
  const nSkin = high ? 13000 : 2900;
  let made = 0;
  let guard = 0;
  while (made < nSkin && guard < nSkin * 8) {
    guard++;
    const phi = Math.random() * Math.PI * 2;
    const cth = Math.random() * 2 - 1;
    const sth = Math.sqrt(1 - cth * cth);
    const x = sth * Math.cos(phi);
    const y = cth;
    const z = sth * Math.sin(phi);
    const isFront = z > 0;
    if (!isFront && Math.random() < 0.55) continue; // bias density to the face
    push(
      x * AX,
      y * AY,
      z * AZ,
      0,
      (0.85 + Math.random() * 0.5) * (high ? 1.0 : 1.15),
      Math.random() * 0.5,
      isFront ? 0.8 : 0.42,
      false
    );
    made++;
  }

  // ---------------- eyes (almond outline + glowing iris disc)
  for (const s of [-1, 1]) {
    const cx = s * 0.34;
    const cy = 0.16;
    const nEye = high ? 300 : 150;
    for (let i = 0; i < nEye; i++) {
      const t = (i / nEye) * Math.PI * 2;
      const w = 1 + 0.18 * Math.cos(2 * t); // almond narrowing
      const x = cx + Math.cos(t) * 0.16 * w;
      const y = cy + Math.sin(t) * 0.082 * w;
      const z = surfZ(x, y, 0.012);
      if (z == null) continue;
      push(x, y, z, 1, 1.7 + Math.random() * 0.5, 0.8, 1.3, true);
    }
    const nIris = high ? 80 : 40;
    for (let i = 0; i < nIris; i++) {
      const r = Math.sqrt(Math.random()) * 0.055;
      const a = Math.random() * Math.PI * 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.8;
      const z = surfZ(x, y, 0.016);
      if (z == null) continue;
      push(x, y, z, 1, 2.4 + Math.random() * 0.9, 1.5, 1.7, true);
    }

    // ---------------- eyebrows
    const nBrow = high ? 110 : 55;
    for (let i = 0; i < nBrow; i++) {
      const u = (i / (nBrow - 1)) * 2 - 1;
      const x = cx + u * 0.20;
      const y = 0.30 + 0.028 * (1 - u * u) - 0.02 * u * s;
      const z = surfZ(x, y, 0.008);
      if (z == null) continue;
      push(x, y, z, 2, 1.5 + Math.random() * 0.4, 0.7, 1.0, true);
    }
  }

  // ---------------- nose ridge + tip + nostrils
  const nNose = high ? 170 : 85;
  for (let i = 0; i < nNose; i++) {
    const u = i / (nNose - 1);
    const y = 0.22 - 0.36 * u; // 0.22 -> -0.14
    const z = surfZ(0, y, 0.02 + 0.07 * u * u);
    if (z == null) continue;
    push(0, y, z, 3, 1.5, 0.6, 1.05, true);
  }
  const nTip = high ? 60 : 30;
  for (let i = 0; i < nTip; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.055;
    const x = Math.cos(a) * r;
    const y = -0.15 + Math.sin(a) * r * 0.6;
    const z = surfZ(x, y, 0.075);
    if (z == null) continue;
    push(x, y, z, 3, 1.5, 0.7, 1.1, true);
  }
  for (const s of [-1, 1]) {
    const nNos = high ? 30 : 16;
    for (let i = 0; i < nNos; i++) {
      const u = (i / (nNos - 1)) * 2 - 1;
      const x = s * (0.032 + 0.03 * Math.abs(u));
      const y = -0.175 - 0.012 * u * u;
      const z = surfZ(x, y, 0.04);
      if (z == null) continue;
      push(x, y, z, 3, 1.3, 0.7, 0.95, true);
    }
  }

  // ---------------- lips (upper with cupid bow + lower)
  const nLip = high ? 150 : 76;
  for (let i = 0; i < nLip; i++) {
    const u = i / (nLip - 1);
    const x = (u * 2 - 1) * 0.17;
    const c = Math.abs(x) / 0.17;
    const yu = -0.40 + 0.018 * (1 - c * c * c);
    const yl = -0.462 - 0.016 * (1 - c * c);
    const zu = surfZ(x, yu, 0.025);
    if (zu != null) push(x, yu, zu, 4, 1.6, 0.85, 1.15, true);
    const zl = surfZ(x, yl, 0.03);
    if (zl != null) push(x, yl, zl, 4, 1.6, 0.85, 1.15, true);
  }

  // ---------------- jawline + chin
  const nJaw = high ? 140 : 70;
  for (const s of [-1, 1]) {
    for (let i = 0; i < nJaw; i++) {
      const t = i / (nJaw - 1);
      // quadratic bezier: ear (s*0.55, -0.20) -> ctrl (s*0.48, -0.52) -> chin (0, -0.60)
      const it = 1 - t;
      const x = it * it * s * 0.55 + 2 * it * t * s * 0.48 + t * t * 0;
      const y = it * it * -0.20 + 2 * it * t * -0.52 + t * t * -0.60;
      const z = surfZ(x, y, 0.006);
      if (z == null) continue;
      push(x, y, z, 5, 1.4, 0.6, 1.0, true);
    }
  }
  const nChin = high ? 40 : 22;
  for (let i = 0; i < nChin; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.05;
    const x = Math.cos(a) * r * 1.4;
    const y = -0.575 + Math.sin(a) * r * 0.6;
    const z = surfZ(x, y, 0.02);
    if (z == null) continue;
    push(x, y, z, 5, 1.4, 0.7, 1.05, true);
  }

  // ---------------- cheekbone accents
  for (const s of [-1, 1]) {
    const nCheek = high ? 70 : 34;
    for (let i = 0; i < nCheek; i++) {
      const u = i / (nCheek - 1);
      const x = s * (0.46 - 0.10 * u);
      const y = -0.08 - 0.24 * u;
      const z = surfZ(x, y, 0.01);
      if (z == null) continue;
      push(x, y, z, 6, 1.3, 0.6, 0.85, true);
    }
  }

  // ---------------- subtle forehead accent lines
  for (const yy of [0.60, 0.70]) {
    const nFh = high ? 60 : 30;
    for (let i = 0; i < nFh; i++) {
      const u = (i / (nFh - 1)) * 2 - 1;
      const x = u * 0.28;
      const y = yy + 0.015 * u * u;
      const z = surfZ(x, y, 0.004);
      if (z == null) continue;
      push(x, y, z, 0, 1.2, 0.75, 0.9, false);
    }
  }

  // ---------------- constellation lines between nearby feature particles
  let linePositions = null;
  const nFp = featurePts.length / 3;
  const maxLines = high ? 900 : 260;
  const maxDist2 = 0.16 * 0.16;
  const segs = [];
  for (let i = 0; i < nFp && segs.length / 6 < maxLines; i++) {
    const ix = i * 3;
    let best = -1;
    let bd = maxDist2;
    for (let j = i + 1; j < nFp; j++) {
      const jx = j * 3;
      const dx = featurePts[ix] - featurePts[jx];
      const dy = featurePts[ix + 1] - featurePts[jx + 1];
      const dz = featurePts[ix + 2] - featurePts[jx + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bd) {
        bd = d2;
        best = j;
      }
    }
    if (best >= 0) {
      const bx = best * 3;
      segs.push(
        featurePts[ix], featurePts[ix + 1], featurePts[ix + 2],
        featurePts[bx], featurePts[bx + 1], featurePts[bx + 2]
      );
    }
  }
  if (segs.length) linePositions = new Float32Array(segs);

  return {
    positions: new Float32Array(pos),
    scatter: new Float32Array(scl),
    colors: new Float32Array(col),
    normals: new Float32Array(nor),
    features: new Float32Array(feat),
    sizes: new Float32Array(siz),
    linePositions,
    count: feat.length,
  };
}

export const PARTICLE_COUNTS = {
  low: '~4,200',
  high: '~18,000',
};
