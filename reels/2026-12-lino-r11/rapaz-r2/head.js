// The head of the young man, from the inside out: bones, then muscle and fat, then skin with nose, lips, lids and ears.
// Units: 2.25 = the width of the face at the cheekbones (137 mm), so 1 mm = 0.0164. y goes up, z to the front, ax = |x|.
import { clamp, mix, sstep, smin, smax, gauss, len2, len3, ell, sell, cone, seg2 } from './sdf.js';
import { brain } from './vault.js';

export let L = null, EYE = null, LID = null, MOUTH = null;
export const TMJ = { y: 1.90, z: -0.20 };       // the axis of the jaw joint, in front of the ear canal
export function useLook(look) {
  L = look;
  EYE = { x: L.eyeSpacing, y: L.eyeY, z: L.eyeZ, r: 0.375 * L.eyeSize, k: L.eyeSize };
  // Eye opening, as angles about the x axis of the eye, in an eye of radius .375 (k scales it; .0313 is 1 mm in an eye of life size). It is modelled at rest; the vertex shader slides the lids from there.
  // xi, xo: the inner and the outer corner; base: how far the corners stand under the pupil; pu, pl: where the upper margin is highest and the lower one lowest (part of the half width, + to the ear)
  // close: where the lids meet, 0 at the lower margin .. 1 at the upper one; ri: radius of the iris on the eyeball; bulge: height of the cornea
  LID = { xi: (L.eyeSpacing - L.eyeInner) / L.eyeSize, xo: 0.355 * L.eyeWidth, up: 0.380 * L.eyeOpen, lo: 0.440 * L.eyeOpen, base: 0.05, pu: -0.11, pl: 0.18, close: 0.22, skin: 0.432, ri: 0.146 * L.irisSize, bulge: 0.028 };
  // the mouth is modelled open, with an upper and a lower lip; the vertex shader closes it (as the lids do)
  MOUTH = { y: L.mouthY, gap: 0.15, w: L.mouthWidth, up: L.lipUpper, lo: L.lipLower, a: L.mouthWidth - 0.045, b: 0.088 };      // a, b: half axes of the opening in the mesh, an ellipse around cenY(ax)
}
// The lids lie on a shell around the eyeball that is longer to the nose than the eyeball is: lidS gives the place on it. The two lid margins at x (eye space, + to the ear) and the fold
// over the upper one (foldT), all as angles; the same functions stand in shaders.js (lidS, lidU, lidL, foldT). Change both together.
const lidX = x => clamp(x < 0 ? x / LID.xi : x / LID.xo, -1, 1), arc = (u, c, pi, qi, po, qo) => { const s = u < c ? (c - u) / (1 + c) : (u - c) / (1 - c); return Math.pow(Math.max(0, 1 - Math.pow(s, u < c ? pi : po)), u < c ? qi : qo); };
export const lidS = x => x < 0 ? x + 0.55 * x * x : x - 0.04 * x * x, lidU = x => -LID.base + (LID.up + LID.base) * arc(lidX(x), LID.pu, 2.0, 0.46, 2.2, 0.42), lidL = x => -LID.base - (LID.lo - LID.base) * arc(lidX(x), LID.pl, 1.9, 0.62, 2.1, 0.50);
export const foldT = x => -LID.base + (LID.up + LID.base + L.lidCrease) * Math.exp(-(x < 0 ? Math.pow(-x / (LID.xi + 0.07), 2.4) : Math.pow(x / (LID.xo - 0.008), 2.05))), lidR = x => LID.skin - 0.022 * sstep(0.14, 0.40, x) + 0.062 * sstep(0.12, 0.46, -x);      // the fold of the upper lid; the radius of the shell
export const cornea = (x, y, z) => { const r = len3(x, y, z) || 1, q = z > 0 ? len2(x, y) / r / (LID.ri / 0.375 * 1.12) : 9; return q < 1 ? LID.bulge * (1 - q * q) ** 2 : 0; };      // the cornea stands out of the eyeball

/* ---------- 1. bones ----------
A skull has 22 bones. Each one is a function of its own in `bone`: 8 of the brain case (frontal, parietal x 2, temporal x 2, occipital, sphenoid, ethmoid)
and 14 of the face (nasal x 2, lacrimal x 2, zygomatic x 2, maxilla x 2, palatine x 2, inferior concha x 2, vomer, mandible). A pair is one function, called with x of its side.
The bones of the vault are cut out of one vault along the seams (sutures). Sizes in mm x 0.0164. */
const JX = () => L.jawWidth - 0.228;                                                    // x of the bone at the jaw angle: skin there minus 10 mm and half the bone; the jaw angles stand 0.76 of the cheekbones apart (men: 106.0 of 137.6 mm)
const pl = (ax, y, z, nx, ny, nz, px, py, pz) => (ax - px) * nx + (y - py) * ny + (z - pz) * nz;      // a plane: normal and one point
export const jawEdge = z => L.chinY + 0.128 + 0.475 * Math.max(0, 0.90 - z);            // the lower edge of the jaw bone: 25 degrees, 6 to 8 mm over the edge of the skin
const jawBack = y => -0.150 - 0.125 * (y - 1.07);                                       // the back edge of the ramus: with the lower edge it makes an angle of 122 degrees
// the arch of the lips and of the inside of the mouth, seen from above half an ellipse: z of its front at x
const AR = { z: 0.44, rx: 0.52, rz: 0.625 };
export const archZ = ax => AR.z + AR.rz * Math.sqrt(Math.max(0, 1 - (ax / AR.rx) ** 2));
const g3b = (x, y, z, cx, cy, cz, a, b, c) => { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; return Math.exp(-(x * x + y * y + z * z)); };
// No face is the same left and right. Fixed differences at asym = 1, in units (0.0164 is 1 mm): left jaw angle lower, right cheekbone fuller, right brow ridge higher, bridge of the nose to the left
export const UNEVEN = { jaw: 0.041, cheek: 0.024, brow: 0.027, nose: 0.030, chin: 0.014 };
const warp = (x, y, z) => { const A = L.asym; if (!A) return [x, y, z];
  return [x - A * (UNEVEN.nose * gauss(y - 2.06, 0.20) * sstep(0.72, 0.92, z) + UNEVEN.chin * gauss(y - 0.62, 0.30) * sstep(0.4, 0.8, z)),
    y + A * (UNEVEN.jaw * sstep(0.15, 0.65, x) * gauss(y - 1.0, 0.42) * sstep(0.85, 0.25, z) - UNEVEN.brow * sstep(0.05, 0.40, -x) * gauss(y - 2.62, 0.20) * sstep(0.4, 0.7, z)), z]; };

/* teeth: single crowns on one arch, with the sizes of real ones: w width, h height of the crown, e how much longer (+) the tooth is, r how much it is turned */
const TA = { z: 0.41, rx: 0.500, rz: 0.640, p: 2.60 }, ARC = (() => { const o = [0], X = a => TA.rx * Math.pow(Math.max(0, Math.sin(a)), 2 / TA.p), Z = a => TA.rz * Math.pow(Math.max(0, Math.cos(a)), 2 / TA.p); for (let i = 1; i <= 200; i++) { const a = (i - 1) / 200 * Math.PI / 2, b = i / 200 * Math.PI / 2; o.push(o[i - 1] + len2(X(b) - X(a), Z(b) - Z(a))); } return o; })();
const sArch = (ax, dz, rx, rz, p) => { const u = Math.max(1e-5, ax / rx), w = Math.max(1e-5, dz / rz), s = Math.pow(u, p) + Math.pow(w, p), k = Math.pow(s, 1 / p), g = k / s; return (k - 1) / Math.max(0.3, len2(Math.pow(u, p - 1) / rx * g, Math.pow(w, p - 1) / rz * g)); };
const arcL = (ax, z) => { const a = clamp(Math.atan2(Math.pow(ax / TA.rx, TA.p / 2), Math.pow(Math.max(1e-4, z - TA.z) / TA.rz, TA.p / 2)) / (Math.PI / 2), 0, 1) * 200, q = Math.min(199, Math.floor(a)); return ARC[q] + (ARC[q + 1] - ARC[q]) * (a - q); };      // way along the arch from the middle
export const TOOTH = {      // central and lateral incisor, canine, two premolars, two molars
  up: { y: 1.118, s: 1, in: 0, w: [0.144, 0.108, 0.125, 0.115, 0.112, 0.164, 0.155], h: [0.167, 0.150, 0.180, 0.142, 0.136, 0.126, 0.120], e: [0, -0.016, 0.008, -0.010, -0.016, -0.022, -0.028], r: [0.03, -0.05, 0, 0, 0, 0, 0], l: [-0.02, 0.34, 0.05, 0, 0.05, 0, 0] },
  low: { y: 1.152, s: -1, in: 0.036, w: [0.089, 0.094, 0.112, 0.115, 0.117, 0.180, 0.172], h: [0.148, 0.152, 0.175, 0.142, 0.135, 0.123, 0.118], e: [0, -0.003, 0.010, -0.012, -0.018, -0.024, -0.030], r: [0.16, -0.10, 0, 0, 0, 0, 0], l: [-0.06, 0.05, 0.12, 0, 0, 0, 0] } };
