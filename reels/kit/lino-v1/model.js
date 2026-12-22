// Seu Lino: every shape is a function. Units: 1 = 100 px of a 720 px wide frame at the focus plane; y = 0 at the neck base.
import * as THREE from 'three';
import { clamp, mix, sstep, smin, smax, gauss, len2, len3, ell, sell, cone, rbox, seg2, rng, grad, project, polygonise } from './sdf.js';

export const EYE = { x: 0.605, y: 2.21, z: 0.84, r: 0.375 };
// eye opening, as angles about the x axis of the eye: a fixed almond; the vertex shader slides the lids over it
export const LID = { xw: 0.305, up: 0.58, lo: 0.47, close: -0.20, skin: 0.425 };
export const almond = x => Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / LID.xw), 3.0)));

/* ---------- head ---------- */
// the mouth is modelled open, with an upper and a lower lip; the vertex shader closes it (as the lids do)
export const MOUTH = { y: 1.112, k: 0.12, gap: 0.15, w: 0.38 };
const mouthY = x => MOUTH.y + MOUTH.k * x * x, gapM = x => MOUTH.gap * Math.pow(Math.max(0, 1 - (x / MOUTH.w) ** 2), 0.75);
// The head follows the bones, not a ball. In units of the cheekbone width: jaw angle about .75, temples in front narrower than
// the brain case behind them, brain case longer (front to back) than wide. 1 unit is about 61 mm of a real head.
export const TMJ = { y: 1.90, z: 0.02 };       // the axis of the jaw joint, in front of the ear canal
export function skull(x, y, z) {               // head without ears and nose; the hair lies on it
  const ax = Math.sqrt(x * x + 0.03);           // a soft mirror: no crease in the middle of the face
  let d = sell(x, y, z, 0, 2.70, -0.30, 1.25, 1.34, 1.42, 2.15);                                  // brain case
  d = smin(d, sell(x, y, z, 0, 2.84, 0.24, 1.08, 1.02, 1.00, 2.1), 0.50);                          // frontal bone: the forehead
  d = smin(d, ell(x, y, z, 0, 1.80, 0.20, 1.18, 0.92, 1.04), 0.55);                                // upper jaw and the middle of the face
  d = smin(d, cone(ax, y, z, 0.84, 1.84, 0.70, 1.06, 1.96, 0.02, 0.17, 0.15), 0.46);               // cheekbone and its arch
  d = smin(d, cone(ax, y, z, 0.96, 1.80, 0.04, 0.76, 1.08, 0.16, 0.24, 0.24), 0.50);               // ramus, with the chewing muscle
  d = smin(d, cone(ax, y, z, 0.76, 1.08, 0.16, 0.24, 0.72, 0.84, 0.26, 0.28), 0.50);               // body of the jaw, from its angle to the chin
  d = smin(d, ell(x, y, z, 0, 0.72, 0.74, 0.50, 0.38, 0.42), 0.34);                                // chin
  d = smin(d, ell(ax, y, z, 0.72, 1.60, 0.76, 0.37, 0.32, 0.33), 0.40);                            // cheek
  d = smin(d, ell(ax, y, z, 0.48, 1.10, 0.66, 0.42, 0.28, 0.42), 0.46);                            // soft tissue beside the mouth
  d = smin(d, ell(x, y, z, 0, 1.25, 0.804, 0.56, 0.36, 0.36), 0.32);                               // muzzle
  d = smin(d, ell(ax, y, z + 0.55 * Math.pow(Math.max(0, ax - 0.40), 1.5), 0.42, 2.92, 0.92, 0.40, 0.17, 0.15), 0.60);                            // brow ridge
  d += 0.030 * Math.exp(-(((ax - 1.10) / 0.36) ** 2 + ((y - 2.66) / 0.44) ** 2 + ((z - 0.62) / 0.46) ** 2));      // temple
  return d;
}
export function headSDF(x, y, z) {
  const ax = Math.abs(x);
  let d = skull(x, y, z);
  const ex = ax - EYE.x, ey = y - EYE.y, ez = z - EYE.z;
  if (Math.abs(ex) < 0.9 && Math.abs(ey) < 0.9 && ez > -0.6) {
    d = smax(d, -ell(ax, y, z, 0.60, 2.22, 1.42, 0.46, 0.36, 0.24), 0.26);      // socket
    const r = len3(ex, ey, ez), th = Math.atan2(ey + 0.03 * ex, ez), al = almond(ex);
    d = smin(d, r - LID.skin, 0.13);
    if (ez > -0.1) {
      const f = sstep(0.36, 0.2, Math.abs(ex));
      d += 0.019 * gauss(th - 0.98 + 0.5 * ex * ex, 0.085) * sstep(0.44, 0.18, Math.abs(ex));       // upper lid fold
      d += (0.005 * gauss(th + 0.82 - 0.5 * ex * ex, 0.09) + 0.003 * gauss(th + 1.13 - 0.5 * ex * ex, 0.11)) * f;    // lower lid folds
      const w = Math.min(LID.up * al - th, th + LID.lo * al) * 0.41 - (1 - sstep(LID.xw + 0.03, LID.xw - 0.03, Math.abs(ex))) * 0.05;
      d = smax(d, Math.min(w, r - 0.31), 0.035);
    }
    const q = len2(ex, ey * 1.12);
    if (z > 0.4) d += (0.007 * gauss(q - 0.50, 0.08) - 0.007 * gauss(q - 0.61, 0.09)) * sstep(-0.12, -0.3, ey) * sstep(0.45, 0.2, Math.abs(ex));   // bags
  }
  // nose
  let n = cone(x, y, z, 0, 2.42, 1.05, 0, 1.94, 1.30, 0.115, 0.185);
  n = smin(n, ell(x, y, z, 0, 1.715, 1.40, 0.320, 0.290, 0.33), 0.24);
  n = smin(n, ell(ax, y, z, 0.290, 1.655, 1.335, 0.172, 0.158, 0.20), 0.070);    // wings
  n = smax(n, -ell(ax, y, z, 0.215, 1.475, 1.46, 0.085, 0.055, 0.10), 0.05);     // nostrils
  d = smin(d, n, 0.15);
  // ears
  if (ax > 0.9) {
    const a = ax - 1.475, b = y - 1.80, c = z + 0.12, ca = 0.86, sa = 0.5;
    const u = a * ca - c * sa, w = a * sa + c * ca;
    let e = ell(u, b, w, 0, 0, 0, 0.36 - 0.07 * clamp(-b, 0, 0.5), 0.46, 0.13);
    e = smax(e, -ell(u, b, w, 0.0, 0.05, 0.13, 0.245, 0.325, 0.15), 0.06);       // bowl inside the rim
    e = smin(e, ell(u, b, w, 0.05, 0.07, -0.01, 0.13, 0.22, 0.08), 0.12);        // inner fold
    e = smax(e, -ell(u, b, w, -0.09, -0.03, 0.12, 0.12, 0.15, 0.13), 0.05);      // canal
    e = smin(e, ell(u, b, w, -0.21, -0.03, 0.05, 0.07, 0.11, 0.07), 0.08);
    d = smin(d, e, 0.10);
  }
  if (z > 0.3 && y < 2 && y > 0.2) {
    const yU = mouthY(ax), yL = yU - gapM(ax);
    d = smin(d, ell(x, y, z, 0, 0.700, 0.985, 0.36, 0.24, 0.215), 0.20);         // chin pad
    d -= 0.036 * gauss(y - yL + 0.060, 0.056) * gauss(x, 0.215);                 // lower lip
    d += 0.020 * gauss(y - yL + 0.170, 0.055) * gauss(x, 0.36);                  // furrow under it
    d -= 0.020 * gauss(y - yU - 0.045, 0.045) * gauss(x, 0.24);                  // upper lip, under the moustache
    d += 0.016 * gauss(len2(ax - 0.42, y - yU + 0.01), 0.06) + 0.010 * gauss(y - yU, 0.020) * sstep(0.47, 0.40, ax) * sstep(0.30, 0.38, ax);   // corner
    d += 0.015 * gauss(seg2(ax, y, 0.45, 1.66, 0.74, 1.24), 0.13);               // cheek fold
    d += 0.004 * gauss(seg2(ax, y, 0.55, 1.04, 0.60, 0.84), 0.08);               // fold beside the chin
    if (ax < MOUTH.w) d = smax(d, Math.min(yU - y, y - yL, z - 0.84), 0.028);
  }
  if (y > 2.6 && z > 0.2) {
    const w = sstep(1.0, 0.3, ax), c = 0.05 * Math.cos(x * 4.6) + 0.02 * Math.sin(x * 3);
    d += w * 0.0030 * (gauss(y - 3.13 - c, 0.045) + 0.9 * gauss(y - 3.28 - c * 0.8, 0.045) + 0.4 * gauss(y - 3.43 - c * 0.5, 0.045));
    d += 0.006 * gauss(ax - 0.115 - 0.9 * Math.pow(Math.max(0, y - 2.86), 2) , 0.050) * gauss(y - 2.84, 0.19);           // frown lines
  }
  d = smin(d, cone(x, y, z, 0, -0.95, -0.2, 0, 0.75, -0.06, 0.50, 0.48), 0.38);  // neck, under a soft jaw
  if (y < 0.25) d += sstep(0.22, 0.02, y) * (0.014 * gauss(ax - 0.17 - 0.1 * y, 0.05) + 0.010 * gauss(y - 0.12 - 0.1 * ax, 0.03)) * sstep(0, 0.3, z);
  return d;
}
export function toGeo(m, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.N, 3));
  for (const k in extra) g.setAttribute(k, new THREE.BufferAttribute(extra[k][0], extra[k][1]));
  g.setIndex(new THREE.BufferAttribute(m.I, 1)); return g;
}
export function headGeo(h = 0.024) {
  const m = polygonise(headSDF, [-2.1, -0.9, -1.95], [2.1, 4.22, 2.1], h);
  return toGeo(m);
}
/* ---------- hair strands: camera-facing ribbons with clumps ---------- */
class Strands {
  constructor(seg) { this.seg = seg; this.p = []; this.t = []; this.a = []; this.n = []; this.i = []; this.c = 0; }
  add(path, width, rnd, nrm, brow = 0) {
    const L = path.length - 1, b = this.c;
    for (let i = 0; i <= L; i++) {
      const q = path[i], u = path[Math.max(i - 1, 0)], v = path[Math.min(i + 1, L)], s = i / L, w = width * Math.min(1, 0.55 + 2 * s) * Math.pow(1 - s * 0.97, 0.55);
      for (const sd of [-1, 1]) { this.p.push(q[0], q[1], q[2]); this.t.push(v[0] - u[0], v[1] - u[1], v[2] - u[2]); this.a.push(sd * w, s, rnd, brow); this.n.push(nrm[0], nrm[1], nrm[2]); }
      if (i < L) this.i.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2);
    }
    this.c += (L + 1) * 2;
  }
  geo(defs = true) {
    // strands in a scattered order, so that a part of the index range is an even, thinner copy (used by the shadow passes)
    const w = this.seg * 6, n = this.i.length / w, J = new Array(this.i.length); let st = Math.floor(n * 0.618) | 1; const gcd = (a, b) => b ? gcd(b, a % b) : a; while (gcd(st, n) !== 1) st += 2;
    for (let k = 0; k < n; k++) { const s = (k * st) % n; for (let q = 0; q < w; q++) J[k * w + q] = this.i[s * w + q]; } this.i = J;
    const P = new Float32Array(this.p);
    return toGeo({ P, N: new Float32Array(this.n), I: new Uint32Array(this.i) }, { aTan: [new Float32Array(this.t), 3], aH: [new Float32Array(this.a), 4] });
  }
}
// Combed hair: every strand walks along a level set of the skull, at a height set by its rank inside the lock.
const W3 = [0.50, 0.14, 0.36];        // brightness of a hair: its layer, itself, its lock
function groom(S, R, o) {
  const g = [0, 0, 0];
  for (let c = 0; c < o.n; c++) {
    const u = R(), v = R(), rt = o.root(u, v, R); if (!rt) continue;
    const p0 = rt.slice(); grad(skull, p0[0], p0[1], p0[2], 0.01, g); for (let k = 0; k < 4; k++) { const d = skull(p0[0], p0[1], p0[2]); grad(skull, p0[0], p0[1], p0[2], 0.01, g); for (let i = 0; i < 3; i++) p0[i] -= g[i] * d; }
    const n0 = g.slice(), cr = R(), rank = mix(o.rk || 0, 1, Math.pow(R(), 0.55)), len = o.len(u, v) * mix(o.vary || 0.82, 1.12, R()), H = o.height(u, v) * rank + 0.012, path = [p0.slice()], st = len / o.seg, wv = (R() - 0.5) * (o.wave || 0.3);
    let p = p0.slice();
    for (let i = 1; i <= o.seg; i++) {
      const s = i / o.seg, f = o.flow(u, v, s, p); f[0] += wv * 0.5 * Math.sin(s * 4 + cr * 6); f[1] += wv * Math.cos(s * 3 + cr * 9);
      grad(skull, p[0], p[1], p[2], 0.01, g); const dn = f[0] * g[0] + f[1] * g[1] + f[2] * g[2]; for (let k = 0; k < 3; k++) f[k] -= g[k] * dn;
      const l = len3(...f) || 1; p = p.map((q, k) => q + f[k] / l * st);
      const want = H * o.rise(s, u, v) * (o.cap ? 1 - 0.75 * sstep(o.cap - 0.28, o.cap, p[1]) : 1), have = skull(p[0], p[1], p[2]); grad(skull, p[0], p[1], p[2], 0.01, g); for (let k = 0; k < 3; k++) p[k] += g[k] * (want - have);
      path.push(p.slice());
    }
    for (let k = 0; k < o.per; k++) {
      const rr = Math.sqrt(R()) * o.rad, a = R() * 6.283, b = Math.acos(2 * R() - 1), j = [rr * Math.sin(b) * Math.cos(a), rr * Math.sin(b) * Math.sin(a), rr * Math.cos(b)];
      const lk = mix(o.even || 0.70, 1.03, Math.sqrt(R())), fz = o.frizz * (R() - 0.5), ph = R() * 6.28, rnd = R(), fly = R() < (o.fly || 0.03) ? 3 : 1;
      const q = path.map((_, i) => { const s = i / o.seg, m = mix(1, o.tip * fly, s), i2 = Math.min(o.seg, s * lk * o.seg), i0 = Math.min(o.seg - 1, Math.floor(i2)), fr = i2 - i0, w = path[i0 + 1], q0 = path[i0]; return [0, 1, 2].map(ax => mix(q0[ax], w[ax], fr) + j[ax] * m + fz * Math.sin(ph + s * 5 + ax * 2) * s); });
      const last = path[o.seg], gn = [0, 0, 0]; grad(skull, last[0], last[1], last[2], 0.01, gn);
      S.add(q, o.width * mix(0.65, 1.25, R()), mix(o.lift || 0, 1, clamp(rank * (o.w || W3)[0] + rnd * (o.w || W3)[1] + cr * (o.w || W3)[2] - (o.dark || 0), 0, 1)), gn, o.brow || 0);
    }
  }
}
export function hairGeos(dens = 1) {
  const R = rng(77), S = new Strands(8), B = new Strands(6), M = new Strands(7), D = Math.PI / 180, W = 1 / Math.sqrt(dens);
  const per = n => Math.round(n * dens);
  for (const sd of [-1, 1]) {
    // side hair: long smooth strands, combed back from the temple and down over the ear
    const side = {
      seg: 8, width: 0.0042 * W, frizz: 0.006, wave: 0.03, cap: 3.22,
      root: (u, v) => { const y = mix(2.14, 3.10, u), f = 0.40 - 0.34 * sstep(2.72, 3.10, y) - 0.06 * sstep(2.5, 2.14, y); return [sd * 1.45, y, mix(f + 0.025 * Math.sin(u * 23), -1.15, Math.pow(v, 1.2))]; },
      flow: (u, v, s) => [0, mix(0.20 + 0.05 * u, -1.35, Math.pow(s, 0.75)) - 0.45 * (1 - u), -0.95 + 0.62 * s],
      len: (u, v) => 0.62 + 0.42 * u,
      height: (u, v) => 0.05 + 0.27 * Math.pow(Math.sin(Math.PI * clamp(0.14 + u * 0.80, 0, 1)), 0.7) * sstep(-0.10, 0.35, v),
      rise: s => 0.12 + 0.88 * Math.sin(Math.min(1, s * 1.7) * Math.PI / 2) - 0.36 * sstep(0.6, 1, s)
    };
    groom(S, R, { ...side, n: 260, per: per(80), rad: 0.060, tip: 0.80, lift: 0.10, fly: 1e-9 });
    groom(S, R, { ...side, n: 460, per: per(80), rad: 0.050, tip: 0.55, fly: 1e-9, even: 0.88, lift: 0.10, rk: 0.50 });
    groom(S, R, {                                   // sideburn: a thin lock in front of the ear
      n: 34, per: per(70), seg: 8, rad: 0.036, tip: 0.22, width: 0.0038 * W, frizz: 0.012, wave: 0.08, even: 0.6,
      root: (u, v) => [sd * 1.45, mix(2.02, 2.40, u), mix(0.36, 0.20, v)], flow: (u, v, s) => [0, -1, -0.22 - 0.1 * s], len: () => 0.40, height: u => 0.03 + 0.05 * u, rise: s => 0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, s * 1.1))
    });
    // eyebrow: a compact band with a round head and a thin tail; long hairs grow from the upper edge and hang outward to the
    // lower edge, almost upright at the head and along the band at the tail
    const by = x => 2.930 - 0.01 * x - 0.24 * Math.pow(clamp((x - 0.36) / 0.76, 0, 1), 2.1), half = u => mix(0.138, 0.040, Math.pow(u, 1.5)) * Math.sqrt(Math.min(1, 0.12 + u * 7));
    const ang = u => mix(-88, -26, Math.pow(u, 0.48)), ro = (u, v) => half(u) * mix(-0.25, 0.95, v);
    const brow = {
      seg: 6, width: 0.0034 * W, frizz: 0.010, brow: 1, wave: 0.06, w: [0.22, 0.62, 0.16],
      root: (u, v) => { const x = mix(0.235, 1.05, u); return [sd * (x - 0.05 * (1 - u) * (v - 0.5)), by(x) + ro(u, Math.pow(v, 0.8)), 1.05]; },
      flow: (u, v, s) => { const a = (ang(u) + 62 * (s - 0.45) * (1 - 0.6 * u)) * D; return [sd * Math.cos(a), Math.sin(a), 0]; },
      len: (u, v) => Math.min(0.30, (ro(u, Math.pow(v, 0.8)) + half(u) * 1.05) / Math.max(0.42, Math.sin(-ang(u) * D))) + 0.02,
      height: (u, v) => 0.085 * (1 - 0.40 * u) * (0.55 + 0.45 * v), rise: s => Math.sin(Math.min(1, 0.16 + s * 1.0) * Math.PI * 0.80)
    };
    groom(B, R, { ...brow, n: 190, per: per(60), rad: 0.038, tip: 0.85, lift: 0.02, fly: 1e-9 });
    groom(B, R, { ...brow, n: 330, per: per(46), rad: 0.022, tip: 0.55, fly: 0.004, even: 0.80, lift: 0.08, vary: 0.82 });
  }
  // moustache: two halves that part in the middle; each lock hangs, then turns outward at its tip
  const low = k => mix(1.158, 1.102, sstep(0, 0.30, k)) + 0.045 * sstep(0.6, 1, k), top = k => 1.45 + 0.075 * sstep(0.30, 0.62, k) - 0.10 * sstep(0.75, 1, k);
  const must = {
    w: [0.38, 0.40, 0.22], seg: 7, width: 0.0037 * W, frizz: 0.010, wave: 0.16,
    root: (u, v) => { const q = u * 2 - 1, k = Math.abs(q); return [Math.sign(q) * (0.007 + k * mix(0.535, 0.460, v)), mix(low(k) + 0.10, top(k), v), 1.2]; },
    flow: (u, v, s) => { const q = u * 2 - 1, k = Math.abs(q), a = (-80 + 14 * Math.pow(k, 0.8) + (20 + 16 * k) * Math.pow(s, 1.4) + 14 * (1 - sstep(0, 0.22, k)) * s) * D; return [Math.sign(q) * Math.cos(a), Math.sin(a), 0]; },
    len: (u, v) => { const k = Math.abs(u * 2 - 1), y = mix(low(k) + 0.10, top(k), v); return (y - low(k)) / Math.cos((26 * Math.pow(k, 0.8) + 8) * D) * 1.02; },
    height: (u, v) => { const k = Math.abs(u * 2 - 1); return (0.10 + 0.075 * sstep(0, 0.22, k)) * (1 - 0.50 * k * k) * (0.55 + 0.45 * v); }, rise: s => Math.sin(Math.min(1, 0.16 + s * 0.98) * Math.PI * 0.70)
  };
  groom(M, R, { ...must, n: 330, per: per(75), rad: 0.050, tip: 0.75, dark: 0.24, fly: 1e-9 });
  groom(M, R, { ...must, n: 420, per: per(78), rad: 0.028, tip: 0.40, fly: 0.004, even: 0.68, dark: 0.10, vary: 0.72 });
  return { side: S.geo(), brow: B.geo(), must: M.geo() };
}

