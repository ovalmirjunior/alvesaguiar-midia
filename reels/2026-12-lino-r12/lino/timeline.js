// R12: the three shots in which Seu Lino speaks. ?shot=L1|L2|L3. A pure function from time to pose numbers.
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
// EMPH: words with a wider mouth. The moustache hides an opening under about 0.3 on a phone, so the words with i and u open more than the table says
const EMPH = { L1: { regra: 1.06, filho: 1.40, quem: 1.20, cuida: 1.40, lista: 1.40, nome: 1.20, sujo: 1.45, antes: 1.10, por: 1.45, escrito: 1.65 }, L2: { credor: 1.20, vale: 1.12, precisa: 1.60, recibo: 1.55, assinado: 1.10 }, L3: { ai: 1.35, voce: 1.20, pedir: 1.50, cancelamento: 1.15, caber: 1.15, quem: 1.20, vergonha: 1.25 } }[SHOT];
const say = speech(F.sounds, DUR, Object.fromEntries(Object.entries(EMPH).map(([w, k]) => [idx(w), k])));

// ---- framing: centre x, y and half width in units, at the start and at the end: a slow push
const FR = { L1: [[0.02, 0.00, 2.66], [0.02, 0.070, 2.58]], L2: [[-0.04, 2.150, 2.30], [-0.04, 2.201, 2.24]], L3: [[0.05, 1.548, 3.035], [0.05, 1.600, 2.975]] }[SHOT];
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
  // "Em regra, meu filho, quem cuida da lista de nome sujo tem que avisar antes. E por escrito."
  // He has just heard the shame of the young man: kind, his eyes on him. The finger is on its way when the shot begins, up on "regra", one hold, and goes to rest after "antes".
  // "E por escrito" is a beat of its own: the eyes go to the lens, the head follows, one nod on "escrito".
  L1(t, t0) {
    const a = alive(t, t0, 1.1), k = talk(t, 1), R = st('regra'), MF = on('meu'), S = on('sujo'), An = st('antes'), E = on('e') - 0.10, Es = st('escrito'), A1 = R + 0.06, A0 = A1 - 1.30, D0 = An + 0.10, D1 = D0 + 1.34;
    const lens = jump(E, 0.38, t), hd = ease(E - 0.16, Math.max(E + 1.02, Es + 0.50), t), soft = ease(MF - 0.16, MF + 0.34, t) * (1 - 0.55 * ease(S - 0.3, An, t)), pity = ease(-0.4, 0.1, t) * (1 - 0.45 * ease(MF + 0.5, S - 0.2, t)) + 0.45 * bump(S - 0.25, off('sujo') + 0.35, t), warn = ease(S + 0.10, An - 0.05, t) * (1 - ease(off('antes'), E + 0.35, t));
    const up = glide(A0, A1, t), dn = glide(D0, D1, t), way = up * (1 - dn), hold = up * (1 - ease(D0 - 0.10, D0 + 0.30, t)), point = ease(A0 + 0.24, A1 + 0.02, t) * (1 - ease(D0 + 0.12, D0 + 0.80, t));
    const yes = bump(Es - 0.22, Es + 0.50, t), pre = bump(Es - 0.56, Es - 0.04, t), sureE = ease(E + 0.05, E + 0.45, t);
    const m = mouth(t, 0.14 + 0.24 * soft + 0.06 * sureE + 0.16 * ease(Es + 0.05, Es + 0.45, t));
    return { ...a0(m), gazeX: -0.38 * (1 - lens) + a.sx, gazeY: 0.02 * (1 - lens) + a.sy + 0.05 * yes, blink: blinks([MF - 0.10, on('lista') + 0.02, E - 0.05], t),
      brow: 0.10 + 0.20 * bump(R - 0.30, R + 0.60, t) + 0.20 * warn + 0.26 * bump(Es - 0.36, Es + 0.60, t), browInR: 0.12 + 0.34 * pity + 0.10 * soft + a.live, browInL: 0.10 + 0.40 * pity + 0.12 * soft + 0.7 * a.live, browOutR: 0.10 * warn - 0.06 * pity, browOutL: -0.08 * pity,
      furrow: 0.16 * pity + 0.16 * warn, frown: 0.06 * pity * (1 - soft) + 0.06 * warn, smileL: 0.04 + 0.05 * soft, smileR: 0.02,
      headTurn: -0.235 * (1 - hd) - 0.075 * hd + 0.012 * a.w2 + k.y, headTilt: -0.030 * (1 - hd) - 0.070 * soft * (1 - hd) + 0.008 * a.w3 + k.r, nod: 0.02 + k.n + 0.008 * a.w1 - m.back + beat('regra', 0.040, t) - 0.030 * bump(st('filho') - 0.05, off('filho') + 0.32, t) + beat('lista', 0.020, t) + beat('sujo', 0.036, t) + beat('avisar', 0.022, t) + beat('antes', 0.052, t) - 0.022 * pre + 0.086 * yes,
      armR: way, pointR: point, handRX: -0.32 * way + 0.014 * a.w1 * hold, handRY: 1.23 * way + 0.012 * a.w3 * hold + 0.030 * bump(An - 0.40, An - 0.04, t) - 0.075 * bump(An - 0.12, An + 0.42, t) * (1 - dn), handRZ: 0.02 * a.w2 * hold , wristR: -0.12 * bump(A0 + 0.1, A1, t) - 0.12 * bump(An - 0.12, An + 0.42, t) * (1 - dn),
      breath: breath(t), lean: 0.024 * (1 - hd) + 0.004 * a.w2 + k.l, bodyTurn: -0.075 * (1 - ease(E + 0.05, E + 1.1, t)) + 0.02 + k.b };
  },
  // "Se mandaram pro endereço que o credor informou, vale. Nem precisa de recibo assinado."
  // The bad news, to the young man: serious, regret in the brows (the inner ends up). In the short pause the chin comes up a little, then one firm small nod on "vale". Then a small shake of the head on "nem precisa"; the last words to the lens.
  L2(t, t0) {
    const a = alive(t, t0, 2.3), k = talk(t, 2), I = off('informou'), Va = st('vale'), Vx = off('vale'), N = on('nem'), X = off('precisa'), E = on('recibo') - 0.10, lens = jump(E, 0.36, t), hd = ease(E + 0.02, Math.max(E + 1.00, DUR - 0.05), t), As = st('assinado');
    const grave = ease(-0.60, 0.10, t), firm = ease(I - 0.30, Va, t) * (1 - ease(Vx + 0.10, N + 0.35, t)), sorry = ease(Vx - 0.05, N + 0.15, t), zw = Math.max(X - N + 0.62, 1.24), zm = 0.5 * (N + X) + 0.10, z = clamp((t - (zm - zw / 2)) / zw, 0, 1), no = Math.sin(z * Math.PI * 3) * Math.sin(Math.PI * z);      // one and a half slow swings
    const yes = bump(Va - 0.20, Va + 0.64, t), pre = bump(I - 0.36, Va + 0.02, t);
    const m = mouth(t, 0.03 + 0.06 * sorry, 1 + 0.08 * grave);
    return { ...a0(m), gazeX: -0.36 * (1 - lens) + a.sx, gazeY: 0.015 * (1 - lens) + a.sy, blink: blinks([on('que') - 0.06, Vx + 0.08, E - 0.05], t),
      brow: 0.02 - 0.06 * firm + 0.10 * sorry + 0.16 * bump(As - 0.30, As + 0.50, t), browInR: 0.10 + 0.46 * grave - 0.26 * firm + 0.16 * sorry + a.live, browInL: 0.08 + 0.54 * grave - 0.26 * firm + 0.18 * sorry + 0.7 * a.live, browOutR: -0.20 * grave + 0.12 * firm, browOutL: -0.22 * grave + 0.10 * firm,
      furrow: 0.50 * grave + 0.22 * firm - 0.18 * sorry, frown: 0.30 * grave + 0.06 * firm - 0.08 * sorry, smileL: 0.02, smileR: 0.01,
      headTurn: -0.215 * (1 - hd) + 0.01 * hd + 0.052 * no + 0.010 * a.w2 + 0.8 * k.y, headTilt: 0.020 - 0.050 * ease(Vx - 0.05, N + 0.60, t) * (1 - 0.6 * hd) + 0.007 * a.w3 + k.r, nod: 0.050 * grave + 0.8 * k.n + 0.007 * a.w1 - m.back + beat('mandaram', 0.026, t) + beat('endereco', 0.032, t) + beat('informou', 0.022, t) - 0.030 * pre + 0.098 * yes + beat('assinado', 0.036, t),
      breath: breath(t), lean: 0.018 * (1 - hd) + 0.004 * a.w2 + k.l, bodyTurn: -0.07 * (1 - ease(E + 0.1, E + 1.6, t)) + k.b };
  },
  // "Aí você pode pedir o cancelamento. E pode caber dano moral. Manda pra quem já passou essa vergonha na loja."
  // To the young man on "Aí você", then to the lens. Calm: a nod on "cancelamento"; careful on "pode caber": the head goes to the side, one brow up a little. Then the smile comes before "Manda" and stays.
  L3(t, t0) {
    const a = alive(t, t0, 3.7), k = talk(t, 3), E = on('pedir') - 0.12, Ca = st('cancelamento'), P2 = on('pode', 1), Cb = st('caber'), Mo = off('moral'), M = on('manda'), V = st('vergonha'), Lz = off('loja'), lens = jump(E, 0.34, t), hd = ease(E + 0.02, E + 1.05, t);
    const kind = ease(-0.5, 0.0, t) * (1 - ease(E, E + 0.6, t)), care = ease(P2 - 0.36, Cb - 0.02, t) * (1 - ease(Mo - 0.14, M + 0.12, t)), sure = ease(E, Ca, t) * (1 - ease(P2 - 0.40, P2 + 0.10, t)), joy = ease(Mo - 0.12, M + 0.05, t), back = ease(Mo - 0.24, M + 0.62, t), lie = ease(P2 - 0.40, Cb + 0.04, t) * (1 - back), end = ease(Lz - 0.06, Lz + 0.26, t), gap = bump(Mo + 0.02, M + 0.02, t);
    const m = mouth(t, 0.12 + 0.12 * sure + 0.05 * kind + 0.56 * joy + 0.16 * Math.max(end, gap)); m.open = Math.max(m.open, 0.21 * end, 0.12 * gap);      // a real smile parts the lips
    return { ...a0(m), gazeX: -0.34 * (1 - lens) + a.sx, gazeY: 0.015 * (1 - lens) + a.sy + 0.03 * bump(Ca - 0.10, Ca + 0.55, t), blink: blinks([E - 0.05, P2 - 0.22, Mo - 0.02, on('essa') + 0.02], t),
      brow: 0.08 + 0.14 * kind + 0.12 * sure + 0.05 * care + 0.10 * joy + 0.16 * bump(V - 0.30, V + 0.55, t), browInR: 0.12 + a.live + 0.10 * kind + 0.34 * care + 0.10 * joy, browInL: 0.10 + 0.7 * a.live + 0.12 * kind - 0.10 * care + 0.14 * joy, browOutR: 0.52 * care - 0.10 * joy, browOutL: -0.12 * care - 0.10 * joy,
      furrow: 0.10 * kind + 0.16 * care, frown: 0.12 * care, smileL: 0.03 + 0.14 * joy, smileR: 0.04 * joy,
      headTurn: -0.200 * (1 - hd) - 0.015 * hd + 0.040 * lie + 0.012 * a.w2 + k.y - 0.02 * back, headTilt: -0.040 * (1 - hd) - 0.010 + 0.078 * lie - 0.050 * back + 0.008 * a.w3 + k.r, nod: 0.02 + k.n + 0.008 * a.w1 - m.back + beat('voce', 0.034, t) + beat('cancelamento', 0.062, t) - 0.018 * care + beat('caber', 0.026, t) + beat('moral', 0.030, t) + beat('quem', 0.034, t) + beat('vergonha', 0.050, t) + 0.015 * joy,
      breath: breath(t), lean: 0.016 * (1 - hd) + 0.004 * a.w2 + 0.014 * joy + k.l, bodyTurn: -0.060 * (1 - ease(E + 0.10, E + 1.4, t)) + 0.02 + 0.015 * care + k.b };
  }
};
const a0 = ({ back, ...m }) => m;
// A calm head with any voice: where words come so close that turn, tilt and nod add up to more than the fastest head of R10 (0.532 rad/s), the three are softened in time, just as much as is needed.
// With the guide voice nothing is needed: width 0, the pose numbers stay as written above.
const HEAD = ['headTurn', 'headTilt', 'nod'], CALM = (() => {
  const FS = 240, n = Math.ceil(DUR * FS) + 1, raw = HEAD.map(() => new Float64Array(n)), top = x => { let m = 0; for (let i = 5; i < n; i++) m = Math.max(m, Math.hypot(...x.map(c => c[i] - c[i - 5]))); return m * 48; };
  for (let i = 0; i < n; i++) { const p = SHOTS[SHOT](i / FS, i / FS); HEAD.forEach((k, j) => { raw[j][i] = p[k]; }); }
  let x = raw, w = 0; while (top(x) > 0.512 && w < 0.40) { w += 0.02; const m = Math.round(w * FS), k = Array.from({ length: 2 * m + 1 }, (_, j) => Math.cos((j - m) / (m + 1) * Math.PI / 2) ** 2), z = k.reduce((a, b) => a + b); x = raw.map(c => c.map((_, i) => { let v = 0; for (let j = -m; j <= m; j++) v += k[j + m] * c[clamp(i + j, 0, n - 1)]; return v / z; })); }
  return { width: w, at: w ? (t, j) => { const u = clamp(t * FS, 0, n - 1.001), i = Math.floor(u); return x[j][i] + (x[j][i + 1] - x[j][i]) * (u - i); } : null };
})();
export const calm = CALM.width;
export const poseAt = (t, t0 = t) => { const p = SHOTS[SHOT](t, t0); if (CALM.at) HEAD.forEach((k, j) => { p[k] = CALM.at(t, j); }); return p; };
export { say, on, off, st };