for (const R of Object.values(TOOTH)) { let s = 0; R.c = R.w.map(w => (s += w) - w / 2); }
const near = (l, R) => { let i = 0; while (i < 6 && l > R.c[i] + R.w[i] / 2) i++; return [i, (l - R.c[i]) / R.w[i]]; };
const roots = (l, R) => { const [i, u] = near(l, R); return Math.exp(-(u * u) / 0.075) * (i === 2 ? 1.5 : i > 4 ? 0.5 : 1); };      // the roots show as soft ridges in the bone
export function teeth(x, y, z, R) {
  const ax = Math.abs(x), n = sArch(ax, z - TA.z, TA.rx, TA.rz, TA.p) + R.in, far = Math.max(Math.abs(y - R.y - R.s * 0.08) - 0.20, n - 0.03, 0.28 - z); if (far > 0.06) return far + 0.06;
  const l = arcL(ax, z), A = L.asym; let d = 9;
  for (let i = 0; i < 7; i++) { const w = R.w[i], m = l - R.c[i]; if (Math.abs(m) > w) continue;
    const mol = i > 2, t = (y - R.y) * R.s / R.h[i] + R.e[i] / R.h[i], hw = w / 2 * (1 - 0.13 * sstep(0.35, 1.05, t)) - 0.0008, u = m / hw, N = n + (x < 0 ? R.r[i] : R.l[i]) * A * m;
    const f = N + 0.013 * u * u + 0.050 * (t - 0.62) ** 2 * (t > 0.62 ? 0.8 : 1) + 0.002 + 0.25 * Math.max(0, t - 1), back = -(N + (mol ? 0.150 : mix(0.035, 0.115, clamp(t, 0, 1))));
    const cut = -t * R.h[i] + (mol ? 0.006 * Math.cos(u * (i > 4 ? 9.4 : 6.2)) : i === 2 ? 0.020 * Math.abs(u) : 0.004 * u * u);      // cusps, the point of the canine
    d = Math.min(d, smax(smax(Math.abs(m) - hw, smax(f, back, 0.030), 0.024), smax(cut, (t - 1.30) * R.h[i], 0.01), 0.022)); }
  return d; }

/* the vault and its seams */
const curve = K => { const n = K.length, m = K.map((k, i) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }), t0 = K[0][0], t1 = K[n - 1][0], T = new Float64Array(130);      // a smooth curve through points [t, v]
  for (let q = 0; q < 130; q++) { const t = Math.min(t1, t0 + (t1 - t0) * q / 128); let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u; T[q] = (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * K[i + 1][1] + (u3 - u2) * h * m[i + 1]; }
  return t => { const q = clamp((t - t0) / (t1 - t0), 0, 1) * 128, i = Math.floor(q); return T[i] + (T[i + 1] - T[i]) * (q - i); }; };
const lineD = (P, u, v) => { let d = 9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, seg2(u, v, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1])); return d; };      // distance to a line of points
const fine = (K, n) => { const o = []; for (let i = 0; i < K.length - 1; i++) for (let q = 0; q < n; q++) { const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], e = K[Math.min(K.length - 1, i + 2)], t = q / n; o.push([0, 1].map(k => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k] + t * (3 * (b[k] - c[k]) + e[k] - a[k]))))); } o.push(K[K.length - 1]); return o; };      // more points on a smooth line
const poly = (P, u, v) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = u - P[i][0], wy = v - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t, a = v >= P[i][1], b = v < P[j][1], c = ex * wy > ey * wx; d = Math.min(d, bx * bx + by * by); if ((a && b && c) || (!a && !b && !c)) s = -s; } return s * Math.sqrt(d); };      // distance to a closed outline, under 0 inside
const TL = curve([[-1.05, 2.92], [-0.75, 3.13], [-0.45, 3.22], [-0.10, 3.19], [0.18, 3.07], [0.40, 2.88], [0.55, 2.69], [0.66, 2.50], [0.75, 2.30]]);      // height of the temporal line at z
const vault = (x, y, z) => { const ax = Math.sqrt(x * x + 0.006), A = L.asym;
  let d = brain(x / L.headWidth, y, z);                                                                // the measured form (vault.js)
  d -= 0.014 * A * (x < 0 ? 1 : -1) * sstep(0.2, 0.6, ax) * g3b(ax, y, z, 0.94, 3.15, -0.95, 0.44, 0.40, 0.46);      // one side of the back is a little fuller
  d -= 0.026 * g3b(x, y, z, 0, 2.22, -1.72, 0.16, 0.09, 0.24);      // the small knob at the back of the head
  { const e = (TL(z) - y) * mix(0.86, 0.60, sstep(0.10, 0.55, z)), on = sstep(0.40, 0.66, ax) * sstep(1.9, 2.2, y) * sstep(-0.80, 0.42, z); d += on * (0.020 * sstep(-0.01, 0.15, e) - 0.0085 * gauss(e + 0.010, 0.045)); }      // the temporal line: one soft ridge from the outer end of the brow up and back, where it fades; under it the muscle lay on the bone
  d -= 0.075 * g3b(ax, y, z, 0.92, 2.17, 0.02, 0.30, 0.26, 0.22);                                      // the temporal bone is full over the arch
  d = smax(d, -ell(ax, y, z, 1.23, 2.25, 0.415, 0.60, 0.62, 0.245), 0.065);                              // the deep hollow of the temple, behind the leg of the cheekbone
  d += A * (0.010 * Math.sin(x * 2.9 + 0.7) * Math.cos(y * 2.6 + 0.4) * Math.sin(z * 3.1 + 1.1) + 0.0035 * Math.sin(x * 9.1 + z * 4.0) * Math.sin(y * 8.3 - z * 5.0));      // no vault is a perfect form
  return d; };
const wig = t => 0.011 * Math.sin(t * 41) + 0.007 * Math.sin(t * 67 + 1) + 0.016 * Math.sin(t * 11 + 0.5);      // a seam is a fine zigzag
// the course of the seams, read from the measured skull: crown seam z at y, back seam y at |x|, and the outlines of the temporal bone and of the wing in the side view (z, y)
const CROWN = curve([[2.30, 0.33], [2.66, 0.30], [2.76, 0.29], [2.88, 0.25], [3.00, 0.235], [3.12, 0.205], [3.30, 0.165], [3.50, 0.135], [3.62, 0.105], [3.75, 0.075], [3.90, 0.01], [4.05, -0.05]]), BACK = curve([[0, 3.20], [0.10, 3.13], [0.20, 3.04], [0.30, 2.95], [0.45, 2.87], [0.60, 2.76], [0.70, 2.65], [0.80, 2.50], [0.87, 2.35], [0.93, 2.21], [1.10, 1.95]]);
const TEMP = [[-1.10, 2.21], [-0.95, 2.245], [-0.80, 2.32], [-0.67, 2.38], [-0.655, 2.47], [-0.58, 2.585], [-0.45, 2.66], [-0.31, 2.71], [-0.20, 2.705], [-0.08, 2.655], [0.02, 2.62], [0.12, 2.632], [0.20, 2.62], [0.205, 2.50], [0.25, 2.36], [0.225, 2.20], [0.12, 2.07], [0.10, 1.40], [-0.92, 1.40], [-0.98, 1.88], [-1.07, 2.04]];
const WING = [[0.20, 2.62], [0.30, 2.665], [0.36, 2.585], [0.44, 2.51], [0.55, 2.46], [0.60, 2.20], [0.52, 1.80], [0.10, 1.80], [0.12, 2.07], [0.225, 2.20], [0.25, 2.36], [0.205, 2.50]];
const SEAM = {      // under 0 inside the bone
  coronal: (ax, y, z) => 0.968 * (z - CROWN(y) + 0.8 * wig(ax * 0.7 + y * 0.9)),
  temporal: (ax, y, z) => Math.max(poly(TEMP, z + 0.30 * wig(y * 1.3), y + 0.32 * wig(z * 1.4)), 0.50 - ax),
  occipital: (ax, y, z) => Math.max(0.74 * (y - BACK(ax) - 1.2 * wig(ax * 1.6)), z + 0.92),
  sphenoid: (ax, y, z) => Math.max(poly(WING, z, y + 0.25 * wig(z)), 0.50 - ax) };
const part = (x, y, z, ...f) => smax(vault(x, y, z), Math.max(...f) + 0.0065, 0.018);
// the plate of the cheekbone and its arch, seen from above (x, z): its middle line, and the height of its lower and upper edge at z
const ZL = fine([[0.46, 0.838], [0.58, 0.805], [0.69, 0.742], [0.78, 0.655], [0.86, 0.530], [0.927, 0.375], [0.970, 0.215], [0.992, 0.055], [0.985, -0.10], [0.925, -0.27]], 3);
const ZLO = curve([[-0.34, 2.07], [-0.20, 2.03], [-0.08, 1.965], [0.05, 1.925], [0.20, 1.885], [0.30, 1.845], [0.40, 1.765], [0.50, 1.680], [0.60, 1.610], [0.70, 1.605], [0.80, 1.660], [0.88, 1.72]]), ZHI = curve([[-0.34, 2.20], [-0.20, 2.125], [-0.08, 2.06], [0.05, 2.020], [0.20, 2.005], [0.35, 1.995], [0.46, 2.010], [0.56, 2.050], [0.66, 2.030], [0.74, 1.965], [0.82, 1.930], [0.88, 1.92]]);
const cheekPlate = (ax, y, z) => smax(lineD(ZL, ax, z) - 0.044, Math.max(ZLO(z) - y, y - ZHI(z)) * 0.90, 0.050), archCut = (y, z) => (z - 0.28 - 1.05 * (y - 1.95)) * 0.69;      // archCut: over 0 the cheekbone, under 0 the temporal bone
const LEG = [curve([[1.90, 0.830], [2.10, 0.850], [2.22, 0.850], [2.34, 0.836], [2.48, 0.808]]), curve([[1.90, 0.575], [2.10, 0.585], [2.22, 0.592], [2.34, 0.625], [2.48, 0.672]]), curve([[1.90, 0.125], [2.10, 0.100], [2.22, 0.092], [2.34, 0.072], [2.48, 0.056]])];      // the leg up to the frontal bone: x and z of its middle, half its width