// lower teeth and tongue, seen only when he opens the mouth; y = 0 at the edge of the lower lip
export const teeth = (x, y, z) => { const q = z - 0.74, a = Math.atan2(x, q); return smax(Math.abs(len2(x * 0.92, q) - 0.40) - 0.030, Math.abs(y - 0.005) - 0.050 - 0.004 * Math.cos(a * 34), 0.018) + 0.0035 * Math.pow(Math.abs(Math.cos(a * 17)), 14); };
export const tongue = (x, y, z) => ell(x, y, z, 0, 0.055, 0.95, 0.23, 0.085, 0.18) + 0.012 * gauss(x, 0.03);

/* ---------- torso, cardigan, shirt, tie ---------- */
const VX = 0.60, VY0 = -1.62, VY1 = 0.14, VC = (VY1 - VY0) / Math.hypot(VX, VY1 - VY0), VS = VX / Math.hypot(VX, VY1 - VY0);
export function torso(x, y, z) {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, -1.85, -0.12, 1.36, 1.55, 0.88);
  d = smin(d, ell(x, y, z, 0, -3.25, 0.0, 1.40, 1.55, 1.10), 0.6);
  d = smin(d, cone(ax, y, z, 0, -0.52, -0.16, 1.02, -0.74, -0.14, 0.52, 0.47), 0.30);
  d = smin(d, cone(x, y, z, 0, -0.9, -0.18, 0, -0.02, -0.18, 0.72, 0.55), 0.30);
  return d;
}
export const vDist = (x, y) => (Math.abs(x) - (y - VY0) * VX / (VY1 - VY0)) * VC;
export function cardigan(x, y, z) {
  const ax = Math.abs(x), s = vDist(x, y), front = sstep(-0.25, 0.05, z);
  let t = torso(x, y, z) - 0.03;
  // soft folds of the wool
  t += 0.028 * Math.sin(y * 3.4 + ax * 2.9 + 0.6 + 0.5 * x) * sstep(-1.7, -2.7, y) * front + 0.024 * Math.sin(y * 4.6 - ax * 4.6 + 0.4 * x) * sstep(0.45, 1.1, ax) * sstep(-0.9, -1.5, y);
  const strip = sstep(-0.02, 0.02, s) * sstep(0.235, 0.205, s), plk = sstep(0.185, 0.16, ax) * sstep(-1.35, -1.5, y);
  t -= 0.045 * Math.max(strip, plk) * front;
  if (y < -2.7 && z > 0) {   // pockets
    const px = Math.abs(ax - 0.86) - 0.36, py = Math.abs(y + 3.5) - 0.42, e = Math.max(px, py);
    t -= 0.028 * sstep(0.03, -0.01, e) + 0.022 * sstep(0.03, -0.01, e) * sstep(-3.28, -3.25, y);
  }
  const hem = sstep(-3.92, -3.98, y); t += 0.035 * gauss(y + 3.94, 0.04) - 0.02 * hem;
  let c = smax(t, -(t + 0.13), 0.04);
  c = smax(c, z > -0.25 ? Math.min(-s, 1) : -1, 0.05);
  c = smax(c, 0.61 - len2(x, z + 0.18) - Math.max(0, -y - 0.25) * 1.5, 0.05);
  return smax(c, -(y + 4.32), 0.06);
}
export function shirt(x, y, z) {
  let d = torso(x, y, z) + 0.06;
  d = smax(d, y + 0.02 + 0.20 * sstep(0.1, 0.35, z), 0.05);
  d -= 0.02 * sstep(0.17, 0.155, Math.abs(x)) * sstep(0, 0.3, z);
  d += 0.012 * Math.sin(y * 7 + x * 5) * sstep(0.17, 0.4, Math.abs(x));
  return d;
}
export function collar(x, y, z) {          // stand and two folded wings, closed at the knot
  const ax = Math.abs(x), R = 0.515 + 0.30 * clamp(0.26 - y, 0, 0.35) + 0.10 * clamp(-0.09 - y, 0, 0.6), r = len2(x, (z + 0.15) * 1.02), a = Math.atan2(ax, z + 0.15);
  const top = mix(-0.10, 0.34, Math.pow(sstep(0.0, 1.25, a), 0.8)), tip = mix(-0.60, -0.16, sstep(0.42, 1.15, a));
  let d = Math.abs(r - R - 0.02) - 0.034;
  d = smax(d, y - top, 0.05); d = smax(d, tip - y, 0.03);
  if (z > 0) d = smax(d, 0.045 + 0.62 * clamp(-0.18 - y, 0, 1) - ax, 0.03);
  return d;
}
export function tie(x, y, z) {
  const ax = Math.abs(x), Y = y + 0.305 + 0.04 * x, Z = z - 0.70 + 0.18 * ax, w = clamp((ax - 0.07) / 0.38, 0, 1), hh = mix(0.088, 0.215, Math.pow(w, 0.75));
  const pinch = 0.045 * Math.cos(Y / (0.30 + 0.7 * w) * 30 + Math.sign(x)) * Math.pow(1 - w, 1.5) + 0.016 * Math.sin(Y * 13 + ax * 9 + 1) * w;
  const t = mix(0.045, 0.085, Math.sin(Math.min(1, w * 1.15) * 2.6));
  let d = rbox(ax, Y, Z, 0.265, 0, 0, 0.165, Math.max(0.01, hh - 0.028), Math.max(0.005, t - 0.02), 0.03) - pinch * 0.55;
  d = smin(d, rbox(x, Y, Z, 0, 0, 0.055, 0.045, 0.075, 0.045, 0.055) + 0.006 * Math.cos(x * 50), 0.02);
  return d * 0.85;
}
export function legs(x, y, z) {
  const ax = Math.abs(x);
  let d = cone(ax, y, z, 0.84, -4.70, -0.1, 1.02, -5.34, 2.50, 0.86, 0.55);
  d = smin(d, cone(ax, y, z, 1.02, -5.40, 2.48, 1.02, -9.0, 2.70, 0.535, 0.51), 0.30);          // shin
  d += 0.008 * Math.sin(z * 4 + ax * 4) * sstep(-7, -5, y) - 0.020 * gauss(ax - 0.84 - 0.08 * z, 0.05) * sstep(0.2, 1.0, z);
  return smin(d, ell(x, y, z, 0, -4.55, -0.1, 1.45, 0.8, 1.0), 0.3);
}
export const rboxf = (x, y, z, a, b, c, r) => rbox(x, y, z, 0, 0, 0, a - r, b - r, c - r, r);
export const mesh = (f, a, b, h) => toGeo(polygonise(f, a, b, h));
export function onFront(f, x, y, z0 = 3, off = 0) { let z = z0; for (let i = 0; i < 90; i++) { const d = f(x, y, z) - off; if (d < 0.0006) break; z -= d * 0.6; if (z < -4) break; } const n = [0, 0, 0]; grad(f, x, y, z, 0.01, n); return [[x, y, z], n]; }

