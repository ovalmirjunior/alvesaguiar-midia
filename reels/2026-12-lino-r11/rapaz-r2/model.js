// The young man: every shape is a function. Units: 1 = 100 px of a 720 px wide frame at the focus plane; y = 0 at the neck base.
// useLook(LOOK) reads the numbers of the likeness; character.js calls it before anything is built.
import * as THREE from 'three';
import { clamp, mix, sstep, smin, smax, gauss, len2, len3, ell, sell, cone, rbox, seg2, rng, grad, project, polygonise } from './sdf.js';
import { L, EYE, LID, MOUTH, TMJ, headSDF, skull, jawS, lidU, lidL, cornea, archZ, setChest, cenY, loop, tubeZ, shutY, lipY, inRed, jawLine, lidS, lidR, foldT } from './head.js';
export * from './head.js';

export const DESK = -4.10;      // the top of the desk
const chest = (x, y, z) => smax(torso(x, y, z) + mix(0.045, 0.024, sstep(0.30, 0.50, Math.abs(x))) + 0.08 * sstep(0.03, 0.14, -neckCut(x, y, z)), Math.max(y - 0.10, -1.45 - y, Math.abs(x) - 0.85), 0.08);
setChest(chest);
export function toGeo(m, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.N, 3));
  for (const k in extra) g.setAttribute(k, new THREE.BufferAttribute(extra[k][0], extra[k][1]));
  g.setIndex(new THREE.BufferAttribute(m.I, 1)); return g;
}
export function headGeo(h = 0.024) {
  const m = polygonise(headSDF, [-2.1, -1.6, -2.216], [2.1, 4.30, 2.1], h), K = EYE.k;
  const r = refine(m, headSDF, h, (x, y, z) => { const ax = Math.abs(x); return z > EYE.z - 0.1 && Math.abs(ax - EYE.x) < 0.62 * K && Math.abs(y - EYE.y) < 0.46 * K || z > 1.0 && ax < 0.36 && Math.abs(y - L.noseTipY + 0.08) < 0.20 || z > 0.62 && ax < MOUTH.w + 0.20 && y < MOUTH.y + 0.22 && y > MOUTH.y - 0.46; });      // finer at the lids, the nose and the lips
  const r2 = refine(refine(openTube(r), headSDF, h / 2, lidZone), headSDF, h / 2, (x, y, z) => z > 0.70 && loop(Math.abs(x), y).s < 0.16);      // and once more at the edge of the opening, which is pulled apart most
  return toGeo(r2);
}
const lidZone = (x, y, z) => { const K = EYE.k, ex = (Math.abs(x) - EYE.x) / K, ey = (y - EYE.y) / K, ez = (z - EYE.z) / K; if (ez < 0 || Math.abs(ex) > 0.54 || Math.abs(ey) > 0.40) return false; const t = Math.atan2(ey - L.eyeTilt * ex, ez); return t > lidL(ex) - 0.12 && t < foldT(ex) + 0.14; };      // the lids and the fold
// takes away the wall at the end of the tube: behind the lips there is the mouth
function openTube(m) {
  const n = m.P.length / 3, off = new Uint8Array(n), I = [];
  for (let i = 0; i < n; i++) { const ax = Math.abs(m.P[i * 3]), Y = m.P[i * 3 + 1] - cenY(ax), z = m.P[i * 3 + 2]; if (ax < MOUTH.a && z > 0.4 && z < tubeZ(ax) + 0.028 && len2(ax / MOUTH.a, Y / MOUTH.b) < 1.02) off[i] = 1; }
  for (let t = 0; t < m.I.length; t += 3) if (!(off[m.I[t]] || off[m.I[t + 1]] || off[m.I[t + 2]])) I.push(m.I[t], m.I[t + 1], m.I[t + 2]);
  return { P: m.P, N: m.N, I: new Uint32Array(I) };
}
// the inside of the mouth: a bag around teeth and tongue, open at the lips
export function bagGeo() {
  const nu = 72, nv = 48, P = [], N = [], I = [], c = [0, MOUTH.y + 0.01, 0.42], r = [mix(0.58, 0.515, L.bones), 0.31, 0.66], p = mix(5, 4, L.bones), sp = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / p);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const th = i / nu * 2 * Math.PI, ph = (j / nv - 0.5) * Math.PI, x = sp(Math.cos(ph)) * sp(Math.sin(th)), y = sp(Math.sin(ph)), z = sp(Math.cos(ph)) * sp(Math.cos(th)); P.push(c[0] + r[0] * x, c[1] + r[1] * y, c[2] + r[2] * z); const n = [x / r[0], y / r[1], z / r[2]], l = len3(...n) || 1; N.push(-n[0] / l, -n[1] / l, -n[2] / l); }
  const z = i => P[i * 3 + 2] > 0.91;      // its rim stands in front of the end of the lips, so that no ray passes between them
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; if (z(a) || z(b) || z(d) || z(e)) continue; I.push(a, b, d, b, e, d); }
  return toGeo({ P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) });
}
// cuts each edge with both ends in the region in two and puts the new point on the surface; the triangles beside the region are cut to match, so no gap opens
function refine(m, f, h, inside) {
  const P = Array.from(m.P), N = Array.from(m.N), I = [], n0 = m.P.length / 3, on = new Uint8Array(n0), mid = new Map(), g = [0, 0, 0]; for (let i = 0; i < n0; i++) on[i] = inside(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]) ? 1 : 0;
  const cut = (a, b) => { if (!on[a] || !on[b]) return -1; const k = a < b ? a * n0 + b : b * n0 + a; let q = mid.get(k); if (q !== undefined) return q; const p = [0, 1, 2].map(i => (m.P[a * 3 + i] + m.P[b * 3 + i]) / 2);
    for (let s = 0; s < 2; s++) { const l = grad(f, p[0], p[1], p[2], h * 0.25, g), d = clamp(f(p[0], p[1], p[2]) / Math.max(l, 0.5), -h * 0.4, h * 0.4); for (let i = 0; i < 3; i++) p[i] -= g[i] * d; } grad(f, p[0], p[1], p[2], h * 0.25, g); q = P.length / 3; P.push(...p); N.push(...g); mid.set(k, q); return q; };
  for (let t = 0; t < m.I.length; t += 3) { const a = m.I[t], b = m.I[t + 1], c = m.I[t + 2], u = cut(a, b), v = cut(b, c), w = cut(c, a);
    if (u >= 0 && v >= 0 && w >= 0) I.push(a, u, w, u, b, v, w, v, c, u, v, w); else if (u >= 0) I.push(a, u, c, u, b, c); else if (v >= 0) I.push(a, b, v, a, v, c); else if (w >= 0) I.push(a, b, w, w, b, c); else I.push(a, b, c); }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) };
}
export function eyeGeo() {        // the eyeball with its cornea
  const g = new THREE.SphereGeometry(0.375, 128, 96), p = g.attributes.position, n = g.attributes.normal, f = (x, y, z) => len3(x, y, z) - 0.375 - cornea(x, y, z), o = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + cornea(x, y, z) / 0.375; p.setXYZ(i, x * k, y * k, z * k); grad(f, x * k, y * k, z * k, 0.002, o); n.setXYZ(i, o[0], o[1], o[2]); }
  return g;
}
/* ---------- where hair grows: the same two functions stand in shaders.js (hairM, beardM), which tints the skin under the hair ---------- */
export const hairLow = phi => {                 // lowest y of the scalp hair at the angle phi around the head (0 in front, pi behind)
  let h = L.hairline + L.hairRecede * gauss(phi - 0.70, 0.28) + L.hairPeak * gauss(phi, 0.20);
  h = mix(h, 2.16, sstep(0.70 + 0.12 * L.templeRecess, 1.28 + 0.07 * L.templeRecess, phi)); h += 0.30 * sstep(1.50, 1.68, phi) * (1 - sstep(2.04, 2.24, phi)); return mix(h, L.hairNape, sstep(2.06, 2.62, phi));      // around the ear, then down to the nape
};
export const hairM = (x, y, z) => { const ph = Math.atan2(Math.abs(x), z + 0.10), w = 0.05 * (1 + 0.7 * sstep(0.80, 0.40, ph) + 1.4 * sstep(1.46, 1.70, ph) + 1.6 * sstep(2.10, 2.60, ph)); return sstep(-w, w, y - hairLow(ph)); };      // at the ear and the nape the edge is soft: a barber's taper
import { scalp } from './head.js';
// the eyebrow: its middle line at x and its half width at u (0 the head .. 1 the tail). shaders.js holds the same two functions (browMid, browHalf). Change both together.
export const browMid = x => { const u = (x - L.browGap) / L.browLength, a = (u - 0.60) / 0.60; return L.browY - L.browDrop + L.browAngle * (x - 0.60) + L.browArch * (0.5 - (u < 0.60 ? 1 : 2.2) * a * a); };
export const browHalf = u => 0.066 * L.browThickness * mix(1, 0.26, sstep(0.22, 1.08, u)) * Math.sqrt(clamp(0.14 + u * 3.2, 0, 1));
export const browLow = u => browMid(L.browGap + u * L.browLength) - browHalf(u) * 0.95;
/* ---------- hair strands: camera-facing ribbons with clumps ---------- */
class Strands {
  constructor(seg, roots = false) { this.r = roots ? [] : null; this.seg = seg; this.p = []; this.t = []; this.a = []; this.n = []; this.i = []; this.c = 0; }
  add(path, width, rnd, nrm, brow = 0) {
    const L = path.length - 1, b = this.c;
    for (let i = 0; i <= L; i++) {
      const q = path[i], u = path[Math.max(i - 1, 0)], v = path[Math.min(i + 1, L)], s = i / L, w = width * Math.min(1, 0.55 + 2 * s) * Math.pow(1 - s * 0.97, 0.55);
      for (const sd of [-1, 1]) { this.p.push(q[0], q[1], q[2]); this.t.push(v[0] - u[0], v[1] - u[1], v[2] - u[2]); this.a.push(sd * w, s, rnd, brow); this.n.push(nrm[0], nrm[1], nrm[2]); if (this.r) this.r.push(...path[0]); }
      if (i < L) this.i.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2);
    }
    this.c += (L + 1) * 2;
  }
  geo(defs = true) {
    // strands in a scattered order, so that a part of the index range is an even, thinner copy (used by the shadow passes)
    const w = this.seg * 6, n = this.i.length / w, J = new Array(this.i.length); let st = Math.floor(n * 0.618) | 1; const gcd = (a, b) => b ? gcd(b, a % b) : a; while (gcd(st, n) !== 1) st += 2;
    for (let k = 0; k < n; k++) { const s = (k * st) % n; for (let q = 0; q < w; q++) J[k * w + q] = this.i[s * w + q]; } this.i = J;
    const P = new Float32Array(this.p);
    return toGeo({ P, N: new Float32Array(this.n), I: new Uint32Array(this.i) }, { aTan: [new Float32Array(this.t), 3], aH: [new Float32Array(this.a), 4], ...(this.r ? { aRt: [new Float32Array(this.r), 3] } : {}) });
  }
}
// Combed hair: every strand walks along a level set of the skull, at a height set by its rank inside the lock.
const W3 = [0.50, 0.14, 0.36];        // brightness of a hair: its layer, itself, its lock
function groom(S, R, o) {
  const g = [0, 0, 0], skin = o.sdf || skull;
  for (let c = 0; c < o.n; c++) {
    const u = R(), v = R(), rt = o.root(u, v, R); if (!rt) continue;
    const p0 = rt.slice(); grad(skin, p0[0], p0[1], p0[2], 0.01, g); for (let k = 0; k < 4; k++) { const d = skin(p0[0], p0[1], p0[2]); grad(skin, p0[0], p0[1], p0[2], 0.01, g); for (let i = 0; i < 3; i++) p0[i] -= g[i] * d; }
    if (o.accept && !o.accept(p0, R())) continue;
    const cr = R(), rank = mix(o.rk || 0, 1, Math.pow(R(), 0.55)), len = o.len(u, v, p0) * mix(o.vary || 0.82, 1.12, R()), H = o.height(u, v, p0) * rank + 0.012, path = [p0.slice()], st = len / o.seg, wv = (R() - 0.5) * (o.wave || 0.3);
    let p = p0.slice();
    for (let i = 1; i <= o.seg; i++) {
      const s = i / o.seg, f = o.flow(u, v, s, p, p0); f[0] += wv * 0.5 * Math.sin(s * 4 + cr * 6); f[1] += wv * Math.cos(s * 3 + cr * 9);
      grad(skin, p[0], p[1], p[2], 0.01, g); const dn = f[0] * g[0] + f[1] * g[1] + f[2] * g[2]; for (let k = 0; k < 3; k++) f[k] -= g[k] * dn;
      const l = len3(...f) || 1; p = p.map((q, k) => q + f[k] / l * st);
      if (o.curl) { const sd = [f[1] * g[2] - f[2] * g[1], f[2] * g[0] - f[0] * g[2], f[0] * g[1] - f[1] * g[0]], sl = len3(...sd) || 1, k = o.curl * Math.cos(s * o.curlN * len + o.phase(p0) + cr * 1.6) * sstep(0.05, 0.4, s); for (let q = 0; q < 3; q++) p[q] += sd[q] / sl * k * st * 6; }
      const want = H * (o.curl ? 1 + 1.6 * o.curl * Math.sin(s * o.curlN * len + o.phase(p0) + cr * 1.6) : 1) * (o.lim ? o.lim(p) : 1) * o.rise(s, u, v, p0) * (o.cap ? 1 - 0.75 * sstep(o.cap - 0.28, o.cap, p[1]) : 1), have = skin(p[0], p[1], p[2]); grad(skin, p[0], p[1], p[2], 0.01, g); for (let k = 0; k < 3; k++) p[k] += g[k] * (want - have);
      path.push(p.slice());
    }
    for (let k = 0; k < o.per; k++) {
      const rr = Math.sqrt(R()) * o.rad * (o.radK ? o.radK(p0) : 1), a = R() * 6.283, b = Math.acos(2 * R() - 1), j = [rr * Math.sin(b) * Math.cos(a), rr * Math.sin(b) * Math.sin(a), rr * Math.cos(b)];
      const lk = mix(o.even || 0.70, 1.03, Math.sqrt(R())), fz = o.frizz * (R() - 0.5), ph = R() * 6.28, rnd = R(), fly = R() < (o.fly || 0.03) ? 3 : 1;
      const q = path.map((_, i) => { const s = i / o.seg, m = mix(1, o.tip * fly, s) * (o.rootK ? mix(o.rootK, 1, sstep(0, 0.30, s)) : 1), i2 = Math.min(o.seg, s * lk * o.seg), i0 = Math.min(o.seg - 1, Math.floor(i2)), fr = i2 - i0, w = path[i0 + 1], q0 = path[i0]; return [0, 1, 2].map(ax => mix(q0[ax], w[ax], fr) + j[ax] * m + fz * Math.sin(ph + s * 5 + ax * 2) * s); });
      const last = path[o.seg], gn = [0, 0, 0]; grad(skin, last[0], last[1], last[2], 0.01, gn);
      S.add(q, o.width * (o.wk ? o.wk(p0) : 1) * mix(0.65, 1.25, R()), mix(o.lift || 0, 1, clamp(rank * (o.w || W3)[0] + rnd * (o.w || W3)[1] + cr * (o.w || W3)[2] - (o.dark || 0), 0, 1)), gn, o.brow || 0);
    }
  }
}
/* ---------- the beard, hair by hair: a short full beard on chin and jaw that fades to the ear and on the neck, a small moustache, a tuft under the lower lip ---------- */
import { redU, redL } from './head.js';
const MM = 0.0164, CM2 = 0.164 ** 2, lineK = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); };
const CHEEKL = [[0, 0.905], [0.07, 0.900], [0.17, 0.868], [0.29, 0.935], [0.37, 1.085], [0.50, 1.105], [0.75, 1.125], [1.00, 1.190], [1.25, 1.315], [1.50, 1.465], [1.78, 1.610]];      // upper edge at the angle around the head (0 in front): under the lip, then from the end of the moustache to the front of the ear lobe
const CHEEKW = [[0, 0.050], [0.24, 0.060], [0.40, 0.070], [0.70, 0.085], [1.10, 0.110], [1.60, 0.150]];      // how soft that edge is
const MANY = [[0.30, 300], [0.55, 255], [0.80, 205], [1.00, 145], [1.18, 90], [1.38, 42], [1.56, 14], [1.74, 0]], LONG = [[0.20, 8.0], [0.45, 7.0], [0.80, 6.0], [1.00, 4.6], [1.18, 3.2], [1.38, 1.8], [1.56, 0.9], [1.74, 0.6]];      // hairs for a square cm (a real man: 120, 90, 60, 30, 10; the film view needs up to 2.5 times more) and length in mm, from the chin to the ear: the fade of a barber
const MUSH = [[0, 0.088], [0.035, 0.092], [0.11, 0.116], [0.24, 0.114], [0.34, 0.102], [0.43, 0.086], [0.55, 0.035]], SIDE = [[0.440, 1.200], [0.492, 1.115], [0.520, 1.000], [0.500, 0.850]];      // the height of the moustache over the red of the lip; the middle line of the band beside the corner
const SIDEF = [[1.10, 0.62], [1.25, 0.92], [1.45, 1.14], [1.70, 1.28], [1.95, 1.36], [2.25, 1.40]];      // with beardSide: the front edge of the beard before the ear, as an angle at a height, up to the front of the sideburn
const slow = p => Math.sin(p[0] * 31 + 1.7 * Math.sin(p[1] * 17 + 1)) * Math.cos(p[1] * 27 - p[2] * 14 + 0.6) + 0.5 * Math.sin(p[2] * 23 + p[1] * 11 + p[0] * 9);      // a field that turns slowly over the skin
// what grows at a point of the skin: d hairs for a square cm, l length, e angle to the skin at the root, c direction, w thickness, k strength of the locks, s shade of the skin between the hairs, m the longest hair that the barber leaves there. All heights are those of the closed mouth.
export function beardAt(x, y, z, ny) {
  const o = { d: 0, l: 0, e: 0.74, c: [0, -1, 0], w: 1, k: 0, s: 0, m: 9 }; if (z < -0.34 || y > (L.beardSide > 0 ? 2.36 : 1.80) || y < 0.12) return o;
  const ax = Math.abs(x), sd = x < 0 ? -1 : 1, yc = shutY(ax, y, z), Y = yc - lipY(ax), ph = Math.atan2(ax, z), front = z > 0.55, free = 1 - inRed(ax, Y), J = y - jawLine(z) + 0.014 * Math.sin(ph * 15 + sd) + 0.008 * Math.sin(ph * 43 + 2 * sd), Z = [];
  // chin, jaw, cheek and neck: toward an edge the hairs get shorter first, then thinner, then fewer
  const wT = lineK(CHEEKW, ph), t = lineK(CHEEKL, ph) + 0.012 * Math.sin(ph * 13 + sd) + 0.007 * Math.sin(ph * 37 + 2 * sd) - yc, q = ph + 0.30 * (yc - 0.95), eD = sstep(-0.55 * wT, wT, t), eL = sstep(-0.50 * wT, 1.8 * wT, t), nD = Math.pow(sstep(-0.40, 0.05, J), 1.1), nL = sstep(-0.38, 0.10, J), low = sstep(-0.02, -0.16, J), ck = mix(1, sstep(-0.04, 0.34, t), sstep(0.42, 0.62, ph));
  { const d = lineK(MANY, q) * eD * nD * mix(0.34, 1, ck), l = lineK(LONG, q) * mix(0.20, 1, eL) * mix(0.14, 1, nL) * mix(0.55, 1, ck), jaw = sstep(0.45, 0.80, ph);
    if (d > 0) Z.push([d, l, mix(0.74, 0.30, low), [sd * mix(0.75 * ax, mix(0.02, -0.16, sstep(0.10, 0.34, yc - 0.90)), jaw), -1, mix(mix(-0.10, -0.32, jaw) + 0.50 * sstep(1.00, 1.20, yc) * jaw, 0.42, low)], mix(0.72, 1, Math.min(eL, nL)), mix(0.25, 1, eL * nL) * sstep(1.45, 1.0, q)]); }
  if (L.beardSide > 0 && yc > 0.70) { const u = (ph - lineK(SIDEF, yc)) * 1.12, up = sstep(1.80, 2.14, yc), d = L.beardSide * mix(mix(95, 80, sstep(1.2, 1.6, yc)), 170, up) * sstep(-0.035, 0.150, u) * sstep(1.76, 1.64, ph) * nD * sstep(2.34, 2.20, y); if (d > 0) Z.push([d, mix(mix(4.2, 2.8, sstep(1.10, 1.60, yc)), 4.2, up) * mix(0.45, 1, sstep(-0.03, 0.18, u)) * mix(0.14, 1, nL), 0.50, [0, -1, -0.10], 0.88, 0.35]); }      // short, open hair up to the sideburn
  if (front && Y > 0 && ax < 0.62 && yc < 1.52) {      // the moustache stands on the red of the lip; the barber cuts its tips there
    const h = Y - redU(ax), H = lineK(MUSH, ax), d = (1 + 0.33 * L.beardSide) * mix(330, 260, sstep(0.20, 0.36, ax)) * sstep(H + 0.022, H - 0.045, h) * mix(0.66, 1, sstep(0.008, 0.060, ax)) * sstep(0.60, 0.47, ax);
    if (d > 0) Z.push([d, 4.6 * mix(0.62, 1, sstep(H + 0.02, H - 0.05, h)) + L.beardSide, 0.62, [sd * 0.66 * sstep(0, 0.17, ax) * mix(1, 0.30, sstep(0.33, 0.47, ax)), -0.95, -0.25 * sstep(0.2, 0.45, ax)], 1.02, 0.32]); if (ax < 0.40) o.m = Math.max(1.6 * MM, (h + 0.022) * 1.20) + L.beardSide * MM; }
  if (front && ax > 0.36 && ax < 0.70 && yc < 1.32 && yc > 0.75) { let e = 9; for (let i = 0; i < 3; i++) e = Math.min(e, seg2(ax, yc, ...SIDE[i], ...SIDE[i + 1])); const d = 160 * sstep(0.110, 0.040, e); if (d > 0) Z.push([d, 4.4, 0.60, [sd * 0.06, -1, -0.06], 0.95, 0.6]); }      // beside the corner it runs into the beard
  if (front && Y < 0 && ax < 0.44 && yc > 0.78) { const h = -Y - redL(ax), tw = mix(0.058, 0.150, sstep(0.02, 0.15, h)), d = 230 * sstep(tw + 0.034, tw - 0.034, ax) * sstep(0.002, 0.030, h), f = 36 * sstep(0.015, 0.060, h); if (d > 0) Z.push([d, 4.8, 0.58, [-0.5 * x, -1, 0.05], 0.95, 0.7]); if (f > 0) Z.push([f, 1.7, 0.55, [sd * 0.10, -1, 0], 0.72, 0]); }      // the tuft, and short hairs beside it
  let a = 0, l = 0, e = 0, w = 0, k = 0; const c = [0, 0, 0]; for (const g of Z) { const v = g[0] * g[0]; o.d = Math.max(o.d, g[0]); a += v; l += v * g[1]; e += v * g[2]; w += v * g[4]; k += v * g[5]; for (let i = 0; i < 3; i++) c[i] += v * g[3][i]; }
  if (a < 0.01) return o; o.d *= free; o.l = l / a * MM; o.e = e / a; o.w = w / a; o.k = k / a; o.c = c; o.s = Math.pow(Math.min(1, o.d / 240), 0.75) * mix(0.35, 1, sstep(0.8, 6.0, l / a)); return o;
}
export function beardGeo(hg, dens = 1) {
  const P = hg.attributes.position.array, N = hg.attributes.normal.array, I = hg.index.array, nv = P.length / 3, D = new Float32Array(nv), B = new Float32Array(nv), R = rng(41), W = 0.0010 / Math.sqrt(dens);
  for (let i = 0; i < nv; i++) { const o = beardAt(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3 + 1]); D[i] = o.d; B[i] = o.s; }
  hg.setAttribute('aB', new THREE.BufferAttribute(B, 1));
  const T = [], C = []; let sum = 0;      // triangles with hair, by area times density
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], d = (D[a] + D[b] + D[c]) / 3; if (d < 0.3) continue; const u = [0, 1, 2].map(k => P[b * 3 + k] - P[a * 3 + k]), w = [0, 1, 2].map(k => P[c * 3 + k] - P[a * 3 + k]); sum += 0.5 * d * len3(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); T.push(t); C.push(sum); }
  const n = Math.round(sum / CM2 * L.beardFull * dens), pos = [], tan = [], nrm = [], hh = [], rts = [], far = [], short = []; let vc = 0;
  const hash = (a, b, c, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + k * 19.3) * 43758.5453; return v - Math.floor(v); }, LS = 2.3 * MM;
  const lock = p => { const i0 = p.map(v => Math.floor(v / LS)); let e = 9, best = null; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const i = i0[0] + a, j = i0[1] + b, k = i0[2] + c, q = [(i + hash(i, j, k, 1)) * LS, (j + hash(i, j, k, 2)) * LS, (k + hash(i, j, k, 3)) * LS], f = len3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (f < e) { e = f; best = [q, hash(i, j, k, 4), hash(i, j, k, 5)]; } } return best; };
  for (let q = 0; q < n; q++) {
    const r = R() * sum; let lo = 0, hi = C.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (C[m] < r) lo = m + 1; else hi = m; }
    let u = R(), w = R(); if (u + w > 1) { u = 1 - u; w = 1 - w; } const t = T[lo], at3 = (A, k) => A[I[t] * 3 + k] * (1 - u - w) + A[I[t + 1] * 3 + k] * u + A[I[t + 2] * 3 + k] * w;
    const p = [0, 1, 2].map(k => at3(P, k)), g = [0, 1, 2].map(k => at3(N, k)), gl = len3(...g) || 1; for (let k = 0; k < 3; k++) g[k] /= gl;
    const o = beardAt(p[0], p[1], p[2], g[1]); if (o.d < 0.3) continue;
    const [lc, la, lb] = lock(p), kind = R(), l = Math.max(0.5 * MM, Math.min(o.m * mix(0.85, 1.15, R()) + (R() < 0.12 ? 1.4 * MM : 0), o.l * L.beardLong * (kind < 0.70 ? mix(0.88, 1.05, R()) : kind < 0.95 ? mix(0.42, 0.88, R()) : mix(1.08, 1.30, R())))), ns = l < 1.6 * MM ? 3 : l < 3.6 * MM ? 5 : 7;
    // the way it lies: the zone, the slow field, its lock, its own whim; 1 of 15 crosses the others
    const dn = o.c[0] * g[0] + o.c[1] * g[1] + o.c[2] * g[2], c = o.c.map((v, k) => v - g[k] * dn), cl = len3(...c) || 1; for (let k = 0; k < 3; k++) c[k] /= cl;
    const sv = [g[1] * c[2] - g[2] * c[1], g[2] * c[0] - g[0] * c[2], g[0] * c[1] - g[1] * c[0]], tu = 0.24 * slow(p) + 0.34 * o.k * (la - 0.5) + 0.30 * (R() + R() - 1) + (R() < 1 / 15 ? (R() < 0.5 ? -1 : 1) * mix(0.45, 1.0, R()) : 0), ct = Math.cos(tu), st = Math.sin(tu), dir = c.map((v, k) => v * ct + sv[k] * st), sw = c.map((v, k) => sv[k] * ct - v * st);
    const ln = (lc[0] - p[0]) * g[0] + (lc[1] - p[1]) * g[1] + (lc[2] - p[2]) * g[2], pull = lc.map((v, k) => (v - p[k] - g[k] * ln) * o.k * mix(0.35, 0.80, lb) * Math.min(1, l / (4 * MM)));
    const e0 = o.e * mix(0.66, 1.34, R()), e1 = e0 * mix(0.12, 0.46, R()), wa = mix(0.05, 0.22, R()) * (R() < 0.5 ? -1 : 1), wk = 6.283 / (mix(4.5, 8, R()) * MM), wp = R() * 6.283, a = l / ns, path = [p.map((v, k) => v - g[k] * 0.003)], ex = [0], ref = 0.36 * o.l * L.beardLong + 0.004, full = Math.min(1, o.d / 200); let h = 0, hug = 0, Q = path[0].slice();
    for (let i = 1; i <= ns; i++) { const s = (i - 0.5) / ns, el = mix(e0, e1, sstep(0, 0.42, s)) - hug, ce = Math.cos(el), se = Math.sin(el), wv = wa * Math.sin(s * l * wk + wp) * sstep(0, 0.4, s), pk = Math.pow(i / ns, 1.6) - Math.pow((i - 1) / ns, 1.6);
      Q = Q.map((v, k) => v + (dir[k] * ce + g[k] * se + sw[k] * wv) * a + pull[k] * pk); h += Math.max(0, se) * a; const f = headSDF(Q[0], Q[1], Q[2]), low = 0.003 + 0.55 * h; if (f < low) for (let k = 0; k < 3; k++) Q[k] += g[k] * (low - f); hug = clamp((f - h - 0.004) / l * 2.2, 0, 0.75);      // where the skin turns away the hair bends after it, stiffly
      path.push(Q.slice()); ex.push(mix(1, sstep(0, 1, Math.max(f, low) / ref), full)); }
    const wd = W * o.w * mix(0.64, 1.28, R()) * mix(0.7, 1, Math.min(1, l / (3 * MM))), blunt = R() < 0.67, tone = clamp(0.5 + 0.42 * (R() + R() - 1) + 0.30 * (lb - 0.5), 0, 1), red = R() < 1 / 12 ? 2 : 0, idx = l > 1.8 * MM ? far : short;
    for (let i = 0; i <= ns; i++) { const s = i / ns, b = path[Math.max(0, i - 1)], f = path[Math.min(ns, i + 1)], ww = wd * Math.min(1, 0.75 + 1.5 * s) * (blunt ? mix(1, 0.82, s) : Math.pow(1 - 0.96 * sstep(0.35, 1.0, s), 0.8));
      for (const e of [-1, 1]) { pos.push(...path[i]); tan.push(f[0] - b[0], f[1] - b[1], f[2] - b[2]); nrm.push(...g); hh.push(e * ww, s, tone, red + 0.98 * clamp(ex[i], 0, 1)); rts.push(...p); }
      if (i < ns) idx.push(vc + i * 2, vc + i * 2 + 1, vc + i * 2 + 2, vc + i * 2 + 1, vc + i * 2 + 3, vc + i * 2 + 2); }
    vc += (ns + 1) * 2;
  }
  for (const v of short) far.push(v);      // the long hairs come first: the shadow passes draw a part of the index range
  return toGeo({ P: new Float32Array(pos), N: new Float32Array(nrm), I: new Uint32Array(far) }, { aTan: [new Float32Array(tan), 3], aH: [new Float32Array(hh), 4], aRt: [new Float32Array(rts), 3] });
}
export function hairGeos(dens = 1) {
  const SEG = L.hairStyle === 'crop' ? 8 : 12, R = rng(77), S = new Strands(SEG), B = new Strands(6), D = Math.PI / 180, W = 1 / Math.sqrt(dens);
  const per = n => Math.max(1, Math.round(n * dens));
  /* scalp: short and combed down and back at the sides, longer on top, swept up from the hairline, back and a little to one side */
  // three cuts: 'wavy' and 'fringe' fall from a whorl on the crown; 'crop' is short at the sides and brushed up on top
  const style = L.hairStyle, V = L.hairVolume, SV = L.hairSideVolume, sw = L.hairSweep, wob = (p, k, q) => Math.sin(p[0] * 3.1 * k + q) * Math.cos(p[1] * 2.3 * k - q) + 0.6 * Math.sin(p[2] * 4.3 * k + p[0] * 2.0 + q * 2);
  const phiOf = p => Math.atan2(Math.abs(p[0]), p[2] + 0.10);
  const topW = p => sstep(2.86, 3.56, p[1] + 0.10 * p[2] - 0.10 * sstep(0.6, 1.1, Math.abs(p[0])));
  const thick = p => mix(SV, V * mix(0.56, 1, sstep(-1.10, 0.50, p[2])), sstep(2.72, 3.60, p[1] + 0.06 * p[2]) * (1 - (style === 'crop' ? 0.62 : 0.64) * sstep(0.50, 1.06, Math.abs(p[0]))));
  const root = (u, v) => { const a = u * 6.2832, c = 1 - 1.55 * v, s = Math.sqrt(Math.max(0, 1 - c * c)); return [1.22 * s * Math.sin(a), 2.74 + 1.34 * c, -0.44 + 1.52 * s * Math.cos(a)]; };
  const accept = (p, r) => r < hairM(p[0], p[1], p[2]) && (p[2] > -1.25 || r < 0.60);
  if (style === 'crop') {
    const scalp = {
      seg: 8, width: 0.0044 * W, frizz: 0.008, wave: 0.10, root, accept: (p, r) => accept([p[0], p[1] + 0.045 * wob(p, 4.5, 1), p[2]], r),
      flow: (u, v, s, p, p0) => { const t = topW(p0), f = sstep(0.35, 1.0, p0[2]) * t; return [mix(0, 0.80 * sw, t) + 0.50 * f * sw + 0.22 * t * wob(p0, 1.6, 1), mix(-0.80, 0.0, sstep(0.05, 0.75, t)) + 0.75 * t * sstep(0.45, 0.95, p0[2]), mix(-0.62, -0.9, t) + 0.42 * f]; },
      len: (u, v, p) => mix(0.24, L.hairLength, topW(p)),
      height: (u, v, p) => mix(0.62, 1, sstep(-0.02, 0.20, p[1] - hairLow(phiOf(p)))) * mix(0.82, 1.12, sstep(-0.2, 0.8, p[2])), lim: thick,
      rise: (s, u, v, p) => { const t = topW(p); return mix(0.35 + 0.65 * Math.sin(Math.min(1, s * 1.5) * Math.PI / 2), 0.10 + 0.95 * Math.sin(Math.min(1, s * 1.7) * Math.PI / 2), t); }
    };
    const isTop = p => topW(p) > 0.30, crown = { ...scalp, accept: (p, r) => isTop(p) && scalp.accept(p, r) }, sides = { ...scalp, accept: (p, r) => !isTop(p) && accept(p, r) };
    groom(S, R, { ...crown, n: 2600, per: per(24), rad: 0.050, rootK: 0.45, tip: 0.60, lift: 0.04, fly: 0.002, rk: 0.2, w: [0.42, 0.40, 0.18] });
    groom(S, R, { ...crown, n: 520, per: per(110), rad: 0.082, rootK: 0.30, tip: 0.10, lift: 0.08, fly: 0.004, rk: 0.74, even: 0.68, vary: 0.72, w: [0.30, 0.34, 0.36] });
    groom(S, R, { ...sides, n: 6400, per: per(9), rad: 0.022, tip: 0.85, lift: 0.08, fly: 1e-9, w: [0.36, 0.50, 0.14] });
  } else {
    const wavy = style === 'wavy', xp = L.hairPart, g = [0, 0, 0]; let long = 0;
    // how low a lock ends: over the forehead, above the ear, on the back of the head; every lock a little different
    const endY = (p, p0) => { const f = phiOf(p), n = wob(p0, 2.9, 3); return mix(mix(L.fringeY + 0.10 * n + L.fringeSlope * p[0] + L.fringeOpen * gauss(p[0] - xp, 0.42), L.hairSideY + 0.08 * n, sstep(0.62, 1.05, f)), L.hairBackY + 0.10 * n, sstep(1.70, 2.3, f)); };
    // from the part to both sides; at the front also forward, over the forehead
    const flow = (u, v, s, p, p0) => {
      const sd = clamp((p0[0] - xp + 0.08 * wob(p0, 2, 1)) / 0.34, -1, 1), up = L.hairLift * sstep(0.35, 0.8, p0[2]) * sstep(L.hairline + 0.42, L.hairline + 0.10, p0[1]) * sstep(0.42, 0.10, s), dn = sstep(0.55, 1.05, Math.abs(p[0])), fr = sstep(0.05, 0.75, p0[2]), bk = sstep(-0.2, -0.9, p0[2]), n = wob(p0, 2.6, 2), n2 = wob(p0, 3.3, 7);
      return [sd * (1 - 0.80 * dn) * (1 - 0.6 * bk) + 0.26 * L.hairMess * n, -0.16 - 1.0 * dn - 0.5 * bk - L.fringeDrop * fr * sstep(0.55, 0.95, p[2]) + 0.22 * L.hairMess * n2 + 1.5 * up, -0.7 * up - 0.9 * (1 - Math.abs(sd)) * sstep(2.9, 3.3, p0[1]) + mix(-0.40, L.hairForward, fr) * Math.abs(sd) * (1 - 0.7 * dn) - 0.30 * dn - 0.6 * bk + 0.20 * n];
    };
    const walk = p0 => { let p = p0.slice(), l = 0; while (l < L.hairLength && (l < 0.25 || p[1] > endY(p, p0))) { const f = flow(0, 0, l / 1.1, p, p0); grad(skull, p[0], p[1], p[2], 0.01, g); const dn = f[0] * g[0] + f[1] * g[1] + f[2] * g[2]; for (let k = 0; k < 3; k++) f[k] -= g[k] * dn; const q = len3(...f) || 1, d = skull(p[0], p[1], p[2]); for (let k = 0; k < 3; k++) p[k] += f[k] / q * 0.07 - g[k] * d; l += 0.07; } return l; };
    const onTop = p => topW(p) > 0.22, mop = {
      seg: SEG, width: 0.0044 * W, frizz: 0.010, wave: 0.10, root, accept: (p, r) => onTop(p) && accept(p, r), flow,
      len: (u, v, p) => (long = Math.max(0.22, walk(p))),
      height: (u, v, p) => mix(0.42, 1, sstep(0.15, 1.0, long)) * mix(0.80, 1, sstep(-0.02, 0.14, p[1] - hairLow(phiOf(p)))),
      lim: p => thick(p) + 0.05 * sstep(3.25, 2.95, p[1]) * sstep(0.5, 0.9, p[2]),
      rise: (s, u, v, p) => Math.max(0.20 + 0.80 * Math.sin(Math.min(1, s * 2.6) * Math.PI / 2), 0.80 * gauss(p[0] - xp, 0.40) * sstep(1.05, 0.75, p[2])) - 0.28 * sstep(0.55, 0.95, s) + 0.12 * sstep(0.88, 1, s),
      curl: L.hairCurl, curlN: L.hairCurls, phase: p => 2.4 * wob(p, 1.3, 5)
    };
    // sides and nape: a barber's taper, from stubble at the lower edge to the full length under the top hair
    const taper = p => { const f = phiOf(p); return sstep(-0.03, mix(0.44, 1.00, sstep(1.95, 2.60, f)), p[1] - hairLow(f)); };
    const sides = { sdf: scalp, seg: SEG, width: 0.0042 * W, wk: p => mix(0.60, 1, taper(p)), frizz: 0.006, wave: 0.12, root: (u, v) => { const a = u * 6.2832, y = mix(1.16, 3.45, v); return [1.16 * Math.sin(a), y, -0.44 + 1.46 * Math.cos(a)]; }, accept: (p, r) => topW(p) < 0.40 && r * 0.9 + 0.1 < hairM(p[0], p[1] - 0.03, p[2]), flow: (u, v, s, p) => { const b = sstep(2.0, 2.7, phiOf(p)); return [-0.12 * b * Math.sign(p[0]), -0.86, mix(-0.62, 0.05, b)]; }, len: (u, v, p) => mix(0.035, 0.30, taper(p)), height: (u, v, p) => mix(0.10, 1, taper(p)), lim: () => SV, rise: s => 0.30 + 0.70 * Math.sin(Math.min(1, s * 1.5) * Math.PI / 2) };
    groom(S, R, { ...sides, n: 5200, per: per(8), rad: 0.026, tip: 0.85, lift: 0.06, fly: 1e-9, w: [0.36, 0.50, 0.14] });
    groom(S, R, { ...sides, accept: (p, r) => r < sstep(0.12, 0.55, taper(p)) && sides.accept(p, r), n: 2600, per: per(17), rad: 0.044, tip: 0.22, lift: 0.10, fly: 0.003, rk: 0.55, even: 0.62, vary: 0.70, wave: 0.5, lim: p => SV * 1.45, w: [0.26, 0.30, 0.44] });      // small locks lie over the short hair
    groom(S, R, { ...sides, wk: () => 0.42, accept: (p, r) => taper(p) < 0.60 && r < hairM(p[0], p[1] + 0.03, p[2]), root: (u, v) => { const a = u * 6.2832, y = mix(1.16, 2.75, v); return [1.16 * Math.sin(a), y, -0.44 + 1.46 * Math.cos(a)]; }, n: 8000, per: per(3), rad: 0.030, tip: 1, lift: 0.10, fly: 1e-9, w: [0.30, 0.60, 0.10] });      // the soft lower edge: many fine short hairs
    groom(S, R, { ...mop, n: 2100, per: per(20), rad: 0.055, tip: 0.62, lift: 0.04, fly: 0.002, rk: 0.15, w: [0.42, 0.38, 0.20] });
    groom(S, R, { ...mop, n: 680, per: per(62), rad: wavy ? 0.074 : 0.062, tip: wavy ? 0.16 : 0.18, lift: 0.08, fly: 0.003, rk: 0.72, even: 0.62, vary: 0.80, w: [0.28, 0.32, 0.40] });
    // a few loose locks on the forehead
    let li = 0; const LK = L.looseLocks;
    if (LK.length) groom(S, R, { ...mop, n: LK.length, per: per(260), rad: 0.080, tip: 0.10, rk: 0.9, even: 0.80, vary: 1.0, wave: 0, root: () => { const q = LK[li++]; return [q[0], L.hairline + 0.16, 0.95]; }, accept: () => true, len: () => LK[li - 1][1], flow: (u, v, s) => { const q = LK[li - 1]; return [q[2] + q[3] * s, -1, 0]; }, height: () => 1, lim: () => 0.115, rise: s => 0.5 + 0.9 * Math.sin(Math.PI * Math.min(1, s * 1.1)) + 0.1 * s, w: [0.2, 0.4, 0.4] });
  }
  /* eyebrows: the hairs stand up at the head of the brow and lie along the band toward the tail */
  const bt = L.browThickness, x0 = L.browGap, x1 = L.browGap + L.browLength;
  const by = browMid, half = browHalf;
  for (const sd of [-1, 1]) {
    const on = (x, y) => { let z = 1.35; for (let i = 0; i < 40; i++) { const d = headSDF(x, y, z); if (d < 0.002) break; z -= d * 0.7; } return [sd * x, y, z]; };      // straight back onto the skin
    const brow = {
      sdf: headSDF, seg: 6, width: 0.0014 * W, wk: p => mix(0.52, 1, sstep(0.0, 0.42, (Math.abs(p[0]) - x0) / (x1 - x0))), frizz: 0.008, brow: 1, wave: 0.10, w: [0.22, 0.58, 0.20],
      root: (u, v) => { const x = mix(x0, x1, u); return on(x + 0.03 * (1 - u) * (v - 0.5), by(x) + half(u) * mix(-0.95, 0.50, v)); },
      accept: (p, r) => { const u = (Math.abs(p[0]) - x0) / (x1 - x0), e = (p[1] - by(Math.abs(p[0]))) / half(clamp(u, 0, 1)); return r < mix(0.10, 1, sstep(0.0, 0.42, u)) * mix(0.10, 1, sstep(-1.0, -0.10, e)); },
      flow: (u, v, s) => { const a = (mix(72, 4, Math.pow(u, 0.55)) - 26 * v * (1 - u) - 8 * s) * D; return [sd * Math.cos(a), Math.sin(a), 0]; },
      len: u => mix(0.056, 0.130, sstep(0, 0.45, u)) * mix(1, 0.75, sstep(0.7, 1, u)) * (0.6 + 0.4 * bt), height: (u, v) => 0.024 * (1 - 0.40 * u) * (0.6 + 0.4 * v), rise: s => Math.sin(Math.min(1, 0.20 + s) * Math.PI * 0.78)
    };
    const part = (a, b) => (p, r) => { const u = (Math.abs(p[0]) - x0) / (x1 - x0), q = Math.abs(Math.sin(p[0] * 911 + p[1] * 577) * 43.7) % 1; return brow.accept(p, r) && (q < sstep(0.10, 0.50, u) ? b : a); };      // the inner end has finer and lighter hairs; they mix with the dark ones over the first half
    groom(B, R, { ...brow, n: 620, per: per(2), rad: 0.014, tip: 1.0, lift: 0.20, fly: 1e-9, accept: part(false, true) });
    groom(B, R, { ...brow, n: 700, per: per(3), rad: 0.009, tip: 0.60, fly: 1e-9, even: 0.70, lift: 0.25, accept: part(false, true) });
    groom(B, R, { ...brow, n: 1500, per: per(2), rad: 0.012, tip: 0.90, lift: 0.86, fly: 1e-9, even: 0.70, width: 0.0011 * W, wave: 0.03, frizz: 0.003, len: u => brow.len(u) * 0.82, accept: part(true, false) });
    groom(B, R, { ...brow, n: 30, per: 1, rad: 0.002, tip: 1, fly: 1e-9, lift: 0.25, even: 0.60, root: (u, v) => { u = mix(0.16, 1, u); const x = mix(x0, x1 + 0.02, u), k = v < 0.5 ? mix(-1.12, -0.80, v * 2) : mix(0.35, 0.70, v * 2 - 1); return on(x, by(x) + half(clamp(u, 0, 1)) * k); }, accept: () => true });      // single hairs at the edges
  }
  /* lashes: single curved hairs from the front edge of each margin, longer to the outside; aH.w holds the place on the margin (x, on the lower lid x + 10), so that the vertex shader turns each one with its lid */
  const H = new Strands(6), K = EYE.k;
  for (const sd of [-1, 1]) for (const low of [false, true]) { const n = Math.round((low ? 40 : 184) * L.lashes); for (let i = 0; i < n; i++) {
    const u = low ? mix(-0.55, 0.90, (i + R()) / n) : mix(-0.74, 0.925, Math.pow((i + R()) / n, 0.90)), x = u < 0 ? u * LID.xi : u * LID.xo, X = lidS(x), r = lidR(x) + (low ? 0.006 : 0.002), th = low ? lidL(x) - 0.018 - 0.014 * R() : lidU(x) - 0.046 + 0.018 * R(), q = Math.sqrt(r * r - X * X), out = sstep(-0.8, 0.75, u);
    const l = (low ? 0.060 * mix(0.7, 1.2, out) : 0.090 * mix(0.45, 1.08, out) * mix(1, 0.62, sstep(0.72, 0.92, u))) * mix(0.62, 1.10, R()), a = 0.75 * x / r + 0.38 * u * Math.abs(u) + 0.22 * (R() - 0.5), dip = low ? -0.10 : -0.36, curl = low ? -0.34 : mix(0.58, 0.80, R()), path = [];
    for (let k = 0; k <= 6; k++) { const s = k / 6, e = l * s; path.push([sd * (EYE.x + K * (x + Math.sin(a) * e)), EYE.y + K * (q * Math.sin(th) + L.eyeTilt * x + e * (dip + curl * s)), EYE.z + K * (q * Math.cos(th) + Math.cos(a) * e * (1 - 0.25 * s))]); }
    H.add(path, (low ? 0.0005 : 0.0009) * W * mix(0.7, 1.2, R()), R(), [sd * X / r, Math.sin(th), q / r], low ? x + 10 : x);
  } }
  for (let i = 0; i < H.a.length; i += 4) H.a[i] *= mix(0.40, 1, sstep(0, 0.45, H.a[i + 1]));      // fine at the root
  return { side: S.geo(), brow: B.geo(), lash: H.geo() };
}


