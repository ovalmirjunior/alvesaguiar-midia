// From any voice to the mouth and to the moments of the acting. In: cues.js (the length of the shot) and sounds.js (word and sound times of the voice, written by RR/L/gen/align.py). Nothing here names a second of a voice.
import CUES from './cues.js';
import SOUNDS from './sounds.js';
const plain = w => w.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase();
// the sounds of the voice as shapes of the mouth (the table S in timeline.js): p and b close like m; d and t, k and g, f and v look the same; tch, dj, ch and j round the lips a little; R is the strong r
const SHAPE = { p: 'm', b: 'm', m: 'm', t: 't', d: 't', T: 'j', D: 'j', S: 'j', Z: 'j', k: 'g', g: 'g', f: 'v', v: 'v', s: 's', z: 'z', n: 'n', N: 'n', l: 'l', L: 'l', r: 'r', R: 'h', y: 'i', w: 'u', A: 'A', a: 'a', e: 'e', E: 'E', i: 'i', o: 'o', O: 'O', u: 'u' };
const WIDE = { a: 1.22, e: 1.22, E: 1.18, i: 1.10, o: 1.22, O: 1.15, u: 1.10 };      // how much wider the mouth goes on the stressed vowel of a word
export function voice(shot) {
  const V = SOUNDS[shot], DUR = CUES.shots[shot].dur, LINE = [], WORD = {}, STRESSED = []; let T = -0.60;
  for (const [s0, a, b, stress] of V.sounds) {
    const s = s0.replace('~', ''); if (a - T > 0.050) LINE.push([T + (T < 0 ? 0 : 0.015), a - (T < 0 ? 0.005 : 0.015), '_', 1]);
    LINE.push([a, b, s === 'u' && stress === 2 ? 'U' : SHAPE[s], stress === 2 ? WIDE[s] || 1 : s === 'a' ? (stress ? 0.92 : 0.85) : 1]); if (stress === 2) STRESSED.push(0.5 * (a + b)); T = b; }
  LINE.push([T + 0.09, T + 1.60, '_', 1]);
  for (const [w, a, b] of V.words) { let k = plain(w); if (WORD[k]) k += '2'; WORD[k] = [a, b]; }
  return { DUR, LINE, WORD, STRESSED, SOUND: V.sounds };
}
// guide(t): the moment of the guide voice that belongs to the moment t of this voice; real(g): the way back. A: [this voice, guide voice], in rising order. A mean over a quarter of a second takes the corners out, so the speed of a move never jumps at a word
export function follow(A) {
  const way = t => { let i = 1; while (i < A.length - 1 && t >= A[i][0]) i++; const [a, u] = A[i - 1], [b, v] = A[i]; return t < 0 ? t : t >= A[A.length - 1][0] ? A[A.length - 1][1] + t - A[A.length - 1][0] : u + (v - u) * (t - a) / (b - a); };
  const guide = t => { let s = 0; for (let k = -4; k <= 4; k++) s += way(t + k * 0.03) - k * 0.03; return s / 9; };
  const real = g => { let a = -3, b = A[A.length - 1][0] + 2; for (let i = 0; i < 44; i++) { const m = 0.5 * (a + b); if (guide(m) < g) a = m; else b = m; } return 0.5 * (a + b); };
  return { guide, real };
}