/* ---------- chair ---------- */
export function chair(x, y, z) {
  const ax = Math.abs(x), top = 0.50 + 0.28 * gauss(x, 2.0);
  let d = rbox(x, y, z, 0, -2.9, -1.85 + 0.05 * ax * ax * 0.3, 2.35, 2.9 + top, 0.16, 0.32) + 0.0;
  d = smin(d, rbox(ax, y, z + 0.0, 2.82 + 0.06 * (y + 1), -1.35, -1.1, 0.1, 1.85 - 0.25 * sstep(-1.2, 0.2, z), 0.8, 0.24), 0.12);
  // rolled arm: one outline (scroll above, panel below) pushed along z, with piping on its front edge
  const a2 = smin(len2(ax - 3.09, y + 3.60) - 0.50, Math.max(Math.abs(ax - 3.12) - 0.41, y + 3.70), 0.22);
  let arm = smax(a2, Math.abs(z - 0.1) - 1.70, 0.16); arm = smin(arm, len2(a2 + 0.05, z - 1.765) - 0.026, 0.02);
  arm = Math.min(arm, rbox(ax, y, z, 2.64, -5.72, -0.1, 0.12, 2.15, 1.60, 0.12));                               // side panel under the wing
  if (z > -1.2 && y > -3) { const q = ax - (2.52 + 0.055 * (y + 1)); d += 0.026 * gauss(q - 0.075, 0.036) + 0.026 * gauss(q + 0.075, 0.036) - 0.018 * gauss(q, 0.05); }      // piping
  d = Math.min(smin(d, arm, 0.1), rbox(x, y, z, 0, -5.42, 0.2, 2.30, 0.36, 1.6, 0.22));
  for (const yy of [-4.90, -5.94]) if (ax < 2.42) d = smin(d, len2(y - yy, z - 1.955) - 0.030, 0.02);           // piping of the cushion
  d = Math.min(d, rbox(x, y, z, 0, -7.6, 0.1, 2.40, 1.35, 1.55, 0.12));
  return d;
}
export function laceGeo() {
  const nu = 110, nv = 90, P = [], N = [], U = [], I = [], X = 1.95, T = 1.06, B = -1.24;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, x = mix(-X, X, u), y = mix(T, B, v), off = 0.035 + 0.012 * Math.sin(u * 40) * sstep(0.2, 1, v);
    let p = [x, y, 1.0], f = (a, b, c) => chair(a, b, c) - off, n = [0, 0, 1];
    const top = 0.50 + 0.28 * gauss(x, 2.0) + 0.32 + off - 0.005;
    if (y < top - 0.02) { let z = 0.6; for (let k = 0; k < 120; k++) { const d = f(x, y, z); if (d < 0.001) break; z -= d * 0.7; } p = [x, y, z]; } else { p = [x, top + 0.0, -1.62 - (y - top) * 1.2]; project(f, p, 0, 4); }
    grad(f, p[0], p[1], p[2], 0.05, n); P.push(...p); N.push(...n); U.push(u, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  return toGeo({ P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) }, { uv: [new Float32Array(U), 2] });
}
export function doilyGeo(x0, x1, y, z0, z1, drop) {      // a small cloth on the table, hanging over its front edge
  const nu = 60, nv = 40, P = [], N = [], U = [], I = [], L = z1 - z0, T = L + drop;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, s = v * T, h = Math.max(0, s - L); P.push(mix(x0, x1, u), y + 0.02 - h, h > 0 ? z1 + 0.05 + 0.03 * Math.sin(u * 22) * h : z0 + s); N.push(0, h > 0 ? 0.1 : 1, h > 0 ? 1 : 0.1); U.push(0.02 + u * 0.55, 0.12 + 0.88 * v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  return toGeo({ P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) }, { uv: [new Float32Array(U), 2] });
}
export function curtainGeo(x0, x1, z, fold, amp, seed) {
  const nu = 420, nv = 24, P = [], N = [], U = [], I = [], f = x => amp * (Math.sin(x * fold + seed) + 0.45 * Math.sin(x * fold * 2.3 + 1.7 * seed) + 0.3 * Math.sin(x * fold * 0.47 + seed * 3));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = mix(x0, x1, i / nu), y = mix(-8, 9, j / nv), k = 1 + 0.02 * y, d = (f(x * k + 0.01) - f(x * k - 0.01)) / 0.02, l = Math.hypot(1, d); P.push(x, y, z + f(x * k)); N.push(-d / l, 0, 1 / l); U.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  return toGeo({ P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) }, { uv: [new Float32Array(U), 2] });
}

