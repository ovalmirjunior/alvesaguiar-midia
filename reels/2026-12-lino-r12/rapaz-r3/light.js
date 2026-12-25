// Light of the shot: radiance as a function of direction, and the directions drawn from it.
import { rng } from './sdf.js';

/* environment radiance as a function of direction; the light samples are drawn from it */
const nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// He looks to the left, to Seu Lino. So the face is modelled from that side, by the soft daylight of a second window, and the warm window at the right gives the edge: hair, ear, side of the neck.
const LOBES = [
  [nrm([0.62, 0.44, -0.65]), 0.34, [1.0, 0.78, 0.52], 15.0],       // the warm window, at the right and behind him: the edge of hair, ear and neck. It stands so far back that it does not reach the cheek beside the beard: there only its red would come through the skin
  [nrm([-0.34, 0.58, 0.76]), 0.50, [1.0, 0.915, 0.82], 5.4],     // the key: soft daylight from the side of Seu Lino, high, on the front of the face
  [nrm([0.70, 0.30, 0.62]), 0.60, [0.90, 1.00, 0.87], 1.00],      // the light that the room throws back, on the side of the near cheek: nearly white, so that the shade beside the beard keeps the colour of skin. Not lower than this: under the window stands the invisible sill of room.js, and a lower light throws its edge as a hard line on the neck
  [nrm([-0.78, 0.44, -0.46]), 0.25, [0.76, 0.87, 1.0], 12.5]       // a weak cool edge on the far side: it takes the profile off the wall
];

// The lamps of the home are off (R11): he holds his phone, and its screen lights the face from below; the light of the street comes in at the left and gives the far edge
const DARK = [
  [nrm([-0.20, -0.42, 0.88]), 0.42, [0.62, 0.84, 1.0], 3.7],
  [nrm([-0.80, 0.34, -0.42]), 0.30, [0.52, 0.68, 1.0], 6.0],
  [nrm([0.66, 0.40, 0.62]), 0.70, [0.50, 0.66, 1.0], 0.16],
  [nrm([0.62, 0.44, -0.65]), 0.34, [0.52, 0.68, 1.0], 2.6]
];
// The room of Seu Lino, the visitor's side: he looks to the right, to Seu Lino, and there stands the window. So the soft daylight comes from the side to which he looks, high; the near side of his face lies in a warm half shade that keeps the colour of skin; two edges take hair and shoulders off the dark bookcase
const VISIT = [
  [nrm([0.70, 0.44, -0.56]), 0.34, [1.0, 0.80, 0.56], 11.0],
  [nrm([0.64, 0.52, 0.57]), 0.50, [1.0, 0.922, 0.83], 6.6],
  [nrm([-0.52, 0.34, 0.78]), 0.66, [1.0, 0.95, 0.88], 1.45],
  [nrm([-0.78, 0.50, -0.40]), 0.27, [0.92, 0.93, 1.0], 9.5]
];
let DAY = LOBES;
const phone = d => { if (!night) return [0, 0, 0]; const [ax, s, col, k] = DARK[0], an = Math.acos(Math.min(1, dot(d, ax))), w = k * Math.exp(-(an * an) / (s * s)); return col.map(x => x * w); };
let night = false, BASE = 1, FILL = [1, 1, 1];      // what a set may change: the even light, and the colour of the third lobe
function L(d) {
  if (night) { const a = 0.034 + 0.014 * d[1], c = [a * 0.62, a * 0.80, a * 1.10]; for (const [ax, s, col, k] of DARK) { const an = Math.acos(Math.min(1, dot(d, ax))), w = k * Math.exp(-(an * an) / (s * s)); for (let i = 0; i < 3; i++) c[i] += col[i] * w; } return c; }
  const a = BASE * (0.070 + 0.05 * d[1] + 0.03 * d[2] + 0.03 * d[0]), c = [a * 1.0, a * 0.95, a * 0.88].map(x => Math.max(0.02, x));
  for (const [ax, s, col, k] of DAY) { const an = Math.acos(Math.min(1, dot(d, ax))), w = k * Math.exp(-(an * an) / (s * s)); for (let i = 0; i < 3; i++) c[i] += (ax === DAY[2][0] ? FILL[i] : 1) * col[i] * w; }
  return c;
}
export function lights(n, set, off) {
  night = !!off; DAY = set?.day === 'visit' ? VISIT : LOBES;
  const lim = x => Math.min(1.1, Math.max(0.9, x)); BASE = lim(set?.base ?? 1); FILL = (set?.fill ?? [1, 1, 1]).map(lim);      // the key and the two edges stay: they are his face
  const NU = 128, NV = 64, w = [], cu = []; let sum = 0;
  const dir = (u, v) => { const y = 1 - 2 * v, r = Math.sqrt(Math.max(0, 1 - y * y)), p = u * 2 * Math.PI; return [r * Math.cos(p), y, r * Math.sin(p)]; };
  for (let j = 0; j < NV; j++) { let s = 0; const row = []; for (let i = 0; i < NU; i++) { const c = L(dir((i + 0.5) / NU, (j + 0.5) / NV)), l = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1; s += l; row.push(s); } w.push(row); sum += s; cu.push(sum); }
  const out = [];
  for (let k = 0; k < n; k++) {
    const u = (0.5 + (k + 1) * 0.7548776662466927) % 1, v = (k + 0.5) / n; let j = 0; while (cu[j] < v * sum && j < NV - 1) j++;
    const row = w[j], tot = row[NU - 1], fv = (v * sum - (j ? cu[j - 1] : 0)) / tot; let i = 0; while (row[i] < u * tot && i < NU - 1) i++;
    const a = i ? row[i - 1] : 0, fu = (u * tot - a) / (row[i] - a), d = dir((i + fu) / NU, (j + Math.min(1, Math.max(0, fv))) / NV), c = L(d), pdf = (row[i] - a) / sum * NU * NV / (4 * Math.PI);
    out.push({ d, c: c.map(x => x / pdf / (n / (n / 3)) ), p: phone(d).map(x => x / pdf / (n / (n / 3)) ) });      // p: the part of c that comes from the screen of his phone
  }
  // spread: neighbours in the list go to different samples
  const R = rng(5); for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

