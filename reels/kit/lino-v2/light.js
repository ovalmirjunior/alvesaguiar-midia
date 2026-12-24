// Light of the shot: radiance as a function of direction, and the directions drawn from it.
import { rng } from './sdf.js';

/* environment radiance as a function of direction; the light samples are drawn from it */
const nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const LOBES = [
  [nrm([0.84, 0.42, 0.36]), 0.44, [1.0, 0.785, 0.565], 12.4],        // window key from the right
  [nrm([-0.20, 0.30, 0.92]), 0.75, [1.0, 0.92, 0.84], 0.34],     // soft fill from the room
  [nrm([0.70, 0.42, -0.58]), 0.28, [1.0, 0.80, 0.55], 18],       // rim behind his left shoulder
  [nrm([-0.80, 0.45, -0.42]), 0.30, [0.92, 0.92, 0.95], 2.0]     // thin rim on the shadow side
];
function L(d) {
  const a = 0.098 + 0.08 * d[1] + 0.04 * d[2] + 0.06 * d[0], c = [a * 1.0, a * 0.91, a * 0.80].map(x => Math.max(0.02, x));
  for (const [ax, s, col, k] of LOBES) { const an = Math.acos(Math.min(1, dot(d, ax))), w = k * Math.exp(-(an * an) / (s * s)); for (let i = 0; i < 3; i++) c[i] += col[i] * w; }
  return c;
}
export function lights(n) {
  const NU = 128, NV = 64, w = [], cu = []; let sum = 0;
  const dir = (u, v) => { const y = 1 - 2 * v, r = Math.sqrt(Math.max(0, 1 - y * y)), p = u * 2 * Math.PI; return [r * Math.cos(p), y, r * Math.sin(p)]; };
  for (let j = 0; j < NV; j++) { let s = 0; const row = []; for (let i = 0; i < NU; i++) { const c = L(dir((i + 0.5) / NU, (j + 0.5) / NV)), l = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1; s += l; row.push(s); } w.push(row); sum += s; cu.push(sum); }
  const out = [];
  for (let k = 0; k < n; k++) {
    const u = (0.5 + (k + 1) * 0.7548776662466927) % 1, v = (k + 0.5) / n; let j = 0; while (cu[j] < v * sum && j < NV - 1) j++;
    const row = w[j], tot = row[NU - 1], fv = (v * sum - (j ? cu[j - 1] : 0)) / tot; let i = 0; while (row[i] < u * tot && i < NU - 1) i++;
    const a = i ? row[i - 1] : 0, fu = (u * tot - a) / (row[i] - a), d = dir((i + fu) / NU, (j + Math.min(1, Math.max(0, fv))) / NV), c = L(d), pdf = (row[i] - a) / sum * NU * NV / (4 * Math.PI);
    out.push({ d, c: c.map(x => x / pdf / (n / (n / 3)) ) });
  }
  // spread: neighbours in the list go to different samples
  const R = rng(5); for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

