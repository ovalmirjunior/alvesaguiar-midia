// R11: the three shots in which Seu Lino speaks. ?shot=L1|L2|L3. A pure function from time to pose numbers.
// Nothing here names a second of a voice: every move hangs on a word (sounds.js, made by gen/align.py from cues.js) or on the end of the shot.
import { clamp, sstep } from '/kit/lino-v2/sdf.js';
import cues from './cues.js';
import fine from './sounds.js';
import { speech } from './speech.js';

const SHOT = new URLSearchParams(location.search).get('shot') || 'L1', Q = cues.shots[SHOT], F = fine[SHOT];
if (!Q || !/^L[1-3]$/.test(SHOT)) throw new Error(`no shot "${SHOT}"`);
if (F.words.length !== Q.words.length || F.words.some((w, i) => w[0] !== Q.words[i][0])) throw new Error('sounds.js and cues.js hold different words');
export const DUR = Q.dur;

const ease = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const bump = (a, b, t) => Math.sin(Math.PI * clamp((t - a) / (b - a), 0, 1)) ** 2;
const jump = (t0, rad, t) => { const d = 0.021 + 0.0022 * Math.abs(rad) * 57.3, x = clamp((t - t0) / d, 0, 1); return x * x * (3 - 2 * x); };
const blinkAt = (t0, t) => sstep(t0, t0 + 0.08, t) * (1 - sstep(t0 + 0.10, t0 + 0.28, t));
const blinks = (L, t) => L.reduce((m, b) => Math.max(m, blinkAt(b, t)), 0);
const mix = (a, b, k) => a + (b - a) * k;

// ---- the words: on(w) its start, off(w) its end, st(w) the start of its stressed vowel; n counts words that come twice
const norm = s => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''), idx = (w, n = 0) => { const L = F.words.map((x, i) => norm(x[0]) === w ? i : -1).filter(i => i >= 0); if (L[n] === undefined) throw new Error(`no word "${w}" in ${SHOT}`); return L[n]; };
const on = (w, n) => F.words[idx(w, n)][1], off = (w, n) => F.words[idx(w, n)][2], st = (w, n) => { const i = idx(w, n), s = F.sounds.filter(x => x[4] === i).sort((a, b) => b[3] - a[3])[0]; return s[1]; };
const EMPH = { L1: { duas: 1.06, regra: 1.05, dobro: 1.08 }, L2: { errado: 1.05, e: 1.2, tem: 1.1, explicar: 1.05 }, L3: { nao: 1.05, favor: 1.05 } }[SHOT];
const say = speech(F.sounds, DUR, Object.fromEntries(Object.entries(EMPH).map(([w, k]) => [idx(w), k])));

// ---- framing: centre x, y and half width in units, at the start and at the end: a slow push
const FR = { L1: [[0.02, 0.00, 2.66], [0.02, 0.080, 2.59]], L2: [[-0.10, 1.90, 2.15], [-0.10, 1.93, 2.09]], L3: [[0.08, 0.85, 2.42], [0.08, 0.88, 2.35]] }[SHOT];
export function frameAt(t) {
  const x = clamp(t / DUR, 0, 1), k = x * x * (3 - 2 * x) * 0.4 + x * 0.6, [cx, cy, s] = FR[0].map((v, i) => mix(v, FR[1][i], k));
  return [cx - s, cx + s, cy - s * 16 / 9, cy + s * 16 / 9];
}

