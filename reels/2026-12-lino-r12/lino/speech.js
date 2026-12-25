// From the sounds of a line (sounds.js, made by gen/align.py) to the numbers of the mouth: open, pucker, spread. A pure function of time.
// Every sound pulls the mouth toward its own shape, most while it sounds, a little before and after it: so the lips prepare the next vowel.
// p b m shut the lips; f v bring the lower lip to the teeth. s z x j keep the teeth nearly closed. t d n l r only dent the opening of the vowels around them: the jaw does not flap.
import { clamp, sstep } from '/kit/lino-v2/sdf.js';
// sound: opening when stressed, opening when weak, pucker, spread, strength on the jaw, strength on the lips
const T = {
  a: [.72, .38, 0, .04, 1, .6], A: [.30, .26, 0, .02, 1, .5], E: [.56, .34, 0, .14, 1, .8], e: [.41, .25, 0, .22, 1, .9], i: [.24, .16, 0, .32, 1, 1], O: [.56, .34, .46, 0, 1, 1.2], o: [.40, .26, .74, 0, 1, 1.4], u: [.24, .16, .95, 0, 1, 1.5],
  'a~': [.58, .34, 0, .02, 1, .6], 'e~': [.38, .24, 0, .20, 1, .9], 'i~': [.22, .16, 0, .30, 1, 1], 'o~': [.37, .25, .70, 0, 1, 1.4], 'u~': [.22, .16, .90, 0, 1, 1.5], y: [.18, .18, 0, .28, .7, .7], w: [.18, .18, .82, 0, .7, 1.2], 'y~': [.17, .17, 0, .24, .7, .7], 'w~': [.19, .19, .74, 0, .7, 1.2],
  p: [0, 0, .08, 0, 1, .3], b: [0, 0, .08, 0, 1, .3], m: [0, 0, .08, 0, 1, .3], f: [.05, .05, 0, .06, 1.6, .5], v: [.05, .05, 0, .06, 1.6, .5],
  t: [.11, .11, 0, .06, .9, .25], d: [.12, .12, 0, .06, .8, .25], n: [.13, .13, 0, .04, .8, .2], l: [.19, .19, 0, .04, .7, .2], r: [.20, .20, 0, 0, .5, .1], L: [.15, .15, 0, .14, .8, .4], N: [.15, .15, 0, .14, .8, .4],
  s: [.10, .10, 0, .16, 2.2, .4], z: [.11, .11, 0, .14, 1.8, .4], S: [.13, .13, .46, 0, 2.0, 1.1], Z: [.13, .13, .42, 0, 1.8, 1.0], T: [.12, .12, .26, 0, 1.8, .7], D: [.12, .12, .24, 0, 1.6, .7], k: [.19, .19, 0, 0, .5, .1], g: [.19, .19, 0, 0, .5, .1], R: [.22, .22, 0, 0, .5, .1]
};
const LEAD = 0.025;      // s: the mouth goes before the sound, as animators do; the borders of align.py are also a little late
const STRONG = 2.4;      // how much more a stressed vowel pulls the jaw than its neighbours: with 1 it stayed at 60 to 80 of 100 of its opening in the table
const CLOSE = .070, PART = .058;      // s: the lips come together in 70 ms and part in 58 ms after p, b, m: a short vowel after them still opens
const SHUT = { p: 1, b: 1, m: 1, f: .86, v: .86 }, FS = 480;
export function speech(sounds, dur, emph = {}) {
  const n = Math.ceil((dur + 1) * FS), S = sounds.map(([s, a, b, st, j]) => ({ s, a, b, o: (st === 2 ? T[s][0] : st === 1 ? .6 * T[s][1] + .4 * T[s][0] : T[s][1]) * (emph[j] ?? 1), pu: T[s][2], sp: T[s][3], jo: T[s][4] * (st === 2 ? STRONG : 1), li: T[s][5] * (st === 2 ? 1.5 : 1) }));
  // a pause: the mouth comes to rest calmly, and parts a little for the breath before the next phrase
  const rest = [{ a: -2, b: S[0].a - .10 }]; S.forEach((q, i) => { const e = S[i + 1]; if (e && e.a - q.b > .09) rest.push({ a: q.b + .05, b: e.a - .06 }); if (!e) rest.push({ a: q.b + .07, b: dur + 2 }); });
  for (const r of rest) if (r.b > r.a) S.push({ s: '_', a: r.a, b: r.b, o: 0, pu: .02, sp: 0, jo: 1.1, li: .7 });
  const D = (q, t, th0, th1) => { const d = t < q.a ? (q.a - t) / th0 : t > q.b ? (t - q.b) / th1 : 0; return Math.exp(-(d ** 1.35)); };
  const raw = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) { const t = (i / FS) - .5; let wo = 1e-6, o = 0, wl = 1e-6, p = 0, s = 0; for (const q of S) { if (t < q.a - .6 || t > q.b + .6) continue; if (!SHUT[q.s]) { const k = q.jo * D(q, t, .050, .055); wo += k; o += k * q.o; } const l = q.li * D(q, t, .085, .065); wl += l; p += l * q.pu; s += l * q.sp; } raw[0][i] = o / wo; raw[1][i] = p / wl; raw[2][i] = s / wl; }
  // soft: no corner in the movement
  const soft = (x, w) => { const m = Math.round(w * FS), k = []; let z = 0; for (let j = -m; j <= m; j++) { const v = Math.cos(j / (m + 1) * Math.PI / 2) ** 2; k.push(v); z += v; } return x.map((_, i) => { let v = 0; for (let j = -m; j <= m; j++) v += k[j + m] * x[clamp(i + j, 0, n - 1)]; return v / z; }); };
  const O = soft(raw[0], .030), P = soft(raw[1], .040), X = soft(raw[2], .040);
  const shut = S.filter(q => SHUT[q.s]).map(q => { const a = q.a - .012; return { a, b: Math.max(q.b - .004, a + .058), k: SHUT[q.s] }; });
  for (let i = 0; i < n; i++) { const t = i / FS - .5; for (const c of shut) if (t > c.a - .1 && t < c.b + .12) O[i] *= 1 - c.k * sstep(c.a - CLOSE, c.a, t) * (1 - sstep(c.b, c.b + PART, t)); }
  const get = x => t => { const u = clamp((t + .5 + LEAD) * FS, 0, n - 1.001), i = Math.floor(u); return x[i] + (x[i + 1] - x[i]) * (u - i); };
  return { open: get(O), pucker: get(P), spread: get(X), shut };
}