export const bone = {
  frontal: (x, y, z) => { const ax = Math.abs(x), sx = Math.sqrt(ax * ax + 0.004), B = L.browY - 2.63;
    let d = part(x, y, z, -SEAM.coronal(ax, y, z), -SEAM.temporal(ax, y, z), -SEAM.sphenoid(ax, y, z));
    const brow = smin(cone(sx, y, z, 0.07, 2.525 + B, 0.947, 0.42, 2.622 + B, 0.895, 0.070, 0.058), smin(cone(sx, y, z, 0.42, 2.622 + B, 0.895, 0.70, 2.555 + B, 0.752, 0.058, 0.050), smin(cone(sx, y, z, 0.70, 2.555 + B, 0.752, 0.812, 2.42, 0.662, 0.050, 0.040), cone(sx, y, z, 0.800, 2.46, 0.652, 0.755, 2.74, 0.545, 0.038, 0.018), 0.14), 0.09), 0.08);
    return smin3(d, brow, 0.24); },
  parietal: (x, y, z, s) => { const ax = Math.abs(x); return part(x, y, z, SEAM.coronal(ax, y, z), -SEAM.temporal(ax, y, z), -SEAM.occipital(ax, y, z), -SEAM.sphenoid(ax, y, z), -s * (x + wig(z * 1.5) * mix(0.7, 1.7, sstep(-0.5, -1.3, z)))); },
  temporal: (ax, y, z) => { let d = part(ax, y, z, SEAM.temporal(ax, y, z));
    d = smin(d, cone(ax, y, z, 0.79, 2.08, -0.67, 0.80, 1.80, -0.585, 0.185, 0.085), 0.16);              // mastoid
    d = smin(d, Math.max(cheekPlate(ax, y, z), archCut(y, z)), 0.10);                               // the back half of the cheekbone arch
    d = smin(d, cone(ax, y, z, 0.925, 2.13, -0.30, 0.93, 2.215, -0.62, 0.060, 0.045), 0.10);           // it runs on as a low crest over the ear
    d = smax(d, -len3(ax - 0.95, (y - 1.965) * 0.85, z + 0.445) + 0.062, 0.03);                         // the ear canal
    return smin(d, cone(ax, y, z, 0.70, 1.86, -0.38, 0.62, 1.60, -0.27, 0.045, 0.012), 0.05); },
  occipital: (x, y, z) => { const ax = Math.abs(x); return part(x, y, z, SEAM.occipital(ax, y, z), -SEAM.temporal(ax, y, z)); },
  sphenoid: (ax, y, z) => { const d = part(ax, y, z, SEAM.sphenoid(ax, y, z));      // the wing in the temple; the wall between temple and orbit; the wings behind the upper jaw
    return smin(d, ell(ax, y, z, 0.27, 1.70, 0.12, 0.11, 0.32, 0.17), 0.08); },
  ethmoid: (ax, y, z) => sell(ax, y, z, 0, 2.20, 0.46, 0.186, 0.25, 0.44, 4),                        // between the orbits
  lacrimal: (ax, y, z) => sell(ax, y, z, 0.140, 2.14, 0.810, 0.046, 0.150, 0.110, 4),
  nasal: (ax, y, z) => { const X = Math.sqrt(ax * ax + 0.0008), zf = NB(y); return smax(smax(X * 0.80 + (z - zf) * 0.60 - 0.014, (zf - z) * 0.60 - X * 0.80 - 0.050 , 0.02), Math.max(y - 2.455, 1.990 - 0.40 * X - y, X - 0.155), 0.018); },      // a small roof of two bones, 25 mm long, that goes forward and down
  // the cheekbone: a body with a front and a side plane, a slim leg up to the frontal bone, a slim arch back to the ear, a foot on the upper jaw
  zygomatic: (ax, y, z) => { let d = Math.max(cheekPlate(ax, y, z), -archCut(y, z)); d = smin(d, ell(ax, y, z, 0.730, 1.81, 0.655, 0.125, 0.130, 0.110), 0.10);
    const u = ax - LEG[0](y), v = z - LEG[1](y); return smin(d, smax(ell(u * 0.90 + v * 0.44, 0, v * 0.90 - u * 0.44, 0, 0, 0, 0.040, 1, LEG[2](y)), Math.max(y - 2.475, 1.98 - y), 0.03), 0.085); },
  // the upper jaw: it holds the teeth, stands beside the nose up to the frontal bone and carries the cheekbone
  maxilla: (x, y, z) => { const ax = Math.abs(x), t = clamp((y - 1.27) / 0.42, 0, 1), l = arcL(ax, z), R = TOOTH.up, [i] = near(l, R);
    const e = sArch(ax, z - TA.z, mix(0.484, 0.520, t), mix(0.612, 0.545, t * t), mix(2.6, 2.3, t)) - 0.0065 * roots(l, R) * sstep(0.75, 0.05, t), gum = R.y + R.h[i] - R.e[i] + 0.012 - 0.018 * roots(l, R);
    let d = smax(e, smax(gum - y, Math.max(y - 1.80, 0.27 - z), 0.20), 0.030);
    d = smin(d, smin(cone(ax, y, z, 0.32, 1.765, 0.762, 0.62, 1.800, 0.715, 0.135, 0.110), cone(ax, y, z, 0.655, 1.735, 0.655, 0.470, 1.480, 0.560, 0.080, 0.055), 0.10), 0.105);      // the front wall, and the crest that runs from the cheekbone down to the first molar
    d = smin(d, smin(cone(ax, y, z, 0.130, 2.39, 0.900, 0.176, 2.06, 0.928, 0.046, 0.055), smin(cone(ax, y, z, 0.176, 2.06, 0.928, 0.256, 1.75, 0.900, 0.055, 0.058), cone(ax, y, z, 0.256, 1.75, 0.898, 0.190, 1.575, 0.900, 0.058, 0.055), 0.05), 0.05), 0.085);      // the leg beside the nose, and the rim of the nose opening
    d = smin(d, smin(cone(ax, y, z, 0.225, 2.00, 0.908, 0.42, 1.900, 0.915, 0.045, 0.048), cone(ax, y, z, 0.42, 1.900, 0.915, 0.76, 1.900, 0.760, 0.048, 0.040), 0.06), 0.150);              // the lower rim of the orbit
    d = smax(d, -ell(ax, y, z, 0.475, 1.585, 0.930, 0.125, 0.135, 0.190), 0.10);                             // the hollow over the canine
    return smin(d, cone(ax, y, z, 0, 1.548, 0.94, 0, 1.582, 1.050, 0.056, 0.016), 0.07); },             // the small spine under the nose
  palatine: (ax, y, z) => sell(ax, y, z, 0.17, 1.42, 0.30, 0.16, 0.035, 0.10, 3),
  concha: (ax, y, z) => ell(ax, y, z, 0.165, 1.740, 0.640, 0.050, 0.030, 0.16),
  vomer: (x, y, z) => smax(Math.abs(x - 0.022 * L.asym * Math.sin((y - 1.55) * 7)) - 0.011, Math.max(Math.abs(y - 1.78) - 0.24, Math.abs(z - 0.62) - 0.24 - 0.12 * (1.98 - y)), 0.02),
  // the lower jaw is one bone: chin, body, angle, ramus, the joint head, the notch and the front horn, and the ridge that holds the teeth
  mandible: (x, y, z) => {
    const ax = Math.abs(x), sx = Math.sqrt(ax * ax + 0.002), X = sx - 0.068 * sstep(1.12, 1.52, y) * sstep(0.58, 0.40, z) + 0.040 * sstep(0.98, 0.70, y) * sstep(0.05, 0.40, ax);
    const q = jawC(X, z) - mix(0.056, 0.044, sstep(1.0, 1.35, y));
    const low = smax((EDGE(z) + L.chinY - y) * 0.903, jawBack(y) - z, 0.18), bd = Math.max(y - 1.000, 0.02 - z), rm = smax(z - 0.350 + 0.05 * (y - 1.3), (y - NOTCH(z)) * 0.80, 0.05);
    let d = smax(q, smax(low, smin(bd, rm, 0.22), 0.04), 0.070);
    d = smin(d, ell(ax, y, z, 0, L.chinY + 0.290, 0.925, 0.095, 0.125, 0.104), 0.13); d = smin(d, len3(sx - 0.140, y - L.chinY - 0.240, z - 0.895) - 0.070, 0.14);      // the chin: a raised middle and two small corners
    d = smin(d, smin(cone(ax, y, z, 0.735, 1.68, -0.165, 0.835, 1.865, -0.205, 0.048, 0.046), ell(ax, y, z, 0.848, 1.885, -0.205, 0.105, 0.058, 0.062), 0.05), 0.07);                       // the neck and the joint head
    const l = arcL(ax, z), R = TOOTH.low, [i] = near(l, R), n = sArch(ax, z - TA.z, TA.rx, TA.rz, TA.p) + R.in + 0.014 - 0.0055 * roots(l, R) * sstep(0.84, 0.96, y) + 0.20 * Math.max(0, 0.985 - y), gum = R.y - R.h[i] + R.e[i] - 0.010 + 0.016 * roots(l, R);
    d = smin(d, smax(smax(n, -n - 0.13, 0.05), smax(Math.max(y - gum, 0.26 - z), 0.82 - y, 0.08), 0.030), 0.13);      // the ridge with the roots of the teeth
    return smax(d, 0.022 - len3(ax - 0.395, y - 0.815, z - 0.765), 0.02); }                            // the hole of the nerve beside the chin
};
const NB = curve([[1.90, 1.262], [1.98, 1.212], [2.08, 1.147], [2.18, 1.080], [2.28, 1.012], [2.36, 0.968], [2.47, 0.952]]);      // the ridge of the nose bones: z at y; the skin lies 3 mm over its lower end
const EDGE = curve([[-0.40, 0.735], [-0.20, 0.640], [0.00, 0.553], [0.15, 0.480], [0.30, 0.404], [0.45, 0.330], [0.60, 0.262], [0.72, 0.216], [0.83, 0.180], [0.93, 0.162], [1.02, 0.170], [1.15, 0.200]]);      // the lower edge of the jaw over the chin line of the skin: almost straight, then a soft turn up at the chin
const NOTCH = curve([[-0.40, 1.94], [-0.22, 1.92], [-0.10, 1.83], [0.00, 1.735], [0.09, 1.675], [0.16, 1.655], [0.235, 1.690], [0.30, 1.800], [0.35, 1.875], [0.50, 1.880]]);      // the upper edge of the ramus: neck, notch, front horn
const JC = fine([[0, 0.918], [0.095, 0.912], [0.180, 0.886], [0.262, 0.828], [0.348, 0.722], [0.426, 0.605], [0.460, 0.512], [0.491, 0.420], [0.535, 0.320], [0.588, 0.215], [0.619, 0.110], [0.638, 0.010], [0.642, -0.10], [0.640, -0.26]], 4);      // the curve of the lower jaw, seen from above: a round U
const jawC = (x, z) => { const k = JX() / 0.667; let d = 9; for (let i = 0; i < JC.length - 1; i++) d = Math.min(d, seg2(x, z, JC[i][0] * k, JC[i][1], JC[i + 1][0] * k, JC[i + 1][1])); return d; };
// the orbit: a pyramid with a round-cornered square front, 37 mm wide, that hangs a little at its outer end; it gets narrower to the back and to the nose
const orbit = (ax, y, z) => { const q = clamp((z - 0.20) / 0.46, 0, 1), xi = 0.188, xo = mix(0.236, 0.797, Math.pow(q, 0.90)), hx = (xo - xi) / 2, u = ax - xi - hx, hy = mix(0.024, 0.292, Math.pow(q, 0.62)) + 0.022 * gauss(z - 0.68, 0.13), v = y - mix(2.27, 2.243, q) + 0.16 * u, a = Math.abs(u) / hx, b = Math.abs(v) / hy, s = Math.pow(a, 3) + Math.pow(b, 3); if (s < 1e-6) return Math.max(-Math.min(hx, hy), 0.06 - z);
  const k = Math.pow(s, 1 / 3), g = k / s; return Math.max((k - 1) / Math.max(len2(a * a / hx * g, b * b / hy * g), 1.2), 0.06 - z); };