// a row of teeth on the dental arch, and the tongue; seen only when he opens the mouth. y = 0 at the edge of the row, the teeth go down from there
// Each tooth is a rounded crown on the arch; the widths are those of real teeth (central incisor 8.5 mm, lateral 6.5, canine 7.6, premolars 7, molar 10), the edges make a soft arch.
// the arch is fuller than an ellipse at the canines (p = 2.7), so that the row follows the lips around the curve
const TA = { z: 0.41, rx: 0.495, rz: 0.680, p: 2.45 }, ARC = (() => { const o = [0], X = a => TA.rx * Math.pow(Math.max(0, Math.sin(a)), 2 / TA.p), Z = a => TA.rz * Math.pow(Math.max(0, Math.cos(a)), 2 / TA.p); for (let i = 1; i <= 200; i++) { const a = (i - 1) / 200 * Math.PI / 2, b = i / 200 * Math.PI / 2; o.push(o[i - 1] + len2(X(b) - X(a), Z(b) - Z(a))); } return o; })();
const archN = (ax, dz) => { const p = TA.p, u = Math.max(1e-5, ax / TA.rx), w = Math.max(1e-5, dz / TA.rz), s = Math.pow(u, p) + Math.pow(w, p), k = Math.pow(s, 1 / p), g = k / s; return (k - 1) / Math.max(0.3, len2(Math.pow(u, p - 1) / TA.rx * g, Math.pow(w, p - 1) / TA.rz * g)); };
const ROW = { up: { w: [0.140, 0.108, 0.124, 0.114, 0.112, 0.170], e: [0, -0.013, -0.003, -0.018, -0.024, -0.030], pt: [0, 0, 0.012, 0.006, 0, 0], h: 0.180, arc: 0.42 }, low: { w: [0.092, 0.100, 0.114, 0.114, 0.116, 0.180], e: [0, -0.001, 0.004, -0.008, -0.014, -0.020], pt: [0, 0, 0.012, 0.006, 0, 0], h: 0.170 } };
const turn = (x, i, R) => L.asym * (R === ROW.up ? (i === 1 && x > 0 ? 0.30 : 0) : (i === 0 && x < 0 ? 0.28 : 0));      // one upper and one lower front tooth stand a little turned
const teethRow = R => { const c = []; let s = 0; for (const w of R.w) { c.push(s + w / 2); s += w; }
  return (x, y, z) => {
    y += (R.arc || 0) * x * x;      // the edges of the upper row rise to the sides, as the lower lip does in a smile
    const ax = Math.abs(x), a = clamp(Math.atan2(Math.pow(ax / TA.rx, TA.p / 2), Math.pow(Math.max(1e-4, z - TA.z) / TA.rz, TA.p / 2)) / (Math.PI / 2), 0, 1) * 200, q = Math.min(199, Math.floor(a)), l = ARC[q] + (ARC[q + 1] - ARC[q]) * (a - q), n = archN(ax, z - TA.z), t = clamp(-y / R.h, 0, 1); let d = 9;
    for (let i = 0; i < c.length; i++) { const m = l - c[i], hw = R.w[i] / 2 + 0.0010 - 0.004 * t; if (Math.abs(m) > R.w[i]) continue; const u = m / hw, thick = mix(0.030, 0.075, sstep(0, 0.7, t)) * (i > 3 ? 1.5 : 1);
      const front = n + turn(x, i, R) * m + 0.010 * u * u + 0.012 * (1 - t) * (1 - t) - 0.004, body = smax(front, -(n + thick), 0.016);
      d = smin(d, smax(smax(body, Math.abs(m) - hw, 0.012), Math.max(y - R.e[i] + R.pt[i] * Math.abs(u), -(y + R.h)), 0.020), 0.006); }
    d = smin(d, smax(smax(n + 0.020, -(n + 0.07), 0.01), Math.max(y + 0.022, -(y + R.h)), 0.02), 0.006);      // behind them one wall, so that no gap is black
    return Math.max(d, TA.z - 0.02 - z);
  }; };