/* ---------- sleeve: a swept tube, rebuilt for each frame from shoulder, elbow and wrist ---------- */
export class Sleeve {
  constructor(side) {
    this.side = side; this.nu = 72; this.nv = 130; const n = (this.nu + 1) * (this.nv + 1);
    this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.U = new Float32Array(n * 2); const I = [];
    for (let j = 0; j < this.nv; j++) for (let i = 0; i < this.nu; i++) { const a = j * (this.nu + 1) + i; I.push(a, a + 1, a + this.nu + 1, a + 1, a + this.nu + 2, a + this.nu + 1); }
    this.geo = toGeo({ P: this.P, N: this.N, I: new Uint32Array(I) }, { uv: [this.U, 2] });
  }
  // N: a point inside the torso, so that the tube leaves along the slope of the shoulder
  update(N, S, E, W, H, bend) {
    const V = (a, b, t) => a.clone().lerp(b, t), nv = this.nv, nu = this.nu, pts = [N, S, E, W, H], rad = [0, 0.62, 0.80, 0.24, 0], seg = []; let T = 0, prev = N, sE = 0;
    const push = (f, l) => { seg.push([f, l, T]); T += l; }, line = (a, b) => push(t => V(a, b, t), a.distanceTo(b));
    for (let i = 1; i < 4; i++) { const m = pts[i], r = Math.min(rad[i], 0.95 * m.distanceTo(prev), 0.95 * m.distanceTo(pts[i + 1])), a = V(m, prev, r / m.distanceTo(prev)), b = V(m, pts[i + 1], r / m.distanceTo(pts[i + 1])); line(prev, a);
      const f = t => V(V(a, m, t), V(m, b, t), t); let l = 0, p = a; for (let k = 1; k <= 12; k++) { const q = f(k / 12); l += q.distanceTo(p); p = q; } if (i === 2) sE = T + l * 0.5; push(f, l); prev = b; }
    line(prev, H);
    const at = s => { let q = seg[0]; for (const k of seg) if (s >= k[2]) q = k; return q[0](clamp((s - q[2]) / Math.max(1e-6, q[1]), 0, 1)); };
    const d1 = E.clone().sub(S).normalize(), d2 = W.clone().sub(E).normalize(), inner = d2.clone().sub(d1).normalize();
    let nrm = null; const c = new THREE.Vector3(), q = new THREE.Vector3(), CU = 0.40;
    for (let j = 0; j <= nv; j++) {
      const cap = j === nv, s = (cap ? 1 : j / (nv - 1)) * T, p = at(s), t = at(Math.min(T, s + 0.02)).sub(at(Math.max(0, s - 0.02))).normalize();
      if (!nrm) nrm = new THREE.Vector3(0, 0, 1); nrm.addScaledVector(t, -nrm.dot(t)).normalize(); const bi = c.crossVectors(t, nrm).clone();
      const e = T - s, k = s / T, tn = at(Math.min(T, s + 0.16)).sub(at(s)).normalize().sub(at(s).sub(at(Math.max(0, s - 0.16))).normalize()), kap = tn.length() / 0.16; if (kap > 1e-5) tn.normalize();
      let R = mix(0.475, 0.49, sstep(0.5, 1.6, s)); if (s < 0.4) { const h = 1 - s / 0.4; R *= Math.sqrt(Math.max(0.0004, 1 - h * h)); } R = mix(R, 0.405, sstep(sE - 0.2, T - 0.7, s)); R += 0.045 * gauss(e - CU - 0.20, 0.20);
      R = mix(0.325, R, sstep(CU - 0.03, CU + 0.13, e)); if (cap) R *= 0.72;
      for (let i = 0; i <= nu; i++) {
        const a = i / nu * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); q.copy(nrm).multiplyScalar(ca).addScaledVector(bi, sa);
        const inn = Math.max(0, q.dot(inner)), ds = s - sE, el = gauss(ds, 0.50), w = sstep(CU + 0.05, CU + 0.3, e) * sstep(0.6, 1.2, s);
        const pl = Math.pow(0.5 + 0.5 * Math.sin(ds * 15 + 1.6 * Math.sin(a * 2 + 1)), 2) - 0.4;             // pressed folds inside the elbow
        let rr = R + w * (0.048 * pl * Math.sqrt(inn) * el * bend + 0.026 * Math.sin(s * 5.2 + 2.0 * Math.sin(a + 1.0) + this.side) * (0.5 + 0.5 * k) + 0.012 * Math.sin(s * 11 - 2.4 * Math.sin(a - 0.6)) + 0.030 * Math.sin(s * 12.5 + 0.9 * Math.sin(a * 2)) * gauss(e - CU - 0.32, 0.26)) + 0.045 * el * (1 - inn) * 0.5;
        const ct = q.dot(tn); if (kap > 0.05 && ct > 0.02) rr = Math.max(0.05, smin(rr, 0.80 / (kap * ct), 0.18));
        const o = (j * (nu + 1) + i) * 3; this.P[o] = p.x + q.x * rr; this.P[o + 1] = p.y + q.y * rr; this.P[o + 2] = p.z + q.z * rr;
        const u = (j * (nu + 1) + i) * 2; this.U[u] = i / nu; this.U[u + 1] = e;
      }
    }
    const P = this.P, w = nu + 1, g = (i, j, k) => P[(j * w + i) * 3 + k];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const i0 = i === 0 ? nu - 1 : i - 1, i1 = i === nu ? 1 : i + 1, j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1);
      const a = [0, 1, 2].map(k => g(i1, j, k) - g(i0, j, k)), b = [0, 1, 2].map(k => g(i, j1, k) - g(i, j0, k));
      let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = len3(...n) || 1, o = (j * w + i) * 3;
      this.N[o] = -n[0] / l; this.N[o + 1] = -n[1] / l; this.N[o + 2] = -n[2] / l;
    }
    // keep the normals outward
    const o = 40 * w * 3, m = at(40 / (nv - 1) * T); if ((P[o] - m.x) * this.N[o] + (P[o + 1] - m.y) * this.N[o + 1] + (P[o + 2] - m.z) * this.N[o + 2] < 0) for (let k = 0; k < this.N.length; k++) this.N[k] *= -1;
    for (const k of ['position', 'normal', 'uv']) this.geo.attributes[k].needsUpdate = true;
  }
}