// the seams between the bones of the face, as lines in the front view and in the side view
const seamsF = (x, ax, y, z) => { if (z > 0.55 && y < 2.55) { let s = Math.min(seg2(ax, y, 0.530, 1.930, 0.585, 1.80), seg2(ax, y, 0.585, 1.80, 0.700, 1.60)); s = Math.min(s, seg2(ax, y, 0.010, 2.445, 0.190, 2.425) + (z < 0.86 ? 1 : 0), seg2(ax, y, 0.098, 2.43, 0.140, 1.96) + (z < 0.86 ? 1 : 0)); s = Math.min(s, seg2(ax, y, 0.72, 2.445, 0.98, 2.425), seg2(x, y, 0, 2.44, 0.004, 2.00), seg2(x, y, 0, 1.55, 0.003, 1.33)); return s + 0.35 * Math.abs(wig(y + ax)); } return 9; };

// all bones in their places: for the anatomy picture and for the depth of the skin
export function skeleton(x0, y0, z) {
  const [x, y] = warp(x0, y0, z), ax = Math.abs(x), b = bone, s = x < 0 ? -1 : 1;
  let d = vault(x, y, z) + 0.017;                                                       // the inner side of the seams
  d = Math.min(d, b.parietal(x, y, z, s), b.occipital(x, y, z)); d = Math.min(d, b.frontal(x, y, z), b.sphenoid(ax, y, z), b.temporal(ax, y, z));
  let m = smin(b.maxilla(x, y, z), b.zygomatic(ax, y, z), 0.07); m -= L.asym * (UNEVEN.cheek * (x < 0 ? 1 : 0) * g3b(ax, y, z, 0.82, 1.86, 0.70, 0.25, 0.22, 0.30));
  d = smin(d, smin(m, b.nasal(ax, y, z), 0.065), 0.05); d = Math.min(d, b.ethmoid(ax, y, z));
  d = smax(d, -orbit(ax, y, z), 0.035);
  d = Math.min(d, b.lacrimal(ax, y, z));
  d = smax(d, -smin(ell(ax, y, z, 0.062, 1.700, 0.98, 0.138, 0.122, 0.46), ell(ax, y, z, 0.0, 1.86, 1.00, 0.095, 0.140, 0.44), 0.12), 0.014);      // nose opening
  d = Math.min(d, b.vomer(x, y, z), b.concha(ax, y, z), b.palatine(ax, y, z));
  d = smax(d, 0.020 - len3(ax - 0.440, y - 1.790, z - 0.919), 0.02);                       // the hole of the nerve under the orbit
  d += 0.010 * gauss(seamsF(x, ax, y, z), 0.011) + (ax > 0.8 ? 0.011 * gauss(archCut(y, z) + 0.3 * wig(y * 2), 0.012) * sstep(0.16, 0.12, Math.abs(y - 1.94)) : 0);
  d = Math.min(d, teeth(x, y, z, TOOTH.up)); return Math.min(d, b.mandible(x, y, z), teeth(x, y, z, TOOTH.low));
}
/* ---------- 2. muscle and fat ---------- */
// The three volumes that make a cheek, in units. malar: upper end, lower end (x, y, z), the two radii; buccal: centre and radii; layer: the even layer of fat and skin over them; join: how wide they melt into each other and into the face
export const PAD = { malar: [0.559, 1.785, 0.643, 0.494, 1.582, 0.752, 0.175, 0.171], buccal: [0.36, 1.501, 0.436, 0.365, 0.351, 0.133], masseter: [0.859, 1.728, 0.188, 0.723, 1.155, 0.189, 0.076, 0.043], layer: 0.024, join: [0.444, 0.403] };
export const soft = {
  temporalis: (ax, y, z) => ell(ax, y, z, 0.79, 2.42, 0.26, 0.155, 0.50, 0.50),
  masseter: (ax, y, z) => { const k = PAD.masseter; return smin3(cone(ax, y, z, k[0], k[1], k[2] + 0.14, k[3], k[4] - 0.01, k[5] + 0.107, k[6], k[7]), cone(ax, y, z, k[0], k[1], k[2] - 0.14, k[3], k[4], k[5] - 0.107, k[6], k[7]), 0.32) - 0.10 * (L.masseter - 1); },      // a flat slab from the arch to the jaw angle
  parotid: (ax, y, z) => ell(ax, y, z, 0.83, 1.56, -0.12, 0.15, 0.34, 0.17),
  malar: (ax, y, z) => { const k = PAD.malar; return cone(ax, y, z, k[0], k[1], k[2], k[3], k[4], k[5], k[6], k[7]) - 0.10 * (L.malarFat - 1); },      // the pad in front of the cheekbone: high and round, it runs down to the fold beside the nose
  buccal: (ax, y, z) => { const k = PAD.buccal; return ell(ax, y, z, k[0], k[1], k[2], k[3], k[4], k[5]) - 0.10 * (L.buccal - 1); },      // the deep pad between cheekbone, chewing muscle and mouth
  oris: (ax, y, z) => ell(ax, y, z, 0, 1.18, 0.50, 0.545, 0.40, 0.675),                 // ring muscle of the mouth over the dental arch
  mentalis: (ax, y, z) => ell(ax, y, z, 0, L.chinY + 0.245, 0.90, 0.255 * L.chinWidth, 0.185, 0.225),
  floor: (ax, y, z) => ell(ax, y, z, 0, 0.88, 0.30, 0.52, 0.30, 0.56)                    // under the tongue, between the two halves of the jaw
};
export function flesh(x, y, z) {                 // bones with their muscles and fat, still without skin
  const ax = Math.abs(x); let d = skeleton(x, y, z);
  for (const k in soft) d = smin(d, soft[k](ax, y, z), 0.035);
  return Math.min(d, len3(ax - EYE.x, y - EYE.y, z - EYE.z) - EYE.r);
}
/* ---------- 3. skin ---------- */
// The large form is one loft: at each height a half width, the depth of the middle line, a centre and a squareness. The numbers put the skin at the measured depth over the bones
// (tools/measure.mjs prints it): close at the brow, the cheekbone, the jaw edge and the chin, far at the cheek between them. The edge of the jaw is a real edge.
const KN = [        // y, half width of the front view, z of the middle line, z of the widest point, squareness, depth behind it
  [0.30, 0.560, 1.070, -0.02, 2.20, 0.34], [0.50, 0.653, 1.160, -0.02, 2.20, 0.34], [0.66, 0.700, 1.194, -0.01, 2.18, 0.35], [0.86, 0.778, 1.192, 0.00, 2.18, 0.36], [1.06, 0.890, 1.190, 0.02, 2.18, 0.41], [1.30, 0.972, 1.215, 0.04, 2.24, 0.44],
  [1.50, 1.024, 1.205, 0.07, 2.30, 0.50], [1.70, 1.066, 1.152, 0.10, 2.34, 0.52], [1.90, 1.100, 1.105, 0.12, 2.38, 0.54], [2.10, 1.084, 1.055, 0.12, 2.48, 0.55], [2.30, 1.045, 1.028, 0.11, 2.54, 0.55], [2.50, 1.005, 1.105, 0.10, 2.50, 0.55], [2.70, 0.965, 1.140, 0.10, 2.40, 0.55], [3.10, 0.90, 1.05, 0.10, 2.3, 0.55]];
