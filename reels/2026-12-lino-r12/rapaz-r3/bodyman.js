// Arms, shirt and phone of the young man. bake.py wrote their coarse points for moments 1/48 s apart (b/body.json, b/body.bin), in the space of the body.
// Here two Catmull-Clark steps make them smooth. set(t) puts them at the time t and keeps no state.
import * as THREE from 'three';
import * as M from './model.js';
const TY = { f: Float32Array, I: Uint32Array };
export async function loadBody(dir = './b/body') {
  const h = await (await fetch(dir + '.json')).json(), b = await (await fetch(dir + '.bin')).arrayBuffer();
  return { ...h, get: k => { const q = h.arrays[k]; return new TY[q.t](b, q.o, q.n); } };
}
/* one Catmull-Clark step with a fixed net: the table once, then only sums */
function table(Q, nv) {
  const nf = Q.length / 4, id = new Map(), ea = [], eb = [], fe = new Uint32Array(nf * 4), cnt = [];
  for (let f = 0; f < nf; f++) for (let i = 0; i < 4; i++) { const a = Q[f * 4 + i], b = Q[f * 4 + (i + 1) % 4], k = Math.min(a, b) * nv + Math.max(a, b); let e = id.get(k); if (e === undefined) { e = ea.length; id.set(k, e); ea.push(a); eb.push(b); cnt.push(0); } cnt[e]++; fe[f * 4 + i] = e; }
  const ne = ea.length, val = new Float32Array(nv), nfv = new Float32Array(nv), bn = new Float32Array(nv); for (let e = 0; e < ne; e++) { val[ea[e]]++; val[eb[e]]++; if (cnt[e] === 1) { bn[ea[e]]++; bn[eb[e]]++; } } for (let i = 0; i < Q.length; i++) nfv[Q[i]]++;
  const Q2 = new Uint32Array(nf * 16); for (let f = 0, j = 0; f < nf; f++) for (let i = 0; i < 4; i++) { Q2[j++] = Q[f * 4 + i]; Q2[j++] = nv + fe[f * 4 + i]; Q2[j++] = nv + ne + f; Q2[j++] = nv + fe[f * 4 + (i + 3) % 4]; }
  return { Q, nv, nf, ne, ea: Uint32Array.from(ea), eb: Uint32Array.from(eb), cnt: Uint8Array.from(cnt), fe, val, nfv, bn, Q2, n2: nv + ne + nf };
}
function step(T, A, O, k = 3) {
  const { Q, nv, nf, ne, ea, eb, cnt, fe, val, nfv, bn } = T, oe = nv * k, of = (nv + ne) * k; O.fill(0);
  for (let f = 0; f < nf; f++) { const a = Q[f * 4] * k, b = Q[f * 4 + 1] * k, c = Q[f * 4 + 2] * k, d = Q[f * 4 + 3] * k, o = of + f * k; for (let j = 0; j < k; j++) { const v = 0.25 * (A[a + j] + A[b + j] + A[c + j] + A[d + j]); O[o + j] = v; for (let i = 0; i < 4; i++) { O[oe + fe[f * 4 + i] * k + j] += v; const p = Q[f * 4 + i]; if (!bn[p]) O[p * k + j] += v / nfv[p]; } } }
  for (let e = 0; e < ne; e++) { const a = ea[e], b = eb[e], s = cnt[e] === 2; for (let j = 0; j < k; j++) { const m = 0.5 * (A[a * k + j] + A[b * k + j]), o = oe + e * k + j; O[o] = s ? 0.25 * (2 * m + O[o]) : m; if (!s) { O[a * k + j] += m / bn[a]; O[b * k + j] += m / bn[b]; } else { if (!bn[a]) O[a * k + j] += 2 * m / val[a]; if (!bn[b]) O[b * k + j] += 2 * m / val[b]; } } }
  for (let p = 0; p < nv; p++) { const n = val[p]; for (let j = 0; j < k; j++) { const o = p * k + j; O[o] = bn[p] ? 0.5 * A[o] + 0.5 * O[o] : (O[o] + (n - 3) * A[o]) / n; } }
  return O;
}
export class Fine {      // a coarse net of quads, drawn after two steps
  constructor(Q, n) { this.a = table(Q, n); this.b = table(this.a.Q2, this.a.n2); this.t = new Float32Array(this.a.n2 * 3); this.n = this.b.n2; this.Q = this.b.Q2; this.P = new Float32Array(this.n * 3); this.N = new Float32Array(this.n * 3); }
  still(A, k) { return step(this.b, step(this.a, A, new Float32Array(this.a.n2 * k), k), new Float32Array(this.n * k), k); }
  move(A) { step(this.b, step(this.a, A, this.t), this.P); normals(this.P, this.Q, this.N); }
  tri() { const Q = this.Q, I = new Uint32Array(Q.length / 4 * 6); for (let i = 0, j = 0; i < Q.length; i += 4) { I[j++] = Q[i]; I[j++] = Q[i + 1]; I[j++] = Q[i + 2]; I[j++] = Q[i]; I[j++] = Q[i + 2]; I[j++] = Q[i + 3]; } return I; }
}
function normals(P, Q, N) {
  N.fill(0);
  for (let i = 0; i < Q.length; i += 4) {
    const a = Q[i] * 3, b = Q[i + 1] * 3, c = Q[i + 2] * 3, d = Q[i + 3] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[b], vy = P[d + 1] - P[b + 1], vz = P[d + 2] - P[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; N[d] += x; N[d + 1] += y; N[d + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
}
/* the real form of the hands (gen/form.py): joints, knuckles, cords, wrist. One height for each fine point, along its normal; then the normals are read again. measures.py does the same */
function grow(f, H) { const { P, N, n } = f; for (let i = 0; i < n; i++) { const h = H[i]; if (h) { P[i * 3] += N[i * 3] * h; P[i * 3 + 1] += N[i * 3 + 1] * h; P[i * 3 + 2] += N[i * 3 + 2] * h; } } normals(P, f.Q, N); }
function wrinkle(f, FF, aF, a, b, u) {      // the folds stand out along the calm cloth; then its normals are read again
  const { P, N, n } = f, s = a[0] + (b[0] - a[0]) * u, tn = a[2] + (b[2] - a[2]) * u, W = [0.40 + 0.75 * s, 0.85, 0.10 + 0.90 * s, 0.20], { H, V, wa, hw, vw } = FF;
  for (let j = 0; j < wa.length; j += 4) {      // the waist
    const x = wa[j + 1], y = wa[j + 2]; let h = 0, v = 0;
    for (const [cx, cy, be, l, am, up, sl, sd] of WAIST) { const a = x - cx - sd * (tn + 0.17), b = y - cy - up * s, e = be + sl * s, co = Math.cos(e), si = Math.sin(e), t = a * co + b * si, c = -a * si + b * co + 0.10 * t * t; if (c > 0.32 || c < -0.42) continue; const m = am * bump(t, l) * (cx < 0 ? 0.70 + 0.45 * s : 1 - 0.25 * s) * (1 + 1.5 * (tn + 0.17) * (cx < 0 ? -1 : 1)), w = 0.095; h += 0.021 * m * (bump(c, w) - 0.6 * bump(c + 1.65 * w, w)); v += 0.40 * m * bump(c + 1.55 * w, w); }
    hw[wa[j]] = h * wa[j + 3]; vw[wa[j]] = v * wa[j + 3]; }
  for (let i = 0; i < n; i++) { const h = W[0] * H[0][i] + W[1] * H[1][i] + W[2] * H[2][i] + W[3] * H[3][i] + hw[i], v = W[0] * V[0][i] + W[1] * V[1][i] + W[2] * V[2][i] + W[3] * V[3][i] + vw[i]; aF[i] = v > 1 ? 1 : v; if (h) { P[i * 3] += N[i * 3] * h; P[i * 3 + 1] += N[i * 3 + 1] * h; P[i * 3 + 2] += N[i * 3 + 2] * h; } }
  normals(P, f.Q, N);
}
/* the ribbed band of the neck is the one of the approved shirt: the same function, cut off just under its seam */
function bandGeo(h) {
  const g = M.mesh(M.tee, [-1.05, -1.25, -1.15], [1.05, 0.55, 1.05], h), P = g.attributes.position.array, I = g.index.array, J = [], out = i => Math.hypot(P[i * 3], P[i * 3 + 1] + 0.02, P[i * 3 + 2] + 0.12) - 0.660;
  for (let t = 0; t < I.length; t += 3) if (Math.min(out(I[t]), out(I[t + 1]), out(I[t + 2])) < 0.150) J.push(I[t], I[t + 1], I[t + 2]); g.setIndex(J); return g;
}
/* Folds of the shirt, drawn: each family has fixed lines on the cloth (a height: ridge over 0, valley under 0; and a mark for the dark of the valley) and wakes with the movement. Lengths in units: 0.0086 is 1 mm.
   0 and 1: rings around the sleeve (his right, his left), close together at the inner side, fading to the outside. 2 and 3: long folds from the armpit to the collar (right, left). The waist has its own few folds, which shift with the lift and the turn (WAIST, in wrinkle) */
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bump = (x, s) => Math.exp(-(x * x) / (s * s));
const PITF = [[0.02, 1.60, 0.064, 0.80], [0.34, 1.75, 0.072, 1], [0.68, 1.62, 0.068, 1]];      // angle over the level line, length, width, strength
const WAIST = [[-0.96, -3.52, -0.46, 0.46, 1.0, 0.24, -0.20, 0.9], [-0.46, -4.16, -0.20, 0.50, 0.7, 0.12, -0.10, 1.3], [1.04, -3.92, 0.28, 0.52, 0.9, 0.05, 0.06, 1.6]];      // place, angle, half length, strength; with the lift: way up, more slope; with the turn: way to the side
function foldFields(R, K, SL) {
  const n = R.length / 3, H = [0, 1, 2, 3].map(() => new Float32Array(n)), V = [0, 1, 2, 3].map(() => new Float32Array(n)), wa = [], hw = new Float32Array(n), vw = new Float32Array(n), dot = (a, b, c, v) => a * v[0] + b * v[1] + c * v[2];
  for (let i = 0; i < n; i++) {
    const x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2], neck = K[i * 4], cut = K[i * 4 + 1]; if (K[i * 4 + 3] > 0.02) continue; const k = x < 0 ? 0 : 1, f = k ? SL.L : SL.R, g = k ? 1 : -1;
    if (cut < 1.35) {      // the rings: lines that fan out from a place inside of the arm
      const a = x - f.S[0], b = y - f.S[1], c = z - f.S[2], s = dot(a, b, c, f.d), th = Math.atan2(dot(a, b, c, f.e2), -dot(a, b, c, f.e1)); let w = th - (k ? 0.45 : 0.75); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI; const u = 0.55 * Math.abs(w);
      const ph = Math.atan2(s - 0.92, u + 0.40) * (k ? 18.5 : 23) + 0.55 * Math.sin(2.1 * th + 1.3 + k) + 0.30 * Math.sin(5.0 * s + 2 * k), q = 0.5 + 0.5 * Math.cos(ph), m = sst(0.34, 0.60, s) * sst(0.10, 0.32, cut) * (1 - sst(0.62, 1.42, u)) * (0.80 + 0.20 * Math.sin(3.1 * s + 5 * th + k)), h = 1 - (1 - q) * (1 - q);
      H[k][i] = (k ? 0.036 : 0.034) * m * (h - 0.42); V[k][i] = m * Math.pow(1 - q, 2.6); }
    if (z > -0.1 && neck > 0.16) for (const k2 of [0, 1]) {      // from the armpit toward the collar
      const P = (k2 ? SL.L : SL.R).pit, s2 = k2 ? -1 : 1, a = (x - P[0]) * s2, b = y - P[1], r = Math.hypot(a, b); if (r > 1.8 || a < -0.12) continue; const an = Math.atan2(b, a);
      for (const [a0, len, w, am] of PITF) { const c = r * (an - a0) - 0.10 * r * r - 0.03 * Math.sin(3 * r + a0 * 4), m = am * sst(0.10, 0.42, r) * (1 - sst(len - 0.62, len, r)) * sst(0.18, 0.42, neck) * sst(-0.1, 0.25, z), w2 = w * (0.85 + 0.35 * r); H[2 + k2][i] += 0.062 * m * (bump(c, w2 * 1.05) - 0.60 * bump(c + 1.7 * w2, w2 * 1.1)); V[2 + k2][i] += 0.85 * m * bump(c + 1.6 * w2, w2 * 0.98); } }
    if (y < -2.3 && z > -0.2) wa.push(i, x, y, sst(-0.2, 0.25, z));
  }
  return { H, V, wa: Float32Array.from(wa), hw, vw };
}
export function createBody(add, body, D, mat) {
  const DR = D.get('drive'), n1 = D.arrays['shirt.rest'].n / 3, n2 = D.arrays['arms.rest'].n / 3, set3 = [];
  const mk = (key, n, def, o) => { const f = new Fine(D.get(key + '.quad'), n), g = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)), rest = f.still(D.get(key + '.rest'), 3), mark = f.still(D.get(key + '.mark'), 4); A('position', f.P, 3); A('normal', f.N, 3); A('aRest', rest, 3); A('aM', mark, 4); const FF = key === 'shirt' ? foldFields(rest, mark, D.sleeve) : null, aF = new Float32Array(f.n), HF = D.arrays[key + '.form'] ? D.get(key + '.form') : null; if (FF) A('aF', aF, 1); g.setIndex(new THREE.BufferAttribute(f.tri(), 1)); const m = add(body, g, def, o), pos = D.get(key + '.pos'), C = new Float32Array(n * 3); set3.push((i, u) => { const a = i * n * 3, b = a + n * 3; for (let j = 0; j < C.length; j++) C[j] = pos[a + j] + (pos[b + j] - pos[a + j]) * u; f.move(C); if (HF) grow(f, HF); if (FF) wrinkle(f, FF, aF, DR.subarray(i * 4, i * 4 + 4), DR.subarray(i * 4 + 4, i * 4 + 8), u), g.attributes.aF.needsUpdate = true; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }); return m; };
  mk('shirt', n1, 'CLOTH SHIRT RESTP FLIP', mat.tee); const arms = mk('arms', n2, 'SKIN ARMS RESTP', {});
  { const h = D.hand, V = (a, k, T) => { const o = []; for (let i = 0; i < a.length; i += k) o.push(new T(...a.slice(i, i + k))); return { value: o }; }, u = arms.userData.main.uniforms; Object.assign(u, { uHJ: V(h.j, 4, THREE.Vector4), uHD: V(h.d, 3, THREE.Vector3), uHU: V(h.u, 3, THREE.Vector3), uHK: { value: h.k }, uNC: V(h.nc, 4, THREE.Vector4), uND: V(h.nd, 4, THREE.Vector4), uNU: V(h.nu, 3, THREE.Vector3), uHW: V(h.w, 3, THREE.Vector3), uRise: { value: 0 } }); }      // joints and nails at rest, for the lines of the hands
  add(body, bandGeo(mat.bandStep || 0.0165), 'CLOTH SHIRT BAND', mat.tee);
  /* the phone: a slab with round edges, the glass to him, two lenses on its back */
  const [w, hh, d] = D.phoneSize, ph = new THREE.Group(); ph.matrixAutoUpdate = false; ph.visible = false; body.add(ph); {      // R12: his hands are empty and outside the picture
    const bv = 0.014, r = 0.165 * w, s = new THREE.Shape(), a = w / 2 - bv, b = hh / 2 - bv; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const slab = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 5, curveSegments: 14 }); slab.translate(0, 0, -(d - 2 * bv) / 2); add(ph, slab, 'PHONE SLAB', { c: [0.060, 0.075, 0.105], r: 0.34 });
    const scr = new THREE.PlaneGeometry(w * 0.925, hh * 0.960); scr.translate(0, 0, d / 2 + 0.0015); add(ph, scr, 'GLASS USEUV', { c: [0.52, 0.60, 0.68], r: 0.2 });
    const q0 = 0.112 * w / 0.75, pad = new THREE.Shape(), pw = 0.30 * w, pr = 0.10 * w; pad.moveTo(-pw / 2 + pr, -pw); pad.lineTo(pw / 2 - pr, -pw); pad.quadraticCurveTo(pw / 2, -pw, pw / 2, -pw + pr); pad.lineTo(pw / 2, pw - pr); pad.quadraticCurveTo(pw / 2, pw, pw / 2 - pr, pw); pad.lineTo(-pw / 2 + pr, pw); pad.quadraticCurveTo(-pw / 2, pw, -pw / 2, pw - pr); pad.lineTo(-pw / 2, -pw + pr); pad.quadraticCurveTo(-pw / 2, -pw, -pw / 2 + pr, -pw);
    const X = w * 0.27, Y = hh * 0.33, back = -d / 2;
    { const g = new THREE.ExtrudeGeometry(pad, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3 }); g.rotateY(Math.PI); add(ph, g, 'PHONE', { c: [0.066, 0.082, 0.114], r: 0.30 }).position.set(X, Y, back + 0.002); }
    for (const q of [0.5, -0.5]) { const y = Y + q * pw * 0.98, e = add(ph, new THREE.CylinderGeometry(q0 * 0.80, q0 * 0.84, 0.030, 40).rotateX(Math.PI / 2), 'PHONE', { c: [0.010, 0.011, 0.014], r: 0.14 }); e.position.set(X, y, back - 0.022); add(ph, new THREE.TorusGeometry(q0 * 0.82, 0.011, 12, 48), 'PHONE', { c: [0.22, 0.25, 0.30], r: 0.24 }).position.set(X, y, back - 0.036); add(ph, new THREE.CylinderGeometry(q0 * 0.36, q0 * 0.36, 0.006, 24).rotateX(Math.PI / 2), 'PHONE', { c: [0.035, 0.045, 0.085], r: 0.08 }).position.set(X, y, back - 0.039); } }
  const PH = D.get('phone'), v = () => new THREE.Vector3(), x = v(), y = v(), z = v(), c = v(), last = D.moments - 1;
  return { phone: ph, phoneSize: [w, hh, d], rise: () => arms.userData.main.uniforms.uRise.value, set(t) {
    const s = Math.min(Math.max(t * D.fps - D.first, 0), last - 1e-6), i = Math.floor(s), u = s - i; for (const f of set3) f(i, u); arms.userData.main.uniforms.uRise.value = DR[i * 4 + 1] + (DR[i * 4 + 5] - DR[i * 4 + 1]) * u;
    const L = j => PH[i * 12 + j] + (PH[i * 12 + 12 + j] - PH[i * 12 + j]) * u; c.set(L(0), L(1), L(2)); z.set(L(9), L(10), L(11)).normalize(); y.set(L(6), L(7), L(8)); y.addScaledVector(z, -y.dot(z)).normalize(); x.crossVectors(y, z); ph.matrix.makeBasis(x, y, z).setPosition(c); ph.matrixWorldNeedsUpdate = true;
  } };
}