/* ---------- hand of an old man: +Y to the fingers, +Z back of the hand, +X thumb side ---------- */
// Each finger: base x y z, three bone lengths, then the half widths: base, first shaft, middle joint, second shaft, end joint, pad, tip.
// A joint is wider than the bone on each side of it; the skin over a bone is thin on the back and keeps a soft pad on the palm side.
const FING = [
  { p: [0.385, 0.74, 0.0], l: [0.450, 0.305, 0.205], r: [0.138, 0.121, 0.133, 0.112, 0.117, 0.109, 0.094] },
  { p: [0.130, 0.80, 0.02], l: [0.490, 0.335, 0.210], r: [0.140, 0.123, 0.136, 0.114, 0.119, 0.111, 0.096] },
  { p: [-0.128, 0.76, 0.01], l: [0.460, 0.315, 0.205], r: [0.135, 0.118, 0.130, 0.109, 0.114, 0.106, 0.091] },
  { p: [-0.372, 0.65, -0.03], l: [0.370, 0.250, 0.185], r: [0.120, 0.103, 0.114, 0.095, 0.100, 0.093, 0.080] }];
const THUMB = [0.176, 0.156, 0.152, 0.130, 0.143, 0.131, 0.108];      // root, ball, big joint, shaft, end joint, pad, tip
export const POSES = {
  rest: { f: [[0.05, -2, 14, 10], [0.01, 7, 24, 12], [-0.045, 14, 29, 14], [-0.12, 18, 31, 16]], th: [[0.49, 0.33, -0.20], [0.52, 0.62, -0.29], [0.36, 0.83, -0.31]], tu: [0.75, 0.1, 0.65] },
  under: { f: [[0.06, 9, 25, 12], [0.01, 13, 27, 14], [-0.045, 15, 29, 15], [-0.12, 18, 30, 16]], th: [[0.50, 0.36, -0.22], [0.58, 0.70, -0.32], [0.52, 0.96, -0.38]], tu: [0.75, 0.1, 0.65] },
  point: { f: [[0.03, 3, 9, 5], [0.0, 80, 100, 34], [0.0, 84, 101, 34], [-0.02, 88, 101, 34]], th: [[0.42, 0.32, -0.32], [0.30, 0.60, -0.585], [-0.02, 0.70, -0.710]], tu: [0.05, 0.25, -1] }
};
// from a to b: the fingers close first, the thumb waits outside and then lies over them (it never goes through a finger)
export function lerpPose(a, b, t) {
  const f = 1 - Math.pow(1 - clamp(t / 0.86, 0, 1), 1.5), h = sstep(0.30, 1, t), out = Math.sin(Math.PI * clamp((t - 0.04) / 0.96, 0, 1)) ** 2, O = [[0.01, 0, -0.02], [0.05, 0, -0.09], [0.07, 0.03, -0.17]];
  return { f: a.f.map((r, i) => r.map((v, k) => mix(v, b.f[i][k], f))), th: a.th.map((r, i) => r.map((v, k) => mix(v, b.th[i][k], h) + O[i][k] * out)), tu: a.tu.map((v, k) => mix(v, b.tu[k], h)) };
}
const NAIL = { a: 0.077, b: 0.078, kx: 4.2, ky: 1.6 }, xyz = [0, 1, 2], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = len3(...a); return a.map(v => v / l); };
export function handBones(pose) {
  const D = Math.PI / 180, fs = [], nails = [];
  // one bone: a start, d direction, s side, u back of the finger, ra and rb the joints, w how much thinner the shaft is
  const bone = (a, b, up, ra, rs, rb) => { const v = xyz.map(k => b[k] - a[k]), l = len3(...v), d = v.map(q => q / l), g = dot3(up, d), u = unit(up.map((q, k) => q - d[k] * g)); return { a, d, l, s: crs(d, u), u, ra, rb, w: (ra + rb) / 2 - rs }; };
  const nailOf = (b, hz, e) => { const c = xyz.map(k => b.a[k] + b.d[k] * (b.l - 0.011 * e) + b.u[k] * (hz - 0.007)); nails.push({ c, d: b.d, u: b.u, s: b.s, e }); };
  FING.forEach(({ p: p0, l, r }, i) => {
    const [sp, ...an] = pose.f[i], pts = [p0]; let ang = 0, p = p0; const bs = [];
    for (let j = 0; j < 3; j++) { ang += an[j] * D; const d = [Math.sin(sp) * Math.cos(ang), Math.cos(sp) * Math.cos(ang), -Math.sin(ang)], q = xyz.map(k => p[k] + d[k] * l[j]); bs.push(bone(p, q, [Math.sin(sp) * Math.sin(ang), Math.cos(sp) * Math.sin(ang), Math.cos(ang)], r[2 * j], r[2 * j + 1], r[2 * j + 2])); p = q; pts.push(q); }
    const e = r[5] / 0.108; bs[2].hz = 0.076 * e; bs[2].pad = r[5]; nailOf(bs[2], bs[2].hz, e); fs.push({ pts, r: [r[0], r[2], r[4], r[6]], b: bs, bend: [Math.abs(an[1]), Math.abs(an[2])] });
  });
  const t = [[0.24, 0.14, -0.06], ...pose.th], r = THUMB, tb = [0, 1, 2].map(j => bone(t[j], t[j + 1], pose.tu, r[2 * j], r[2 * j + 1], r[2 * j + 2])), e = 1.16;
  tb[2].hz = 0.076 * e; tb[2].pad = r[5]; nailOf(tb[2], tb[2].hz, e);
  const joints = []; fs.forEach(f => [1, 2].forEach(q => joints.push([f.b[q - 1], f.b[q], f.pts[q], f.r[q]]))); [1, 2].forEach(q => joints.push([tb[q - 1], tb[q], t[q], r[2 * q]]));
  // one record per joint for the skin lines: place, half width, direction, back, and how straight the joint is (1 straight, 0 bent; always 0 for the last joint of the thumb)
  const J = joints.map(([a, b, p, w], i) => { const d = unit(xyz.map(k => a.d[k] + b.d[k])), u = unit(xyz.map(k => a.u[k] + b.u[k])); return { p, r: w, d, u, k: sstep(0.45, 0.98, dot3(a.d, b.d)) * (i === 9 ? 0 : 1) }; });
  return { fs, th: { pts: t, r: [r[0], r[2], r[4], r[6]], b: tb }, nails, J };
}
function boneD(b, x, y, z) {
  const X = x - b.a[0], Y = y - b.a[1], Z = z - b.a[2], v = X * b.d[0] + Y * b.d[1] + Z * b.d[2], h = clamp(v / b.l, 0, 1), s = X * b.s[0] + Y * b.s[1] + Z * b.s[2], q = v - h * b.l;
  let w = X * b.u[0] + Y * b.u[1] + Z * b.u[2];
  const m = sstep(0.02, 0.60, h) * sstep(0.98, 0.40, h) * 1.12, rr = b.ra + (b.rb - b.ra) * h;
  if (b.pad) {        // the last bone: a soft pad under a flat nail bed
    const k = sstep(0.0, 0.55, h), r0 = b.ra + (b.pad - b.ra) * k + (b.rb - b.pad) * sstep(0.62, 1, h) - 0.003 * m, W = w + 0.012 * k;
    const e = Math.sqrt(s * s + q * q + W * W * (W < 0 ? 1.0 : 1.12)) - r0;
    return smax(e, w + NAIL.kx / 1.25 * s * s - (b.hz + 0.10 * (1 - k)), 0.030);
  }
  w += (w > 0 ? 0.010 : 0.007) * m;                                                       // thin back, soft palm side
  return Math.sqrt(s * s + q * q + w * w * 1.10) - (rr - b.w * m);
}
const nailUV = (n, x, y, z) => { const a = x - n.c[0], b = y - n.c[1], c = z - n.c[2], e = 1 / n.e; return [(a * n.s[0] + b * n.s[1] + c * n.s[2]) * e, (a * n.d[0] + b * n.d[1] + c * n.d[2]) * e, (a * n.u[0] + b * n.u[1] + c * n.u[2]) * e]; };
// outline of the nail: straight sides, a round root and a cut edge that is nearly straight
const outline = (s, v) => { const V = v < 0 ? v / NAIL.b : v / (NAIL.b * 0.98), p = v < 0 ? 2.5 : 3.6; return (Math.pow(Math.pow(Math.abs(s) / NAIL.a, p) + Math.pow(Math.abs(V), p), 1 / p) - 1) * NAIL.a; };
export const nailSDF = (s, v, w) => { const W = w + NAIL.kx * s * s + NAIL.ky * v * v, g = Math.sqrt(1 + 4 * NAIL.kx * NAIL.kx * s * s); return smax(outline(s, v), Math.abs(W) / g - 0.0085, 0.012); };
export const nailAt = (B, x, y, z) => { let d = 9; for (const n of B.nails) { const [s, v, w] = nailUV(n, x, y, z); if (s * s + v * v + w * w < 0.05) d = Math.min(d, nailSDF(s, v, w) * n.e); else d = Math.min(d, (Math.sqrt(s * s + v * v + w * w) - 0.14) * n.e); } return d; };
export function handSDF(B) {
  const { fs, th, nails } = B, base = fs.map(f => f.pts[0]);
  // the web between two fingers hangs between their first bones
  const web = [0, 1, 2].map(i => { const A = fs[i], C = fs[i + 1], q = f => xyz.map(k => f.pts[0][k] + f.b[0].d[k] * 0.135 - f.b[0].u[k] * 0.030), a = q(A), c = q(C); return xyz.map(k => (a[k] + c[k]) / 2); });
  const T = th.b;
  return (x, y, z) => {
    const tp = mix(0.52, 1, sstep(-0.14, 0.60, y));
    let palm = rbox(x / tp, y, z, 0.0, 0.385, -0.025 + 0.05 * (1 - x * x * 4), 0.335, 0.365, 0.030, 0.152) * 0.9;
    palm = smin(palm, ell(x, y, z, 0.24, 0.32, -0.12, 0.17, 0.31, 0.135), 0.12);
    palm = smin(palm, ell(x, y, z, -0.24, 0.34, -0.09, 0.145, 0.32, 0.125), 0.12);
    palm = smin(palm, cone(x, y, z / 0.86, 0, -0.24, 0, 0, 0.12, 0, 0.215, 0.255), 0.22);
    if (z > -0.05) {                                                                       // the back: cords to each knuckle, hollows between the bones
      const bk = sstep(-0.05, 0.07, z), al = sstep(-0.10, 0.22, y) * sstep(0.92, 0.66, y); let cord = 0, hol = 0;
      for (let i = 0; i < 4; i++) { const p = base[i], X = mix(p[0] * 0.40 + 0.01, p[0], sstep(-0.05, 0.78, y)); cord += gauss(x - X, 0.034); if (i < 3) { const n = base[i + 1], X2 = mix((p[0] + n[0]) * 0.20 + 0.01, (p[0] + n[0]) / 2, sstep(-0.05, 0.78, y)); hol += gauss(x - X2, 0.062); } }
      palm -= bk * al * (0.0105 * cord - 0.0115 * hol * sstep(0.12, 0.60, y));
      palm += 0.022 * bk * gauss(x - 0.47, 0.10) * gauss(y - 0.40, 0.20);                  // the muscle between thumb and index is thin now
    }
    for (const p of base) palm = smin(palm, ell(x, y, z, p[0], p[1] - 0.025, p[2] + 0.062, 0.098, 0.125, 0.094), 0.080);          // knuckles
    if (z > 0) for (let i = 0; i < 3; i++) { const p = base[i], n = base[i + 1]; palm += 0.022 * sstep(0, 0.10, z) * gauss(x - (p[0] + n[0]) / 2, 0.055) * gauss(y - (p[1] + n[1]) / 2 - 0.01, 0.125); }      // each knuckle stands alone
    let pr = 9, di = 9;
    for (let i = 0; i < 4; i++) { const b = fs[i].b; pr = smin(pr, boneD(b[0], x, y, z), 0.016); di = smin(di, smin(boneD(b[1], x, y, z), boneD(b[2], x, y, z), 0.014), 0.008); }
    for (const w of web) palm = smin(palm, ell(x, y, z, w[0], w[1], w[2], 0.085, 0.085, 0.050), 0.055);
    let d = smin(palm, pr, 0.075), gr = 0;
    d = smin(d, boneD(T[0], x, y, z), 0.13);
    const t1 = smin(boneD(T[1], x, y, z), boneD(T[2], x, y, z), 0.020);
    for (const n of nails) {        // the nail lies in a bed: the skin is lower under it and stands up around its sides and root
      const [s, v, w] = nailUV(n, x, y, z); if (s * s + v * v + w * w > 0.03 || w < -0.06) continue;
      const o = outline(s, v), t = sstep(0.055, -0.02, v); gr += n.e * (0.016 * sstep(0.010, -0.012, o) - 0.0085 * gauss(o - 0.016, 0.020) * mix(0.25, 1, t));
    }
    return smin(d, smin(di, t1, 0.012) + gr, 0.012);
  };
}
export function handMesh(pose, h) { const B = handBones(pose), f = handSDF(B); return { m: polygonise(f, [-0.76, -0.62, -1.14], [1.04, 2.20, 0.40], h, 1.5), B }; }
export function nailGeo() { return mesh(nailSDF, [-0.10, -0.12, -0.06], [0.10, 0.12, 0.04], 0.0062); }
// Veins on the back of the hand, in the plane of the palm: from the webs to an arch, and from there to the two sides of the wrist
export const VEINS = [[0.255, 0.70, 0.215, 0.50], [0.215, 0.50, 0.150, 0.30], [0.005, 0.72, 0.030, 0.53], [0.030, 0.53, 0.150, 0.30], [0.150, 0.30, 0.185, 0.06], [0.185, 0.06, 0.150, -0.30], [-0.250, 0.66, -0.225, 0.47], [-0.225, 0.47, -0.120, 0.24], [0.030, 0.53, -0.120, 0.39], [-0.120, 0.39, -0.120, 0.24], [-0.120, 0.24, -0.135, -0.30]];
export const PALM = [[0.30, 0.62, 0.13, 0.46], [0.13, 0.46, 0.045, 0.24], [0.045, 0.24, 0.075, 0.00], [0.29, 0.58, -0.02, 0.45], [-0.02, 0.45, -0.26, 0.33], [-0.40, 0.56, -0.12, 0.62], [-0.12, 0.62, 0.12, 0.72]];       // the three lines of the palm
/* The same skin lines as crease() and vein() in shaders.js, without the fine noise: only for the CPU pictures (hv.mjs). */
export function handLines(B, x, y, z) {
  let h = 0;
  for (let i = 0; i < 10; i++) { const j = B.J[i], q = [x - j.p[0], y - j.p[1], z - j.p[2]], r = j.r, l = dot3(q, q); if (l > r * r * 2.9) continue;
    let v = dot3(q, j.d) / r; const w = dot3(q, j.u) / r, a = sstep(0.40, 0.92, w), b = sstep(-0.25, -0.75, w), u2 = Math.sqrt(Math.max(0, l / (r * r) - v * v - w * w)), side = sstep(0.95, 0.35, u2);
    const V = v; v += 0.05 * Math.sin(u2 * 5 + i * 2); const bow = 0.30 * u2 * u2, S = Math.sign(V), av = Math.abs(v) + bow * (Math.abs(V) > 0.10 ? 1 : 0);
    const bt = i < 9 ? 1 - sstep(0, 0.3, j.k) : 0, s = dot3(q, crs(j.d, j.u)) / r; h += bt * 0.0160 * a * (gauss(s - 0.40, 0.27) + gauss(s + 0.40, 0.27)) * gauss(V, 0.60);
    h -= a * side * (mix(0.15, 1, j.k) + 1.9 * bt) * (0.0038 * gauss(v, 0.060) + 0.0031 * gauss(av - 0.27, 0.060) + 0.0018 * gauss(av - 0.50, 0.060)); h += 0.0030 * a * gauss(V, 0.55) * side;
    h -= b * mix(0.35, 1, j.k) * (0.0036 * gauss(V - 0.10 + 0.16 * u2 * u2, 0.10) + 0.0012 * gauss(V + 0.13 + 0.10 * u2 * u2, 0.08)); }
  if (z > 0) { let m = 9; const wx = x + 0.012 * Math.sin(y * 13 + 1) + 0.004 * Math.sin(y * 27), wy = y + 0.014 * Math.sin(x * 19); for (const s of VEINS) m = Math.min(m, seg2(wx, wy, s[0], s[1], s[2], s[3])); h += 0.0054 * gauss(m, 0.029) * sstep(0.02, 0.09, z) * sstep(0.74, 0.62, y); }
  else { let m = 9; const wx = x + 0.010 * Math.sin(y * 11), wy = y + 0.010 * Math.sin(x * 13); for (const s of PALM) m = Math.min(m, seg2(wx, wy, s[0], s[1], s[2], s[3])); h -= 0.0042 * gauss(m, 0.018) * sstep(-0.04, -0.12, z) * sstep(-0.31, -0.27, z) * sstep(0.0, 0.22, y); }
  return h;
}

/* ---------- small lathe parts ---------- */
export function buttonGeo() {
  const f = (x, y, z) => { const r = len2(x, y); let d = smax(r - 0.088, Math.abs(z) - 0.022, 0.02); d = smin(d, len2(r - 0.076, z - 0.014) - 0.015, 0.02); for (const s of [-1, 1]) d = smax(d, -(len2(x - s * 0.024, y) - 0.0125), 0.008); return d; };
  return mesh(f, [-0.12, -0.12, -0.05], [0.12, 0.12, 0.05], 0.0065);
}