// ---- alive in every shot: small sways, small jumps of the eyes
function alive(t, t0, seed) {
  const k = Math.floor(t0 * 0.9 + seed), h = Math.floor(t0 * 0.7 + seed);
  return { w1: Math.sin(t * 1.31 + 0.4 + seed), w2: Math.sin(t * 0.93 + 2.1 + seed), w3: Math.sin(t * 1.77 + 1.0 + seed), live: 0.05 * Math.sin(t * 1.9 + 0.7 + seed) + 0.03 * Math.sin(t * 3.1 + seed), sx: 0.010 * Math.sin(k * 12.9), sy: 0.006 * Math.sin(h * 7.7) };
}
// phrases: from a pause to the next one. He breathes in before each and lets the air go while he speaks
const PH = F.sounds.reduce((L, s) => { const l = L[L.length - 1]; if (l && s[1] - l[1] < 0.20) l[1] = s[2]; else L.push([s[1], s[2]]); return L; }, []);
function breath(t) { let v = -0.35; for (const [a, b] of PH) { v = mix(v, 0.85, ease(a - 0.42, a - 0.02, t)); v = mix(v, -0.45, sstep(a - 0.02, Math.max(b, a + 0.8) + 0.1, t)); } return v; }
// the small movement of a head that speaks, and the sway of the shoulders with it; almost none in a pause
function talk(t, seed) { let v = 0; for (const [a, b] of PH) v = Math.max(v, sstep(a - 0.25, a + 0.15, t) * (1 - sstep(b - 0.10, b + 0.35, t))); const k = 0.25 + 0.75 * v, q = (f, p) => Math.sin(t * f + p + seed * 1.7); return { n: k * (0.009 * q(8.6, 0.3) + 0.006 * q(5.1, 1.9)), y: k * (0.010 * q(6.3, 2.2) + 0.007 * q(3.7, 0.8)), r: k * (0.007 * q(4.9, 1.1) + 0.006 * q(2.9, 2.6)), b: k * (0.020 * q(2.4, 0.5) + 0.010 * q(3.9, 2.0)), l: k * 0.008 * q(2.9, 1.4) }; }
// a beat of the head on a word: a little up before it, down on the stressed vowel, and back
const beat = (w, amp, t, n) => { const s = st(w, n); return amp * (bump(s - 0.16, s + 0.50, t) - 0.28 * bump(s - 0.46, s - 0.04, t)); };
// the mouth of the moment on top of an expression; round lips take back a part of the smile
function mouth(t, smile, gain = 1) {
  const open = Math.min(1, gain * say.open(t)), pu = say.pucker(t), sp = say.spread(t);
  return { open, pucker: pu, smile: Math.max(0, smile * (1 - 0.55 * clamp(pu, 0, 1)) + 0.42 * sp * (1 - 0.5 * smile)), jawSide: 0.35 * open * Math.sin(t * 2.3), back: 0.022 * open };
}

// a hand on its way: soft at both ends, even in the middle, so that a long way needs no fast moment
const glide = (a, b, t, r = 0.30) => { const x = clamp((t - a) / (b - a), 0, 1), I = u => u < r ? u / 2 - r / (2 * Math.PI) * Math.sin(Math.PI * u / r) : u - r / 2, z = 1 - r; return x <= 1 - r ? I(x) / z : 1 - I(1 - x) / z; };