export const teethUp = teethRow(ROW.up), teethLow = teethRow(ROW.low);
// the tongue: a thick body behind the lower teeth, a flatter tip, a soft groove; y = 0 is near the edge of the lower teeth
export const tongue = (x, y, z) => { let d = smin(ell(x, y, z, 0, -0.075, 0.40, 0.37, 0.150, 0.34), ell(x, y, z, 0, -0.058, 0.710, 0.290, 0.088, 0.235), 0.12); return d + 0.016 * gauss(x, 0.045) * sstep(0.25, 0.55, z) * sstep(0.90, 0.76, z) - 0.006 * gauss(Math.abs(x) - 0.12, 0.08); };

/* ---------- torso, blazer, shirt ---------- */
export function torso(x, y, z) {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, -1.95, -0.12, 1.42, 1.60, 0.88);
  d = smin(d, ell(x, y, z, 0, -4.30, -0.05, 1.20, 2.60, 0.92), 0.6);
  d = smin(d, cone(ax, y, z, 0, -0.44, -0.16, 1.27, -0.92, -0.15, 0.50, 0.41), 0.30);
  d = smin(d, cone(ax, y, z, 1.18, -0.90, -0.15, 1.44, -1.62, -0.16, 0.41, 0.395), 0.20);      // the root of the upper arm
  d = smin(d, cone(x, y, z, 0, -0.9, -0.18, 0, -0.02, -0.18, 0.68, 0.54), 0.40);
  return d;
}
const folds = (x, y, z, k = 1) => { const ax = Math.abs(x), f = sstep(-0.3, 0.1, z); return k * (0.016 * Math.sin(y * 3.3 - ax * 4.8 + 0.7 * x) * sstep(0.70, 1.15, ax) * sstep(-0.8, -1.4, y) + 0.010 * Math.sin(ax * 7.0 + y * 2.0 + 1.3 * x) * f * sstep(-0.7, -1.3, y) + 0.012 * Math.sin(y * 4.4 + x * 1.6 + 1.0) * f * sstep(-1.5, -2.4, y)); };
const neckCut = (x, y, z) => 0.660 - len3(x, y + 0.02, z + 0.12);      // 0 on the edge of the neckline: a ball around the root of the neck cuts it
export function tee(x, y, z) {                  // a T-shirt with a ribbed band around the neck
  const n = neckCut(x, y, z), ax = Math.sqrt(x * x + 0.16);      // round over the middle line: no seam
  let t = smin(torso(x, y, z), ell(ax, y, z, 0.70, -1.55, 0.10, 0.66, 1.00, 0.66), 0.40);
  t = smin(t, ell(x, y, z, 0, -3.6, 0.02, 1.36, 2.6, 0.86), 0.5) - 0.045;      // the cloth lies on a soft chest, spans the hollow to the arm and falls straight
  t -= 0.014 * sstep(0.030, -0.030, -n - 0.115);
  const c = smax(smax(t, -(t + 0.075), 0.03), n, 0.035);
  return smax(c, -(y + 5.0), 0.06);
}
const openX = y => 0.40 + 0.10 * sstep(-0.6, -2.6, y) + 0.015 * Math.sin(y * 2.7);      // half width of the open front of the hoodie
export const hoodieT = (x, y, z) => torso(x, y, z) - 0.150 + folds(x, y, z, 1.7) + 0.014 * Math.sin(x * 5 + y * 3.1) * sstep(-0.6, -1.2, y);
export function hoodie(x, y, z) {
  const ax = Math.abs(x), t = hoodieT(x, y, z), e = openX(y) - ax; let c = smax(t - 0.018 * gauss(e + 0.075, 0.055) * (z > 0 ? 1 : 0), -(t + 0.10), 0.04);
  c = smax(c, z > -0.1 ? e : -1, 0.06);
  c = smax(c, 0.62 - len2(x, z + 0.18) - Math.max(0, -y - 0.15) * 1.5, 0.05);
  c = smax(c, y + 0.06, 0.08);
  return smax(c, -(y + 5.0), 0.06);
}
export function hood(x, y, z) {                 // the hood lies down: a thick soft roll around the neck, thinner toward the front, and its bag behind the shoulders
  const ax = Math.abs(x), a = Math.atan2(ax, -(z + 0.20)), k = sstep(1.2, 2.75, a), R = mix(0.80, 0.70, k), r = mix(0.215, 0.120, k), yR = mix(0.12, -0.50, sstep(0.9, 2.8, a)) + 0.02 * Math.sin(a * 5 + x);
  const q = len2(ax, z + 0.20) - R - 0.05 * k, h = y - yR; let d = len2(q * 1.05 + 0.25 * h, h * 0.80) - r + 0.012 * Math.sin(a * 9 + h * 7);
  d = smax(d, -(len2(q * 1.05 + 0.25 * h + 0.10, h * 0.62 - 0.10) - r * 0.62), 0.06);      // the opening of the hood: a fold inside the roll
  if (z > 0) d = smax(d, openX(y) + 0.03 - ax, 0.09);
  return smin(d, ell(x, y, z, 0, -0.35, -1.05, 0.72, 0.55, 0.26), 0.25);
}
export function cords(x, y, z) {                // the two cords of the hood, lying on the hoodie
  const ax = Math.abs(x); if (z < 0.1) return 9; const s = x < 0 ? 0 : 0.10, p = 0.50 + 0.02 * Math.sin(y * 4 + s * 20), l = seg2(ax, y, 0.50, -0.62, p, -1.42 + s), t = hoodieT(x, y, z) - 0.030;
  return Math.min(len2(l, t) - 0.026, len2(seg2(ax, y, p, -1.40 + s, p, -1.50 + s), t) - 0.036);
}
export const rboxf = (x, y, z, a, b, c, r) => rbox(x, y, z, 0, 0, 0, a - r, b - r, c - r, r);
export const mesh = (f, a, b, h) => toGeo(polygonise(f, a, b, h));
export function onFront(f, x, y, z0 = 3, off = 0) { let z = z0; for (let i = 0; i < 90; i++) { const d = f(x, y, z) - off; if (d < 0.0006) break; z -= d * 0.6; if (z < -4) break; } const n = [0, 0, 0]; grad(f, x, y, z, 0.01, n); return [[x, y, z], n]; }
export function curtainGeo(x0, x1, z, fold, amp, seed) {
  const nu = 420, nv = 24, P = [], N = [], U = [], I = [], f = x => amp * (Math.sin(x * fold + seed) + 0.45 * Math.sin(x * fold * 2.3 + 1.7 * seed) + 0.3 * Math.sin(x * fold * 0.47 + seed * 3));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = mix(x0, x1, i / nu), y = mix(-8, 9, j / nv), k = 1 + 0.02 * y, d = (f(x * k + 0.01) - f(x * k - 0.01)) / 0.02, l = Math.hypot(1, d); P.push(x, y, z + f(x * k)); N.push(-d / l, 0, 1 / l); U.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  return toGeo({ P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) }, { uv: [new Float32Array(U), 2] });
}
export const cuffGeo = () => { const p = [[0.275, -0.40], [0.300, -0.36], [0.312, -0.16], [0.315, -0.050], [0.308, -0.035], [0.297, -0.040], [0.290, -0.12], [0.272, -0.36]].map(q => new THREE.Vector2(...q)); return new THREE.LatheGeometry(p, 64); };      // the shirt cuff, around the wrist