const NT = 280, Y0 = 0.30, Y1 = 3.10, TB = [1, 2, 3, 4, 5].map(c => { const o = new Float64Array(NT + 2), n = KN.length, m = KN.map((k, i) => { const a = KN[Math.max(0, i - 1)], b = KN[Math.min(n - 1, i + 1)]; return (b[c] - a[c]) / (b[0] - a[0]); });
  for (let q = 0; q <= NT + 1; q++) { const y = Math.min(Y1, Y0 + (Y1 - Y0) * q / NT); let i = 0; while (i < n - 2 && y > KN[i + 1][0]) i++; const h = KN[i + 1][0] - KN[i][0], t = (y - KN[i][0]) / h, t2 = t * t, t3 = t2 * t; o[q] = (2 * t3 - 3 * t2 + 1) * KN[i][c] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * KN[i + 1][c] + (t3 - t2) * h * m[i + 1]; } return o; });
const at = (T, y) => { const q = clamp((y - Y0) / (Y1 - Y0), 0, 1) * NT, i = Math.floor(q); return T[i] + (T[i + 1] - T[i]) * (q - i); };
function loft(ax, y, z) {
  const w = at(TB[0], y), f = at(TB[1], y), c = at(TB[2], y), p = at(TB[3], y), e = 0.02, w1 = (at(TB[0], y + e) - at(TB[0], y - e)) / (2 * e), f1 = (at(TB[1], y + e) - at(TB[1], y - e)) / (2 * e), rz = z > c ? f - c : at(TB[4], y);
  const a = ax / w, b = Math.abs(z - c) / rz, A = Math.pow(a, p), B = Math.pow(b, p), s = A + B; if (s < 1e-6) return -0.5;
  const k = Math.pow(s, 1 / p), g = k / s, u = a > 1e-6 ? A / a / w * g : 0, v = b > 1e-6 ? B / b / rz * g : 0, t = g * (A * w1 / w + (z > c ? B * f1 / rz : 0));
  return (k - 1) / Math.max(Math.sqrt(u * u + v * v + t * t), 0.25);
}
const g3 = (x, y, z, cx, cy, cz, a, b, c) => { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; return Math.exp(-(x * x + y * y + z * z)); };
const segY = (ax, y, z) => { const t = clamp((0.98 - z) / 1.02, 0, 1), e = jawLine(z) + 0.075; return len2((y - e) * 0.95, Math.max(0, mix(0.30, 0.80, Math.pow(t, 0.85)) - ax) * 0.5); };      // distance to the lower edge of the jaw
export const jawLine = z => L.chinY - 0.01 + (0.955 - z) * 0.475;                      // the lower edge of the jaw, seen from the side: about 25 degrees
// a cubic blend: also its curvature is smooth, so light draws no edge on a cheek where the blend begins (k is 1.5 times that of smax for the same shape)
const smax3 = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * h * k / 6; }, smin3 = (a, b, k) => -smax3(-a, -b, k);
// the skin follows the differences of the bones; the chin and the brow a little less
const warpSkin = (x, y, z) => { const A = L.asym; return [x - A * 0.8 * UNEVEN.chin * gauss(y - 0.62, 0.30) * sstep(0.4, 0.8, z), y + A * (UNEVEN.jaw * sstep(0.15, 0.65, x) * gauss(y - 1.0, 0.42) * sstep(0.85, 0.25, z) - 0.7 * UNEVEN.brow * sstep(0.05, 0.40, -x) * gauss(y - 2.62, 0.16) * sstep(0.4, 0.7, z))]; };
export function skull(x, y, z) {               // the head without ears, eyes, nose and lips; the hair lies on it
  if (L.asym && y < 2.95) { [x, y] = warpSkin(x, y, z); }
  const ax = Math.sqrt(x * x + 0.0009);
  const br = brain(x / L.headWidth, y, z) - 0.090;                                     // scalp: 5.5 mm over the bone
  if (y > 3.25) return br;
  const s = L.bones; let f = smax(loft(ax, y, z), (y - 2.70) * 0.9, 0.30);
  if (s > 0) {      // The bones under the skin: two planes, each one through bone points plus the depth of the skin there. The skin of the older head is cut by them, with a soft edge
    let c = smax3(f, pl(ax, y, z, 0.826, -0.304, 0.475, 0.93, 1.80, 0.74) - L.cheekPlane, 0.52);      // cheek: edge of the cheekbone, front of the ramus, corner of the chin
    c = smax3(c, pl(ax, y, z, 0.842, -0.500, 0.203, 0.885, 1.04, -0.05) - L.jawPlane, 0.20);                // body of the jaw: jaw angle to the corner of the chin
    f = mix(f, c, s * (1 - Math.exp(-Math.pow(ax / 0.58, 4) - Math.pow((y - 1.18) / 0.36, 4)) * sstep(0.55, 0.80, z)));      // not at the mouth
  }
  if (s > 0 && y < 1.12) f = mix(f, loft(ax, y, z), s * L.chinForm * sstep(1.12, 0.72, y) * sstep(-0.10, 0.45, z));      // chin and jaw are one curve, seen from above: the planes end before they reach the chin
  if (s > 0 && z > -0.90 && y < 2.60) f = smin3(f, smin3(smin3(soft.masseter(ax, y, z), soft.buccal(ax, y, z), PAD.join[0]), soft.malar(ax, y, z), PAD.join[0]) - PAD.layer * s, PAD.join[1]);      // the chewing muscle, the deep pad and the pad of the cheekbone fill the cheek from inside
  const ke = 1.5 * (0.20 + 0.10 * L.bodyFat) * (1 - 0.40 * s), fr = s * L.chinForm * L.chinTurn * sstep(-0.05, 0.75, z);      // fr: at the front third the turn to the underside is wider and rounder; the line lies lower there, so that the chin keeps its height
  f = smax3(f, (jawLine(z) - fr * ke / 6 - y) * 0.903, ke * (1 + fr));                                            // the edge of the jaw
  f = smin3(f, cone(smax(ax - 0.17, 0, 0.12), y, z, 0, L.chinY + 0.190, 0.80, 0, L.chinY + 0.135 + 0.055 * s * L.chinForm, 0.28, 0.165 + 0.010 * L.bodyFat, 0.22 + 0.015 * L.bodyFat), 1.5 * (0.16 + 0.10 * L.bodyFat));      // the soft floor under the tongue
  let d = smin3(br, f, 0.33);
  if (z > -0.6 && y < 3.0) {
    d -= 0.036 * g3(ax, y, z, 0.10, 2.33, 1.00, 0.27, 0.15, 0.30);                                                    // the root of the nose stays where it was over the measured forehead
    d -= 0.015 * L.browRidge * g3(ax, y, z, 0.42, L.browY - 0.02, 1.02, 0.42, 0.10, 0.30);                            // brow ridge: light
    d += 0.022 * L.temple * g3(ax, y, z, 0.98, 2.44, 0.62, 0.24, 0.26, 0.34);                                        // temple
    d -= 0.026 * (1 - 0.45 * L.bodyFat) * L.cheekbone * g3(ax, y, z, 0.86, 1.90, 0.66, 0.32, 0.30, 0.40);                                     // body of the cheekbone
    d -= 0.085 * L.cheek * g3(ax, y, z, 0.655, 1.735, 0.92, 0.27, 0.24, 0.36);                                         // malar fat: high and in front
    d += 0.022 * (1 - L.bodyFat) * L.cheekHollow * g3(ax, y, z, 0.86, 1.46, 0.60, 0.22, 0.22, 0.28);                                   // soft hollow between the cheekbone and the jaw
    if (L.asym && x < 0) d -= L.asym * UNEVEN.cheek * g3(ax, y, z, 0.84, 1.74, 0.66, 0.32, 0.44, 0.40);                  // the right cheek is a little fuller, in one long curve
    if (s > 0) {
      d -= s * L.jawSide * g3(ax, y, z, 0.79, 0.93, 0.46, 0.22, 0.28, 0.27);                                            // the side of the jaw is almost upright to the height of the lower lip
      d -= s * L.jawCorner * g3(ax, y, z, 0.88, 1.08, -0.02, 0.22, 0.17, 0.26);                                          // the jaw angle comes near the skin
      d -= s * L.archOut * g3(ax, y, z, 1.08, 1.93, 0.30, 0.28, 0.34, 0.46);                                             // the arch of the cheekbone: the widest point, in one long curve
      if (L.cheekLine) { const yr = mix(1.80, 1.95, sstep(0.62, 1.08, ax)), a = s * L.cheekLine;
        d -= a * mix(0.016, 0.009, sstep(0.70, 0.95, ax)) * gauss(y - yr, y < yr ? 0.150 : 0.190) * sstep(0.44, 0.72, ax) * sstep(-0.30, 0.05, z);      // the cheekbone from the ear forward to under the eye: high and clear
        d += a * 0.017 * g3(ax, y, z, 0.92, 1.47, 0.44, 0.20, 0.20, 0.28);                                            // under it, in front of the chewing muscle, the skin goes in a little
        d += a * 0.052 * g3(ax, y, z, 1.06, 1.36, 0.10, 0.28, 0.28, 0.42); }      // beside the ear: from the cheekbone the outline goes in slowly over the chewing muscle to the jaw angle
      d -= s * L.jawRim * gauss(segY(ax, y, z), 0.110) * sstep(-0.30, -0.05, z);                                       // the lower edge of the jaw: one clear line from the angle to the chin
      d -= s * L.chinCorner * g3(Math.sqrt(x * x + 0.004), y, z, mix(0.235, 0.272, L.chinForm), L.chinY + 0.140, 1.08, 0.14, 0.14, 0.22);         // the two tubercles: a squarer chin
    }
    d -= 0.016 * (1 - 0.9 * s) * g3(ax, y, z, 0.90, 1.12, 0.08, 0.24, 0.24, 0.30);                                                   // masseter at the jaw angle; with bones it is a volume (soft.masseter)
    d -= L.bodyFat * (0.050 * g3(ax, y, z, 0.80, 1.36, 0.46, 0.28, 0.34, 0.40) + 0.026 * g3(ax, y, z, 0.56, 1.34, 0.88, 0.26, 0.26, 0.32) + 0.012 * g3(ax, y, z, 0.38, 1.50, 1.08, 0.17, 0.16, 0.22) + 0.022 * g3(ax, y, z, 0.62, 0.80, 0.52, 0.30, 0.22, 0.40));      // fat under the skin: the cheek beside mouth and nose, and along the jaw
    d -= (0.030 + 0.006 * L.bodyFat) * L.chinWidth * (1 - s * L.chinForm) * g3(Math.sqrt(x * x + 0.014), y, z, 0.185, L.chinY + 0.215, 1.18, 0.22, 0.16, 0.20);                          // chin pad
    if (L.chinForm) d -= s * L.chinForm * L.chinPad * (g3(x, y, z, 0, L.chinY + 0.230, 1.18, 0.36, 0.150, 0.24) + 0.50 * g3(x, y, z, 0, L.chinY + 0.215, 1.20, 0.165, 0.150, 0.24));      // the pad with chinForm: wider than high, it runs out into the jaw on each side
  }
  return d;
}
// skull, neck and nape without the ears: the short hair of the sides and the nape lies on it
export const scalp = (x, y, z) => { const d = skull(x, y, z); return y > 2.6 || z > 0.35 ? d : smin(smin(d, cone(x, y, z, 0, -0.95, -0.36, 0, 0.75, -0.14, Math.min(0.51 * L.neckWidth, 0.635), 0.48 * L.neckWidth), 0.16), cone(x, y, z, 0, 0.50, -0.38, 0, 1.76, -0.88, 0.50, 0.58), 0.28); };
/* the lips: lipY the line where they meet, redU and redL the height of the red part above and under it. The same functions stand in shaders.js. */
export const lipY = ax => MOUTH.y - 0.017 * gauss(ax, 0.080) + 0.012 * gauss(ax - 0.180, 0.100) - 0.016 * sstep(0.20, MOUTH.w, ax);
export const gapM = ax => MOUTH.gap * Math.pow(Math.max(0, 1 - (ax / MOUTH.w) ** 2), 1.5);
export const redU = ax => { const p = 0.112, w = MOUTH.w + 0.012, u = clamp((ax - p) / (w - p), 0, 1); return MOUTH.up * (ax < p ? 1 - 0.19 * (1 - sstep(0, 1, ax / p)) : Math.pow(1 - Math.pow(u, 1.60), 1.10)); };
export const redL = ax => { const u = clamp(ax / (MOUTH.w + 0.008), 0, 1); return MOUTH.lo * Math.pow(1 - Math.pow(u, 3.1), 0.85) * (0.96 + 0.04 * sstep(0, 0.13, ax)); };
// The closed lips in cross-cut: how far the skin stands out of the smooth face. 0 is the line between the lips, 1 the edge of the red, each 1 more is 0.10 of skin. Both lips are round where they roll in and press on each other (q).
const cut = K => { const n = 400, o = new Float64Array(n + 2), N = K.length, m = K.map((k, i) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(N - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }); for (let q = 0; q <= n + 1; q++) { const s = Math.min(4, q / 100); let i = 0; while (i < N - 2 && s > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], t = (s - K[i][0]) / h, a = t * t, b = a * t; o[q] = (2 * b - 3 * a + 1) * K[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * K[i + 1][1] + (b - a) * h * m[i + 1]; } return s => { const q = Math.min(399.99, s * 100), i = Math.floor(q); return o[i] + (o[i + 1] - o[i]) * (q - i); }; };
const cutU = cut([[0, 0.76], [0.25, 0.92], [0.50, 1.0], [0.75, 0.97], [1.0, 0.80], [1.20, 0.56], [1.50, 0.28], [1.95, 0.07], [2.50, -0.05], [3.10, -0.03], [4, 0]]), cutL = cut([[0, 0.76], [0.14, 0.93], [0.30, 1.0], [0.45, 0.96], [0.62, 0.83], [0.82, 0.57], [1.0, 0.31], [1.22, -0.07], [1.50, -0.56], [1.83, -0.88], [2.22, -0.82], [2.70, -0.45], [3.30, -0.11], [4, 0]]);
export function lips(ax, h) {      // h: height over the line between the closed lips
  const w = MOUTH.w, u = h > 0, r = len2(u ? redU(ax) : redL(ax), 0.045), H = Math.abs(h), s = H < r ? H / r : 1 + (H - r) / (u ? 0.10 : 0.10 + 0.05 * sstep(0.14, 0.34, ax)), tp = Math.pow(Math.max(0, 1 - Math.pow(ax / (w + 0.075), 2.8)), u ? 2 : 2 + 0.9 * sstep(0, 0.06, H)), R = u ? 0.012 + 0.36 * r : 0.014 + 0.36 * r, t = Math.min(1, H / R), k = 1 - sstep(0.50 * w, MOUTH.a + 0.012, ax), T = t * (2 - t), q = 1 - k * (1 - 1.8 * T / (T + 0.8)), c = u ? 0.24 : 0.02;      // k: toward the corner the valley between the lips gets shallow
  const side = u ? 0.009 * gauss(ax, 0.060) * gauss(h - 0.026, 0.040) - 0.004 * gauss(ax - 0.088, 0.036) * gauss(h - 0.020, 0.045) + 0.006 * gauss(ax - 0.180, 0.085) * gauss(h - 0.030, 0.045) + 0.0025 * gauss(H - r - 0.008, 0.016) * tp      // bead, two wings, the fine ridge along the edge
    : 0.0055 * gauss(ax - 0.140, 0.095) * gauss(H - 0.070, 0.060) - 0.003 * gauss(ax, 0.060) * gauss(H - 0.050, 0.045);      // two pads with a shallow middle
  return 0.066 * tp * ((cutS(u, mix(s * s / (s + 0.35), s, k), ax) + c) * q - c) + side * q; }
const cutS = (u, s, ax) => { const v = u ? cutU(s) : cutL(s); return !u && v < 0 ? v * gauss(ax, 0.30) : v; };
// The mouth as loops, like the edge loops of a modeller. The opening of the mesh is an ellipse; every point around it has a place on the loop (the angle: sn, ct) and a distance from it (s).
// loop(), shutF() and shutY() stand in shaders.js too: change both together.
export const cenY = ax => lipY(ax) - MOUTH.b * Math.exp(-ax * ax / 0.25);
export function loop(ax, y) {
  const a = MOUTH.a, b = MOUTH.b, c = Math.sqrt(a * a - b * b), Y = y - cenY(ax), ch = Math.max(1.00001, (len2(ax - c, Y) + len2(ax + c, Y)) / (2 * c)), sh = Math.sqrt(ch * ch - 1);
  return { s: Math.max(0, Math.log(ch + sh) - Math.log((a + b) / c)), sn: clamp(Y / (c * sh), -1, 1), ct: Math.min(1, ax / (c * ch)), d: Math.max(0, c * sh - b) };
}
const shutF = d => mix(1.05, 0.667, sstep(0, 0.42, d)) * (1 - sstep(0.16, 0.62, d));
export const shutY = (ax, y, z) => { const l = loop(ax, y); return y + shutF(l.d) * MOUTH.b * (Math.exp(-ax * ax / 0.25) - l.sn) * sstep(0.45, 0.70, z); };      // height of the point when the lips are closed
// The closed face is the approved one: it was modelled with another opening (gapM). This gives the height of a point of the closed face in that older model.
function oldY(ax, yc, z, Y) {      // Y: height over the middle of the opening in the mesh; at the corner the two sides run into each other over a width of 0.05
  const t = lipY(ax) - yc, low = sstep(0.05, -0.05, Y); if (low === 0 || t > 0.75 || z < 0.45) return yc;
  const g = gapM(ax), e = 0.12 * Math.exp(-ax * ax / 0.20), k = sstep(0.45, 0.70, z); let v = t;
  for (let i = 0; i < 9; i++) v = t - g + k * mix(g * 1.05, e, sstep(0.14, 0.42, v)) * (1 - sstep(0.16, 0.62, v));
  return mix(yc, lipY(ax) - g - v, low);
}
export const jawS = skull;
export const inRed = (ax, Y, m = 0.006) => 1 - Math.max(sstep(0, 0.02, Y - redU(ax) - m), sstep(0, 0.02, -Y - redL(ax) - m), sstep(MOUTH.w + 0.005, MOUTH.w + 0.030, ax));      // 1 on the red of the lips; Y is the height over the line between the closed lips      // the surface under a beard

function nose(ax, y, z) {
  const ny = L.noseTipY, nz = L.noseForward, nw = L.noseWidth, ry = 2.32, rz = 1.048 + 0.03 * (L.noseBridge - 1);
  const t = clamp((ry - y) / (ry - ny), -0.4, 1.2), zf = mix(rz, nz - 0.030, t) + 0.022 * Math.sin(Math.PI * clamp(t, 0, 1)), wf = mix(0.046, 0.076, sstep(0.1, 0.9, t));      // the bridge: one front plane, two side planes
  let n = smax((z - zf) * 0.88, (ax - wf) * 0.80 + (z - zf) * 0.60, 0.09);
  n = smax(n, Math.max(y - ry - 0.10, ny - 0.02 - y), 0.12);
  n = smin(n, ell(ax, y, z, 0.012, ny - 0.012, nz - 0.152, 0.128 * nw, 0.124 * L.noseTip, 0.152), 0.13);                 // one soft tip
  n = smin(n, ell(ax, y, z, 0.172 * nw, ny - 0.044, nz - 0.285, 0.082 * nw, 0.086, 0.150), 0.110);                       // wings
  n = smin(n, cone(ax, y, z, 0.060, ny - 0.078, nz - 0.165, 0.165 * nw, ny - 0.086, nz - 0.260, 0.050, 0.044), 0.06);      // the rim from the tip to the wing
  n = smin(n, cone(ax, y, z, 0, ny - 0.078, nz - 0.110, 0, ny - 0.104, nz - 0.280, 0.050, 0.060), 0.05);                // columella
  const X = ax - 0.098 * nw - 0.10 * (nz - 0.20 - z);
  return smax(n, -ell(X, y, z, 0, ny - 0.098, nz - 0.212, 0.027 * nw, 0.046, 0.050), 0.026);                              // nostrils
}
export const scm = (ax, y) => Math.min(seg2(ax, y, 0.085, -0.46, 0.255, -0.02), seg2(ax, y, 0.255, -0.02, 0.50, 0.62), seg2(ax, y, 0.50, 0.62, 0.66, 1.10));      // the path of the sternomastoid, seen from the front; the same in shaders.js
let chest = null; export const setChest = f => { chest = f; };
export function headSDF(x, y, z) {
  const ax = Math.abs(x);
  if (z < 0.45 || ax > 1.2 || y > 1.9 || y < 0.2) return closedSDF(x, y, z);
  const yc = shutY(ax, y, z), Yo = y - cenY(ax), yl = lipY(ax); let d = closedSDF(x, oldY(ax, yc, z, Yo), z, ax > MOUTH.a ? yc : Yo > 0 ? Math.max(yc, yl + 1e-6) : Math.min(yc, yl));      // each lip keeps to its own side of the line
  if (ax < MOUTH.a + 0.1) {      // the opening: a tube through the lips; the inside of the mouth is a part of its own
    const Y = y - cenY(ax), A = MOUTH.a, B = MOUTH.b, k0 = len2(ax / A, Y / B), k1 = len2(ax / (A * A), Y / (B * B)), e = k1 < 1e-6 ? -B : k0 * (k0 - 1) / k1;
    d = smax(d, Math.min(-e, z - tubeZ(ax)), mix(0.026, 0.050, sstep(0.50 * MOUTH.w, MOUTH.a, ax)));      // at the corner the edge is a soft rim
  }
  return d;
}
// the head with closed lips, for the grey pictures: a point keeps its height, and the lower lip is read from the older model
export const shutSDF = (x, y, z) => { const ax = Math.abs(x); return z < 0.45 || ax > 1.2 || y > 1.9 || y < 0.2 ? closedSDF(x, y, z) : closedSDF(x, oldY(ax, y, z, (y - lipY(ax)) * mix(25, 1, sstep(MOUTH.w - 0.07, MOUTH.w + 0.03, ax))), z, y); };
export const tubeZ = ax => archZ(Math.min(ax, 0.45)) - 0.19;      // the depth at which the skin of the lips ends
/* The eye and the area up to the brow, from the outside in: the skin goes back from the brow and the nose into the orbit (carve), a soft pad hangs from the brow and ends in the fold,
under the fold the lid plate lies tight on the eyeball, the lids have an edge 2 mm thick, and the lower lid is a small roll that runs into the cheek. */
export const carve = (ax, y) => { const X = Math.sqrt(ax * ax + 0.0004), v = y - EYE.y, A = gauss(X - 0.275, X < 0.275 ? 0.165 : 0.280), up = sstep(-0.16, 0.16, v);
  return L.eyeSocket * mix(0.045 * A + 0.088 * gauss(X - 0.45, X < 0.45 ? 0.29 : 0.32), 0.026 * A * gauss(Math.max(0, v - 0.06), 0.20) + 0.056 * gauss(X - 0.57, X < 0.57 ? 0.29 : 0.34), up) * (v > 0.06 ? gauss(v - 0.06, 0.165) : v < -0.10 ? gauss(v + 0.10, 0.145) : 1)
    + 0.002 * gauss(seg2(X, v, 0.27, -0.08, 0.40, -0.20), 0.110); };      // deepest beside the nose; the last part is the soft hollow that runs down from the inner corner
const rollT = x => -LID.base - (LID.lo - LID.base) * Math.exp(-(x < 0 ? Math.pow(-x / (LID.xi + 0.04), 2.4) : Math.pow(x / (LID.xo + 0.02), 2.2)));      // the lower margin without its steep ends: the roll of the lower lid follows it past the corners
function eyeArea(x, y, z, d) {
  const ax = Math.abs(x), K = EYE.k; d += carve(ax, y) * sstep(0.2, 0.5, z);
  const ex = (ax - EYE.x) / K, ey = (y - EYE.y) / K, ez = (z - EYE.z) / K;          // eye space: the radius of the eyeball is .375 there
  if (ez < -0.3 || Math.abs(ex) > 0.85 || Math.abs(ey) > 0.75) return d;
  const r = len3(lidS(ex), ey, ez), th = Math.atan2(ey - L.eyeTilt * ex, ez), tu = lidU(ex), tl = lidL(ex), tf = foldT(ex), tr = rollT(ex), tm = 0.5 * (tf + tr) - 0.06, out = Math.max(ex - LID.xo, -LID.xi - ex), co = sstep(-0.34, 0.12, out), tp = Math.atan2(ey - L.eyeTilt * ex, smax(ez, 0.24, 0.10)), wd = Math.min(1, len2(ey - L.eyeTilt * ex, ez) / 0.32), hl = (th - tr) * wd;      // hl: way from the lower margin
  d = smax3(d, K * (0.43 * smin(tf - 0.11 - th, th - tr + 0.10, 0.30) - 0.20 * co), mix(0.108, 0.060, sstep(0, 0.3, th)));      // the skin of brow and cheek ends where the lids begin, with a wide round edge
  const pad = L.lidPad * 0.046 * (1 - 0.95 * sstep(-0.08, 0.34, ex)) * sstep(tf - 0.06 - 0.25 * co, tf + 0.22 - 0.06 * co, tp) - 0.05 * sstep(-0.10, 0.42, ex - LID.xo);      // over the fold the skin is fuller; it thins out to the outer corner
  const lid = K * (r - lidR(ex) - pad - 0.011 * gauss(hl + 0.15, 0.14) * (1 - co));      // the lids are one shell: a roll along the lower margin, the plate, a shallow groove (the fold) and the pad
  d = smin3(d, lid, mix(th < tm ? mix(0.240, 0.045, sstep(tr - 0.36, tr + 0.04, th)) : mix(0.045, 0.200, sstep(tf - 0.02, tf + 0.40, th)), 0.200, co));
  d += K * 0.017 * (1 - 0.45 * sstep(0, 0.26, ex)) * (1 - co) * gauss(th - tf + 0.01, 0.075) * sstep(0.62, 0.52, r);      // the fold: a wide, shallow groove
  d += K * 0.002 * gauss(seg2(ex, ey - L.eyeTilt * ex, LID.xo - 0.02, -0.010, LID.xo + 0.030, -0.030), 0.050);      // one short, soft fold at the outer corner
  if (ez > -0.1) {      // the opening; behind it the eyeball, and in the corners a pink floor with the small knob of the inner corner
    const up = tu - 0.9 * (r - lidR(ex) + 0.047), w = K * (Math.min(up - th, th - tl) * 0.42 - 0.06 * sstep(0, 0.05, out)), cx = ex - 0.9 * (th + LID.base) ** 2, fl = mix(0.31, 0.450, sstep(-0.275, -0.375, cx)) + 0.045 * sstep(-0.355, -0.415, ex) + 0.066 * sstep(0.23, 0.33, ex) + 0.030 * gauss(len2(ex + LID.xi - 0.042, (th + LID.base + 0.02) * 0.40), 0.028);
    d = smax(d, Math.min(w, K * (r - fl)), 0.022);
  }
  return d;
}
export function closedSDF(x, y, z, yc = y) {      // yc: the height on the closed face; y is the height in the older model with open lips
  const ax = Math.abs(x);
  let d = skull(x, y, z);
  if (z > 0.6 && ax < 0.8 && y > 1.1 && y < 2.9) {
    const xn = x - L.asym * UNEVEN.nose * gauss(y - 2.02, 0.20), n = nose(Math.sqrt(xn * xn + 0.0006), y, z); d = smin(d, n, mix(0.10, 0.15, sstep(1.70, 1.95, y) * sstep(2.35, 2.10, y)));
    { const a = Math.abs(xn); if (a < 0.285 && y > 1.7) d -= 0.062 * L.noseBridge * gauss(a, 0.190) * gauss(y - 2.25, y > 2.25 ? 0.165 : 0.25) * sstep(0.285, 0.195, a); if (a < 0.6 && y > 2.0) d += 0.026 * gauss(a - 0.225, a < 0.225 ? 0.095 : 0.120) * gauss(y - 2.42, y > 2.42 ? 0.110 : 0.100); }      // the root of the nose: a ridge that comes out of the forehead, so that the place between the brows runs into the bridge in one soft, slightly hollow line (measured on a real head: b/c16_bone3.py); beside it the skin goes back into the upper inner corner of the orbit, so that the pad between the brows has no lower edge
    const e = ell(ax, y, z, 0.172 * L.noseWidth, L.noseTipY - 0.044, L.noseForward - 0.285, 0.082 * L.noseWidth, 0.086, 0.150);
    d += 0.011 * gauss(e - 0.026, 0.028) * sstep(0.15, 0.23, ax / L.noseWidth) * sstep(L.noseTipY - 0.17, L.noseTipY - 0.08, y) * sstep(L.noseTipY + 0.13, L.noseTipY + 0.02, y);      // the groove behind the wing
  }
  if (z > 0.2 && ax < 1.05 && y > 1.70 && y < 2.75) d = eyeArea(x, y, z, d);
  if (z > 0.3 && y < 1.9 && y > 0.3 && ax < 1) {
    const Mw = MOUTH.w, f = sstep(0.35, 0.6, z), h = yc - lipY(ax);
    d -= f * L.lipFull * lips(ax, h);                                                                 // the two lips and the fold under them
    const pt = clamp((y - MOUTH.y - MOUTH.up) / (1.49 - MOUTH.y - MOUTH.up), 0, 1), px = mix(0.112, 0.070, pt), pw = sstep(-0.15, 0.10, (y - MOUTH.y - MOUTH.up * 0.8) / 0.25) * sstep(1.53, 1.44, y);
    d += f * pw * (0.007 * gauss(ax, 0.050) - 0.005 * gauss(ax - px, 0.034));                           // philtrum: a groove between two columns
    d -= f * 0.008 * gauss(len2(ax - Mw - 0.110, (h + 0.010) * 0.8), 0.085);                             // the knot beside the corner
    d += f * 0.015 * gauss(len2(ax - Mw + 0.016, h * 1.30), 0.050);                                     // the corner: a small soft pit
  }
  d = ears(ax, y, z, d);
  d = smin(d, cone(x, y, z, 0, -0.95, -0.36, 0, 0.75, -0.14, Math.min(0.51 * L.neckWidth, 0.635), 0.48 * L.neckWidth), 0.16);  // neck, under the jaw
  d = smin(d, cone(x, y, z, 0, 0.50, -0.38, 0, 1.76, -0.88, 0.50, 0.58), 0.28);      // nape: up to the back of the skull
  d = smin(d, cone(ax, y, z, 0.26, 0.80, -0.36, 0.40 + 0.05 * L.trapezius, 0.02, -0.28, 0.13, 0.105), 0.20);      // trapezius: widens the back of the neck toward the shoulder; it stays inside the collar
  if (y < 1.2 && z > -0.45) {
    const s1 = scm(ax, y), low = sstep(0.15, -0.30, y), fr = sstep(-0.45, -0.10, z);
    d -= fr * L.neckMuscle * sstep(-0.36, -0.12, y) * (0.030 * gauss(s1, mix(0.125, 0.042, low)) * sstep(0.95, 0.55, y) + 0.012 * gauss(seg2(ax, y, 0.29, -0.02, 0.33, -0.40), 0.055));      // sternomastoid: a flat band high on the neck, a cord at its lower end, and its second head to the collarbone
  }
  if (y < 0.5) {
    const zf = sstep(0, 0.3, z) * sstep(-0.38, -0.20, y), cl = seg2(ax, y, 0.135, -0.515, 0.66, -0.43);
    d += zf * L.neckMuscle * (0.040 * gauss(len2(x, (y + 0.500) * 0.9), 0.070) + 0.014 * gauss(len2(ax - 0.215, y + 0.36), 0.060));        // the notch between the collarbones, and the hollow between the two heads
    d -= zf * L.larynx * (0.040 * gauss(len2(x * 1.25, (y - 0.03) * 0.66), 0.085) + 0.012 * gauss(len2(x, y + 0.20), 0.070));                 // larynx, and the ring below it
    if (chest) d = smin(d, chest(x, y, z), 0.16);
    d -= zf * L.collarbone * (0.032 * gauss(cl, 0.046) + 0.016 * gauss(len2(ax - 0.145, y + 0.510), 0.055));                              // the inner ends of the collarbones
  }
  return d;
}
/* The skin between the fold of the upper lid and the brow, for the shader: at x the height and the depth of the fold on the skin, and the depth of the skin under the middle of the brow (mid: its height at x).
Each one is a polynomial of t = (x - .56) / .36 through points read from the shape, so it follows the numbers of the likeness. It holds from x .20 to .92 */
export function browFit(mid) {
  const n = 8, xs = [], V = [[], [], []], surf = (x, y) => { let z = 1.5; for (let q = 0; q < 160; q++) { const d = headSDF(x, y, z); if (d < 2e-4) return z; z -= Math.max(3e-4, d * 0.8); if (z < 0.4) break; } return z; };
  for (let i = 0; i <= 24; i++) { const ax = 0.20 + 0.03 * i, ex = (ax - EYE.x) / EYE.k, tf = foldT(ex); let a = 2.18, b = 2.50; if (ax > EYE.x - 0.25 && ax < EYE.x + 0.24) a = EYE.y + EYE.k * (L.eyeTilt * ex + Math.sqrt(Math.max(0.02, lidR(ex) ** 2 - lidS(ex) ** 2)) * Math.sin(lidU(ex) + 0.02));
    for (let q = 0; q < 11; q++) { const y = (a + b) / 2; if (Math.atan2((y - EYE.y) / EYE.k - L.eyeTilt * ex, (surf(ax, y) - EYE.z) / EYE.k) > tf) b = y; else a = y; }      // the height at which the skin has the angle of the fold
    xs.push((ax - 0.56) / 0.36); V[0].push(b); V[1].push(surf(ax, b)); V[2].push(surf(ax, mid(ax))); }
  return V.map(v => { const m = n + 1, A = Array.from({ length: m }, () => new Float64Array(m + 1)); xs.forEach((x, k) => { for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) A[i][j] += x ** (i + j); A[i][m] += x ** i * v[k]; } });      // least squares
    for (let i = 0; i < m; i++) { let q = i; for (let r = i; r < m; r++) if (Math.abs(A[r][i]) > Math.abs(A[q][i])) q = r; [A[i], A[q]] = [A[q], A[i]]; for (let r = 0; r < m; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= m; c++) A[r][c] -= f * A[i][c]; } }
    return A.map((r, i) => r[m] / r[i]); });
}
/* the ear: from the brow to the base of the nose, close to the skull, leaning back a little */
export function ears(ax, y, z, d) {
  if (ax < 0.8 || y < 1.2 || y > 2.8) return d;
  const k = L.earSize, A = ax - L.earX, B = y - L.earY, C = z - L.earZ, t = 0.16, c1 = Math.cos(t), s1 = Math.sin(t), B1 = B * c1 - C * s1, C1 = B * s1 + C * c1;
  const ca = Math.cos(L.earFlat), sa = Math.sin(L.earFlat), u = (A * ca - C1 * sa) / k, w = (A * sa + C1 * ca) / k, b = B1 / k;
  const nar = 0.085 * clamp(-b, 0, 0.5), q = len2(u / (0.272 - nar), b / 0.412);
  let e = smax((len2(u / (0.292 - nar), b / 0.437) - 1) * 0.20, Math.abs(w + 0.022) - 0.050, 0.055);      // the thin plate
  e = smin(e, len2((q - 1) * 0.29, w - 0.036) - mix(0.026, 0.047, sstep(-0.34, 0.12, b)) + 0.10 * sstep(0.02, -0.14, u) * sstep(0.10, -0.06, b), 0.035);      // the rim: from the front over the top and down the back, thinner to the lobe
  const fold = Math.min(seg2(u, b, 0.005, -0.215, 0.100, -0.110), seg2(u, b, 0.100, -0.110, 0.128, 0.045), seg2(u, b, 0.128, 0.045, 0.085, 0.170), seg2(u, b, 0.085, 0.170, 0.050, 0.270), seg2(u, b, 0.085, 0.170, -0.060, 0.215));
  e = smin(e, len2(fold, w - 0.022) - 0.030, 0.040);                               // the inner fold with its two arms
  e = smax(e, -ell(u, b, w, -0.040, -0.030, 0.072, 0.112, 0.150, 0.112), 0.030);   // the bowl
  e = smax(e, -ell(u, b, w, -0.115, -0.045, 0.010, 0.050, 0.062, 0.110), 0.030);   // the canal
  e = smin(e, cone(u, b, w, -0.225, 0.095, 0.036, -0.055, 0.035, -0.010, 0.032, 0.016), 0.040);      // the rim runs into the bowl
  e = smin(e, ell(u, b, w, -0.190, -0.055, 0.046, 0.046, 0.080, 0.046), 0.050);    // the small flap before the canal, and the knob under it
  e = smin(e, ell(u, b, w, -0.020, -0.222, 0.030, 0.060, 0.034, 0.036), 0.040);
  e = smin(e, ell(u, b, w, -0.050, -0.352, 0.006, 0.122, 0.108, 0.056), 0.070);    // the lobe
  return smin(d, e * k, 0.075);
}