const SHOTS = {
  // "Pagou duas vezes, meu filho? Então, em regra, o que você pagou a mais volta em dobro."
  // The surprise at the young man, kind; then the eyes go to the lens, the head follows, the finger is up on "regra" and beats once on "dobro".
  L1(t, t0) {
    const a = alive(t, t0, 1.1), k = talk(t, 1), E = on('entao') - 0.12, R = st('regra'), Dd = st('dobro'), P = on('pagou'), D2 = st('duas'), MF = on('meu'), A1 = R + 0.06, A0 = A1 - 1.30;
    const lens = jump(E, 0.38, t), hd = ease(E + 0.02, E + 1.22, t), up = ease(P - 0.30, D2 + 0.02, t), soft = ease(MF - 0.12, MF + 0.40, t), go = ease(E + 0.05, E + 0.60, t), near = ease(P - 0.05, D2 + 0.34, t) * (1 - ease(MF - 0.10, MF + 0.52, t));
    const way = glide(A0, A1, t), arm = way + 0.030 * bump(A1 - 0.10, A1 + 0.48, t) - 0.022 * bump(A0 - 0.20, A0 + 0.22, t), point = ease(A0 + 0.24, A1 + 0.02, t), warn = ease(R - 0.45, R + 0.08, t), yes = bump(Dd - 0.16, Dd + 0.48, t), pre = bump(Dd - 0.44, Dd - 0.06, t), glad = ease(Dd - 0.10, Dd + 0.40, t), late = ease(R + 0.35, Dd - 0.15, t);
    const m = mouth(t, 0.18 + 0.34 * soft * (1 - go) + 0.04 * go + 0.20 * glad);
    return { ...a0(m), gazeX: -0.38 * (1 - lens) + a.sx, gazeY: 0.02 * (1 - lens) + a.sy + 0.05 * yes, blink: blinks([E - 0.05, on('o') - 0.16], t),
      brow: 0.08 + 0.62 * up * (1 - 0.55 * soft) * (1 - go) + 0.22 * warn * (1 - 0.6 * late) + 0.24 * bump(Dd - 0.34, Dd + 0.66, t), browInR: 0.12 + 0.22 * up * (1 - go) + 0.10 * soft * (1 - go) + a.live, browInL: 0.10 + 0.28 * up * (1 - go) + 0.12 * soft * (1 - go) + 0.7 * a.live, browOutR: 0.20 * up * (1 - soft) + 0.10 * warn, browOutL: 0.16 * up * (1 - soft),
      furrow: 0.20 * warn * (1 - 0.7 * glad), frown: 0.10 * warn * (1 - glad), smileL: 0.04 + 0.06 * soft, smileR: 0.02,
      headTurn: -0.235 * (1 - hd) + (0.030 - 0.040 * late) * hd + 0.012 * a.w2 + k.y, headTilt: -0.030 * up * (1 - hd) - 0.080 * soft * (1 - go) + (0.050 - 0.065 * late) * hd + 0.008 * a.w3 + k.r, nod: 0.02 + k.n + 0.075 * near + 0.008 * a.w1 - m.back + beat('duas', 0.026, t) - 0.050 * bump(st('filho') - 0.05, off('filho') + 0.32, t) + beat('regra', 0.030, t) + beat('voce', 0.022, t) + beat('mais', 0.030, t) + 0.095 * yes,
      armR: arm, pointR: point, handRX: -0.32 * way + 0.014 * a.w1 * warn + 0.030 * yes, handRY: 1.20 * way + 0.012 * a.w3 * warn + 0.035 * pre - 0.120 * yes, handRZ: 0.02 * a.w2 * warn + 0.05 * yes, wristR: -0.12 * bump(A0 + 0.1, A1, t) + 0.05 * pre - 0.18 * yes,
      breath: breath(t), lean: 0.024 * (1 - hd) + 0.004 * a.w2 + k.l, bodyTurn: -0.075 * (1 - ease(E + 0.12, E + 1.5, t)) + 0.02 + k.b };
  },
  // "Quem cobrou errado é que tem que explicar. Você não precisa provar que foi de propósito."
  // Firm, to the young man; in the pause the face lets go; a slow small shake of the head on "não precisa"; the last words to the lens.
  L2(t, t0) {
    const a = alive(t, t0, 2.3), k = talk(t, 2), V = on('voce'), N = on('nao'), X = off('precisa'), Ex = off('explicar'), E = on('foi') - 0.08, firm = ease(-0.55, 0.12, t) * (1 - ease(Ex - 0.04, V + 0.02, t)), chin = ease(-0.12, st('cobrou') + 0.02, t) * (1 - ease(Ex, V + 0.62, t)), soft = ease(Ex + 0.02, V + 0.26, t), lens = jump(E, 0.36, t), hd = ease(E + 0.02, Math.max(E + 1.05, DUR - 0.05), t), P = st('proposito');
    const zw = Math.max(X + 0.60 - N, 1.24), z = clamp((t - (0.5 * (N + X) + 0.06 - zw / 2)) / zw, 0, 1), no = Math.sin(z * Math.PI * 3) * Math.sin(Math.PI * z);      // one and a half slow swings
    const m = mouth(t, 0.05 + 0.20 * soft + 0.20 * ease(P, P + 0.5, t), 1 + 0.10 * firm);      // the chin is down: the moustache hides more of the mouth
    return { ...a0(m), gazeX: -0.36 * (1 - lens) + a.sx, gazeY: 0.015 * (1 - lens) + a.sy, blink: blinks([Ex + 0.06, E - 0.05], t),
      brow: 0.05 - 0.13 * firm + 0.14 * soft + 0.18 * bump(P - 0.30, P + 0.60, t), browInR: 0.10 - 0.90 * firm + 0.34 * soft + a.live, browInL: 0.08 - 0.86 * firm + 0.40 * soft + 0.7 * a.live, browOutR: 0.40 * firm, browOutL: 0.34 * firm,
      furrow: 1.0 * firm, frown: 0.28 * firm, smileL: 0.03, smileR: 0.02,
      headTurn: -0.215 * (1 - hd) + 0.01 * hd + 0.056 * no + 0.010 * a.w2 + 0.8 * k.y, headTilt: 0.025 * firm - 0.075 * soft * (1 - 0.6 * hd) + 0.007 * a.w3 + k.r, nod: 0.075 * chin + 0.02 + 0.8 * k.n + 0.007 * a.w1 - m.back + beat('errado', 0.045, t) + beat('explicar', 0.070, t) + beat('proposito', 0.040, t),
      breath: breath(t), lean: 0.018 * (1 - hd) + 0.004 * a.w2 + k.l, bodyTurn: -0.07 * (1 - ease(E + 0.1, E + 1.6, t)) + k.b };
  },
  // "Se a empresa disser não, ou nem responder, isso conta a seu favor. Manda pra quem já pagou a mesma conta duas vezes."
  // To the lens: a small no on "não", one brow up on "ou nem responder", a nod on "conta"; then the smile comes before "Manda" and stays.
  L3(t, t0) {
    const a = alive(t, t0, 3.7), k = talk(t, 3), N = st('nao'), O = on('ou'), I = on('isso'), C = st('conta', 0), M = on('manda'), Fv = off('favor'), Vz = off('vezes');
    const ask = ease(-0.30, 0.30, t) * (1 - ease(I - 0.20, I + 0.25, t)), or = ease(O - 0.14, O + 0.30, t) * (1 - ease(I - 0.16, I + 0.30, t)), sure = ease(I - 0.15, C + 0.10, t), joy = ease(Fv - 0.16, M + 0.04, t), no = bump(N - 0.24, N + 0.40, t), end = ease(Vz - 0.06, Vz + 0.26, t), gap = bump(Fv + 0.02, M + 0.02, t);
    const m = mouth(t, 0.12 + 0.22 * sure + 0.46 * joy + 0.16 * Math.max(end, gap)); m.open = Math.max(m.open, 0.21 * end, 0.12 * gap);      // a real smile parts the lips
    return { ...a0(m), gazeX: a.sx, gazeY: a.sy + 0.04 * bump(C - 0.10, C + 0.55, t), blink: blinks([O - 0.12, Fv - 0.02, on('mesma') + 0.02], t),
      brow: 0.06 + 0.20 * ask * (1 - or) + 0.14 * sure * (1 - joy) + 0.10 * joy + 0.18 * bump(st('duas') - 0.28, st('duas') + 0.55, t), browInR: 0.12 + a.live + 0.10 * ask + 0.42 * or + 0.10 * joy, browInL: 0.10 + 0.7 * a.live + 0.06 * ask - 0.28 * or + 0.14 * joy, browOutR: 0.85 * or - 0.10 * joy, browOutL: -0.26 * or - 0.10 * joy,
      furrow: 0.20 * ask, frown: 0.24 * or, smileL: 0.03 + 0.14 * joy, smileR: 0.04 * joy,
      headTurn: -0.03 - 0.085 * (1 - ease(-0.35, 0.62, t)) + 0.045 * no + 0.012 * a.w2 + k.y + 0.05 * or - 0.02 * joy, headTilt: -0.02 + 0.075 * or - 0.070 * joy + 0.008 * a.w3 + k.r + 0.030 * (1 - ease(-0.30, 0.80, t)), nod: 0.02 + k.n + 0.008 * a.w1 - m.back - 0.02 * or + beat('empresa', 0.034, t) + beat('conta', 0.085, t, 0) + beat('favor', 0.045, t) + beat('quem', 0.035, t) + beat('duas', 0.050, t) + 0.015 * joy,
      breath: breath(t), lean: 0.004 * a.w2 + 0.014 * joy + k.l, bodyTurn: 0.02 + 0.015 * or + k.b };
  }
};
const a0 = ({ back, ...m }) => m;
// A calm head with any voice: where words come so close that turn, tilt and nod add up to more than the fastest head of R10 (0.532 rad/s), the three are softened in time, just as much as is needed.
// With the guide voice nothing is needed: width 0, the pose numbers stay as written above.
const HEAD = ['headTurn', 'headTilt', 'nod'], CALM = (() => {
  const FS = 240, n = Math.ceil(DUR * FS) + 1, raw = HEAD.map(() => new Float64Array(n)), top = x => { let m = 0; for (let i = 5; i < n; i++) m = Math.max(m, Math.hypot(...x.map(c => c[i] - c[i - 5]))); return m * 48; };
  for (let i = 0; i < n; i++) { const p = SHOTS[SHOT](i / FS, i / FS); HEAD.forEach((k, j) => { raw[j][i] = p[k]; }); }
  let x = raw, w = 0; while (top(x) > 0.525 && w < 0.40) { w += 0.02; const m = Math.round(w * FS), k = Array.from({ length: 2 * m + 1 }, (_, j) => Math.cos((j - m) / (m + 1) * Math.PI / 2) ** 2), z = k.reduce((a, b) => a + b); x = raw.map(c => c.map((_, i) => { let v = 0; for (let j = -m; j <= m; j++) v += k[j + m] * c[clamp(i + j, 0, n - 1)]; return v / z; })); }
  return { width: w, at: w ? (t, j) => { const u = clamp(t * FS, 0, n - 1.001), i = Math.floor(u); return x[j][i] + (x[j][i + 1] - x[j][i]) * (u - i); } : null };
})();
export const calm = CALM.width;
export const poseAt = (t, t0 = t) => { const p = SHOTS[SHOT](t, t0); if (CALM.at) HEAD.forEach((k, j) => { p[k] = CALM.at(t, j); }); return p; };
export { say, on, off, st };