/* ---------- sleeve: a swept tube, rebuilt for each frame from shoulder, elbow and wrist ---------- */
export class Sleeve {
  constructor(side, kind = 'long') {      // long: a sleeve to the wrist; short: the sleeve of a T-shirt; arm: the bare arm
    this.side = side; this.kind = kind; this.nu = 72; this.nv = 130; const n = (this.nu + 1) * (this.nv + 1);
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
    const kind = this.kind, arm = kind === 'arm', short = kind === 'short'; let nrm = null; const c = new THREE.Vector3(), q = new THREE.Vector3(), CU = 0.10;
    for (let j = 0; j <= nv; j++) {
      const cap = j === nv, s = (cap ? 1 : j / (nv - 1)) * (kind === 'short' ? 2.02 : T), p = at(s), t = at(Math.min(T, s + 0.02)).sub(at(Math.max(0, s - 0.02))).normalize();
      if (!nrm) nrm = new THREE.Vector3(0, 0, 1); nrm.addScaledVector(t, -nrm.dot(t)).normalize(); const bi = c.crossVectors(t, nrm).clone();
      const e = T - s, k = s / T, tn = at(Math.min(T, s + 0.16)).sub(at(s)).normalize().sub(at(s).sub(at(Math.max(0, s - 0.16))).normalize()), kap = tn.length() / 0.16; if (kap > 1e-5) tn.normalize();
      let R = arm ? mix(mix(0.385, 0.320, sstep(1.0, 2.5, s)) + 0.020 * gauss(s - sE - 0.55, 0.45), 0.185, sstep(sE + 0.5, T - 0.15, s)) : short ? mix(0.465, 0.455, sstep(1.0, 2.0, s)) + 0.012 * gauss(s - 1.90, 0.02) - 0.010 * gauss(s - 1.85, 0.014) : mix(0.470, 0.460, sstep(0.5, 1.6, s)); if (s < 0.6) { const h = 1 - s / 0.6; R *= Math.sqrt(Math.max(0.0004, 1 - h * h)); } if (!arm && !short) R = mix(R, 0.345, sstep(sE - 0.2, T - 0.1, s));
      if (e < 0.03) R -= 0.012; if (cap) R *= 0.80;
      for (let i = 0; i <= nu; i++) {
        const a = i / nu * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); q.copy(nrm).multiplyScalar(ca).addScaledVector(bi, sa);
        const inn = Math.max(0, q.dot(inner)), ds = s - sE, el = arm || short ? 0 : gauss(ds, 0.50), w = arm ? 0 : (short ? 0.12 * sstep(2.0, 1.6, s) : sstep(CU + 0.05, CU + 0.3, e)) * sstep(0.6, 1.2, s);
        const pl = Math.pow(0.5 + 0.5 * Math.sin(ds * 15 + 1.6 * Math.sin(a * 2 + 1)), 2) - 0.4;             // pressed folds inside the elbow
        let rr = R + w * (0.060 * pl * Math.sqrt(inn) * el * bend + 0.026 * Math.sin(s * 5.2 + 2.0 * Math.sin(a + 1.0) + this.side) * (0.5 + 0.5 * k) + 0.012 * Math.sin(s * 11 - 2.4 * Math.sin(a - 0.6)) + 0.020 * Math.sin(s * 9.5 + 0.9 * Math.sin(a * 2)) * gauss(e - 0.6, 0.35)) + 0.045 * el * (1 - inn) * 0.5;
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

/* ---------- hand: +Y to the fingers, +Z back of the hand, +X thumb side ---------- */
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
  deskR: { f: [[0.05, 0, 14, 9], [0.01, 4, 17, 10], [-0.045, 7, 19, 11], [-0.12, 8, 20, 12]], th: [[0.49, 0.33, -0.16], [0.56, 0.64, -0.22], [0.46, 0.88, -0.24]], tu: [0.6, 0.1, 0.75] },      // flat on a desk
  deskL: { f: [[0.06, 0, 13, 8], [0.01, 2, 14, 9], [-0.045, 3, 15, 9], [-0.12, 3, 16, 10]], th: [[0.50, 0.36, -0.16], [0.60, 0.70, -0.20], [0.56, 0.97, -0.22]], tu: [0.55, 0.1, 0.8] },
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
  const T = th.b, tight = B.tight || 0;
  return (x, y, z) => {
    const tp = mix(0.52, 1, sstep(-0.14, 0.60, y));
    let palm = rbox(x / tp, y, z, 0.0, 0.385, -0.025 + 0.05 * (1 - x * x * 4), 0.335, 0.365, 0.030, 0.152) * 0.9;
    palm = smin(palm, ell(x, y, z, 0.24, 0.32, -0.12, 0.17, 0.31, 0.135), 0.12);
    palm = smin(palm, ell(x, y, z, -0.24, 0.34, -0.09, 0.145, 0.32, 0.125), 0.12);
    palm = smin(palm, cone(x, y, z / 0.86, 0, -0.24, 0, 0, 0.12, 0, 0.215, 0.255), 0.22);
    if (z > -0.05) {                                                                       // the back: cords to each knuckle, hollows between the bones
      const bk = sstep(-0.05, 0.07, z), al = sstep(-0.10, 0.22, y) * sstep(0.92, 0.66, y); let cord = 0, hol = 0;
      for (let i = 0; i < 4; i++) { const p = base[i], X = mix(p[0] * 0.40 + 0.01, p[0], sstep(-0.05, 0.78, y)); cord += gauss(x - X, 0.032) * (L.handTendon * (1 + tight * (i === 0 ? 0.9 : 0.35))); if (i < 3) { const n = base[i + 1], X2 = mix((p[0] + n[0]) * 0.20 + 0.01, (p[0] + n[0]) / 2, sstep(-0.05, 0.78, y)); hol += gauss(x - X2, 0.062); } }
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
export function handMesh(pose, h) { const B = handBones(pose), sum = i => pose.f[i][1] + pose.f[i][2]; B.tight = sstep(40, 150, (sum(1) + sum(2) + sum(3)) / 3 - sum(0)); const f = handSDF(B); return { m: polygonise(f, [-0.76, -0.62, -1.14], [1.04, 2.20, 0.40], h, 1.5), B }; }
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