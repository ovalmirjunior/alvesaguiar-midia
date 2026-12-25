// The young man in the shop, one take, to the lens: "Negaram meu crediário na loja. Nome sujo, e ninguém me avisou! Soube ali, na frente da fila."
// A pure function from time to pose numbers. Three layers: the head (a few slow turns of this text, and the small quick part of a movement measured on a video),
// the acting (gaze, brows, lids, frown) and the speech (one mouth shape for each sound, mixed by weight).
import { clamp } from './sdf.js';
import { MOVE } from './move.js';
import { voice, follow } from './voice.js';
const V = voice('R1'); export const DUR = V.DUR, LIFT = [99, 99, 99, 99];      // the length, the words and the sounds of the shot come from cues.js and sounds.js. LIFT: no fast flight of the hand in this shot, so each frame takes the same samples (main.js)
const mix = (a, b, x) => a + (b - a) * x, F = 1 / 24, bell = (t, c, s) => Math.exp(-(((t - c) / s) ** 2));
const ease = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
// a soft curve through [time, value] points: no overshoot at the points, no corner
const curve = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return mix(K[i - 1][1], K[i][1], ease(K[i - 1][0], K[i][0], t)); return K[K.length - 1][1]; };
// a measured curve, one value every 2 frames, Catmull-Rom between them
const meas = (A, t) => { const x = clamp(t / (2 * F), 0, A.length - 1.001), i = Math.floor(x), u = x - i, p = j => A[clamp(i + j, 0, A.length - 1)]; return p(0) + 0.5 * u * (p(1) - p(-1) + u * (2 * p(-1) - 5 * p(0) + 4 * p(1) - p(2) + u * (3 * (p(0) - p(1)) + p(2) - p(-1)))); };
/* The measured movement lasts 4.5 s. After its last value it goes on as its own image through that point: same speed there, so no corner. quick: what is left without its slow turns, which belong to another text */
const ext = A => { const n = A.length - 1, B = [...A]; for (let k = 1; k <= 54; k++) B.push(2 * A[n] - A[n - k]); return B; };
const quick = A => { const B = ext(A); return B.map((v, i) => { let s = 0, w = 0; for (let j = -10; j <= 10; j++) { const g = Math.exp(-(j * j) / 18); s += g * B[clamp(i + j, 0, B.length - 1)]; w += g; } return v - s / w; }); };
const YAW = quick(MOVE.yaw), PITCH = quick(MOVE.pitch), ROLL = ext(MOVE.roll);

/* speech: [start, end, sound, strength]; voice.js makes the table from the sounds of the voice.
   The round mouths (o, u, U) are a little wider, more open and less round than in p11 (there o .30 .65, u .14 .90, U .34 .92): four readers saw a small hole in the beard */
const S = {              // open, pucker, wide, press, tongueUp, teethClose, fv
  _: [0.035, 0, 0, 0, 0, 0, 0], m: [0, 0.05, 0, 1, 0, 0, 0], s: [0.13, 0, 0.22, 0, 0, 1, 0], z: [0.13, 0, 0.22, 0, 0, 1, 0], t: [0.15, 0, 0.12, 0, 1, 0.6, 0], l: [0.20, 0, 0.12, 0, 1, 0.2, 0], n: [0.17, 0, 0.16, 0, 1, 0.35, 0], v: [0.10, 0, 0.04, 0, 0, 0.4, 1],
  j: [0.15, 0.55, 0, 0, 0, 0.9, 0], g: [0.18, 0, 0.05, 0, 0, 0, 0], r: [0.20, 0, 0.05, 0, 0.7, 0.2, 0], h: [0.24, 0, 0.08, 0, 0, 0, 0],
  a: [0.56, 0, 0.05, 0, 0, 0, 0], A: [0.30, 0, 0.06, 0, 0, 0, 0], E: [0.42, 0, 0.22, 0, 0, 0, 0], e: [0.31, 0, 0.26, 0, 0, 0, 0], i: [0.17, 0, 0.42, 0, 0, 0.2, 0], o: [0.42, 0.37, 0.04, 0, 0, 0, 0], O: [0.48, 0.26, 0.05, 0, 0, 0, 0], u: [0.25, 0.47, 0.02, 0, 0, 0, 0], U: [0.42, 0.50, 0.01, 0, 0, 0, 0]
};
export const WORD = V.WORD;      // start and end of each word in the shot
const EMPH = [['crediario', 1.10], ['nome', 1.08], ['sujo', 1.12], ['ninguem', 1.35], ['avisou', 1.18], ['soube', 0.90], ['ali', 0.90], ['na2', 0.85], ['frente', 0.90], ['da', 0.85], ['fila', 0.90]];      // how wide the mouth goes in a word: he is loud in the first two sentences and low in the last one. Not the round vowels: more of them makes a small hole in the beard
const LINE = V.LINE.map(([a, b, k, g]) => [a, b, k, k === '_' || 'uUoO'.includes(k) ? g : EMPH.reduce((m, [w, x]) => 0.5 * (a + b) >= WORD[w][0] && 0.5 * (a + b) <= WORD[w][1] ? m * x : m, g)]);
/* The acting below is written in the seconds of the guide voice (GUIDE: the starts of its words). guide(t) gives the moment of the guide that belongs to the moment t of the voice in WORD: with another voice the eyes, brows and head keep their words. With the guide itself guide(t) is t. real(g): the way back (gen/arm_times.mjs) */
const GUIDE = { negaram: 0.10, meu: 0.515, crediario: 0.69, na: 1.23, loja: 1.325, nome: 2.09, sujo: 2.355, e: 2.95, ninguem: 3.02, me: 3.34, avisou: 3.43, soube: 4.18, ali: 4.545, na2: 4.935, frente: 5.06, da: 5.455, fila: 5.555 }, ENDS = { loja: 1.74, sujo: 2.825, avisou: 3.935, ali: 4.80, fila: 5.94 }, GDUR = 6.333333;
export const { guide, real } = follow((() => { const A = [[0, 0]]; for (const k in GUIDE) { A.push([WORD[k][0], GUIDE[k]]); if (ENDS[k]) A.push([WORD[k][1], ENDS[k]]); } A.push([DUR, GDUR]); return A.filter((p, i) => !i || p[0] - A[i - 1][0] > 0.02 && p[1] - A[i - 1][1] > 0.02); })());
// how much a sound insists on its shape: [jaw, round lips, wide lips, tongue and teeth]. t, l, n, r, g and h leave the lips to their neighbours
const HARD = { m: [5, 0.5, 0.3, 1.5], s: [1.8, 0.35, 0.5, 1.6], z: [1.5, 0.3, 0.5, 1.4], j: [1.6, 1.4, 0.6, 1.5], t: [0.55, 0.12, 0.15, 1.2], l: [0.45, 0.12, 0.15, 1.2], n: [0.50, 0.12, 0.18, 1.2], v: [2.2, 0.25, 0.3, 1.8], r: [0.35, 0.10, 0.10, 0.8], g: [0.35, 0.08, 0.08, 0.3], h: [0.30, 0.08, 0.08, 0.3],
  a: [1.4, 0.8, 0.7, 0.8], A: [0.9, 0.5, 0.5, 0.8], E: [1.4, 0.8, 0.9, 0.8], e: [1.1, 0.8, 0.9, 0.8], i: [1.0, 0.9, 1.1, 0.8], o: [1.4, 1.6, 0.8, 0.8], O: [1.4, 1.3, 0.8, 0.8], u: [1.2, 1.8, 0.8, 0.8], U: [1.6, 1.9, 0.8, 0.8], _: [1, 1, 1, 1] };
function speech(t) {
  t += 0.034;      // the mouth is a little ahead of the sound
  const v = [0, 0, 0, 0, 0, 0, 0], W = [0, 0, 0, 0, 0, 0, 0];
  for (const [a, b, k, g] of LINE) {
    // it arrives before the sound, holds to three quarters of it, then fades: the front is longer than the tail
    const on = a + 0.012, off = a + 0.75 * (b - a), T = S[k], H = HARD[k];
    for (let i = 0; i < 7; i++) {
      const c = i === 1 ? 1 : i === 2 ? 2 : i === 0 || i === 3 ? 0 : 3, lead = c === 1 ? 0.085 : c === 2 ? 0.075 : i === 3 ? 0.028 : 0.050, tail = c === 1 ? 0.060 : c === 2 ? 0.065 : i === 3 ? 0.026 : 0.042;
      const d = t < on ? (on - t) / lead : t > off ? (t - off) / tail : 0, w = H[c] * Math.exp(-d * d) + 1e-9; v[i] += w * T[i] * (i < 3 ? g : 1); W[i] += w; }
  }
  const [open, pucker, wide, press, tongueUp, teethClose, fv] = v.map((x, i) => x / W[i]);
  return { open: open * (1 - 0.9 * press), pucker, wide, press, tongueUp, teethClose, fv };
}
/* The mouth needs about 3 frames to arrive at a shape. slow(f, n) is the mean of f over the n frames around t: it can change in one frame by 1/n of its range and not more, and it still depends on t only */
const STEP = F / 8, T0 = -0.4, NS = Math.ceil((DUR + 0.8) / STEP);
const slow = (f, n) => { const A = [0], w = n * F; for (let i = 0; i < NS; i++) A.push(A[i] + f(T0 + (i + 0.5) * STEP) * STEP);
  const I = t => { const x = clamp((t - T0) / STEP, 0, NS - 1e-6), i = Math.floor(x); return mix(A[i], A[i + 1], x - i); }; return t => (I(t + w / 2) - I(t - w / 2)) / w; };
const say = k => t => speech(t)[k];
// no smile in this shot (the OP, 2026-12-24, on R11): the numbers smile, smileL and smileR never go over 0. The width of the lips in e, i and s goes through the number wide
const open = slow(say('open'), 4.3), pucker = slow(say('pucker'), 4.25), wide = slow(say('wide'), 3), press = slow(say('press'), 1.9), tongueUp = slow(say('tongueUp'), 2), teethClose = slow(say('teethClose'), 3.6), fv = slow(say('fv'), 2.2);

/* THE ACTING, in the seconds of the guide. The eyes go first, then the head, then the mouth. Calm eyes: four places in 6.3 s (the till screen, the lens, down and aside, a little deeper); every way between two of them goes with a blink or with a turn of the head.
   0.00 lips shut, hurt: he looks at the till screen beside him. "Negaram": still there. 0.60 "meu crediário": a blink, the head turns, he tells it to the lens, upset.
   2.09 "Nome sujo": the brows come down and together. 2.95 "e ninguém me avisou!": the inner ends of the brows go up, wide eyes, the head says no on "ninguém", the shoulders rise.
   3.95 the shame: a blink, the eyes sink from the lens, down and to his left, away from the till screen; then the head follows. "Soube ali, na frente da fila.": low, small mouth, he does not look up again. 5.95 a slow blink, the head sinks a little more, the lips press together. */
const LOOKS = [-0.60, -0.04];      // where the till screen stands for his eyes
const GX = [[0.60, LOOKS[0]], [0.71, 0]], GY = [[0.60, LOOKS[1]], [0.71, 0]];
// the gaze sinks: from, to, how far to his left and down. sink() has soft ends and one even speed between them, so the eyes never jump: under 0.05 rad in a frame
const SINKS = [[3.97, 4.47, 0.18, -0.45], [5.90, 6.22, 0.02, -0.12]], sink = (g, [a, b]) => { const x = clamp((g - a) / (b - a), 0, 1), r = 0.12; return (x < r ? x * x / (2 * r) : x < 1 - r ? x - r / 2 : 1 - r - (1 - x) * (1 - x) / (2 * r)) / (1 - r); };
const calm = g => 1 - 0.70 * ease(3.95, 4.40, g);      // the quick movements of the head fade: he stands still, ashamed
const BROW = [[0, 0.30], [0.50, 0.30], [0.74, 0.10], [1.05, 0.28], [1.32, 0.10], [1.85, 0.08], [2.02, 0.16], [2.20, 0.00], [2.80, 0.04], [2.98, 0.20], [3.22, 0.50], [3.60, 0.42], [3.92, 0.34], [4.20, 0.10], [4.62, 0.16], [5.20, 0.30], [5.60, 0.20], [6.33, 0.14]];      // both brows
const SHAME = [[0, 0.90], [0.58, 0.85], [0.86, 0.60], [1.70, 0.55], [2.02, 0.35], [2.20, 0.18], [2.80, 0.24], [3.12, 0.82], [3.70, 0.88], [4.00, 0.86], [4.35, 1], [6.33, 1]];      // the inner ends of the brows go up, the corners of the mouth a little down
const UPSET = [[0, 0.42], [0.58, 0.42], [0.90, 0.55], [1.70, 0.42], [2.05, 0.62], [2.50, 0.70], [2.98, 0.70], [3.30, 0.95], [3.80, 0.80], [4.15, 0.16], [4.60, 0.10], [6.33, 0.10]], ANGER = [[1.95, 0], [2.16, 0.60], [2.72, 0.62], [3.02, 0.50], [3.50, 0.45], [3.92, 0]];      // the fold between the brows; brows down and together
const LIDS = [[0, 0.60], [0.55, 0.55], [0.78, 0.66], [1.60, 0.52], [2.06, 0.62], [2.90, 0.66], [3.22, 0.98], [3.66, 0.86], [3.93, 0.50], [4.16, 0.28], [5.20, 0.32], [5.90, 0.20], [6.33, 0.18]];
/* blinks: start, down, shut, up, how far */
const BL = [[0.585, 0.07, 0.02, 0.14, 1], [1.87, 0.07, 0.02, 0.15, 1], [3.955, 0.08, 0.03, 0.17, 1], [5.93, 0.10, 0.04, 0.17, 1]];
const blink = t => BL.reduce((m, [a, dn, hold, up, k]) => Math.max(m, k * ease(a, a + dn, t) * (1 - ease(a + dn + hold, a + dn + hold + up, t))), 0);
const BEAT = [[0.35, 0.7], [1.04, 1], [1.45, 0.7], [2.20, 0.9], [2.54, 0.9], [3.24, 0.9], [3.78, 1], [4.37, 0.45], [4.72, 0.5], [5.22, 0.45], [5.70, 0.4]];      // the stressed syllables: a small nod
const beat = (t, s = 0.075) => BEAT.reduce((m, [c, k]) => m + k * bell(t, c, s), 0);
/* The lips meet at each p, b and m. The mean over 4.3 frames eats a short sound: the p of "pra" and the one of "empresa" last 0.025 s, and the mouth stayed open by 0.05 there (finding F4 of the review of 2026-12-24). So the mouth is shut from one frame before to one frame after the middle of the sound (0.034 s early, as the whole mouth is): a hold of 0.083 s, so at least one frame of the film is shut for all the time of its open shutter, and its neighbour is shut or almost shut. Before the hold the mouth closes, and after it the mouth opens, by at most 0.195 in a frame.
   Only the number open obeys: talk(t), and with it the smile, the frown and the chin, stay as they were */
const MEET = V.SOUND.filter(q => 'mpb'.includes(q[0])).map(q => 0.5 * (q[1] + q[2]) - 0.034);
const meet = t => MEET.reduce((m, c) => Math.min(m, 0.195 * Math.max(0, Math.abs(t - c) / F - 1)), 1);
const talk = t => clamp(open(t) * 2.2 + pucker(t), 0, 1);

/* the head: turn (0: to the lens, less: to the side of his phone) and nod (over 0: down). It leaves after the eyes and takes 0.4 to 0.6 s */
const TURN = [[0, -0.33], [0.54, -0.33], [1.04, -0.20], [2.00, -0.19], [2.85, -0.21], [3.90, -0.20], [4.06, -0.20], [4.70, -0.10], [5.60, -0.12], [6.33, -0.09]];
const NOD = [[0, 0.04], [0.52, 0.04], [0.98, -0.01], [1.70, 0.02], [2.20, 0.05], [2.86, 0.03], [3.20, -0.03], [3.86, 0.00], [4.08, 0.02], [4.72, 0.16], [5.60, 0.17], [6.06, 0.205], [6.33, 0.22]];
const TILT = [[0, 0.04], [0.56, 0.04], [1.04, 0.00], [2.00, 0.02], [3.20, 0.06], [3.92, 0.05], [4.72, 0.07], [6.33, 0.07]];
const NO = t => 0.085 * Math.sin((t - 2.99) / 0.42 * 2 * Math.PI) * ease(2.95, 3.08, t) * (1 - ease(3.42, 3.76, t));      // the head says no on "ninguém"
const turn = t => curve(TURN, t);
const HUSH = [[0, 0.55], [0.03, 0.50], [0.11, 0], [5.98, 0], [6.18, 0.60], [6.33, 0.60]];      // the lips pressed together before the first word and after the last one
const AIR = [[0, 0.5], [0.08, 0.6], [1.76, -0.7], [2.04, 0.8], [2.84, -0.1], [2.96, 0.2], [3.94, -0.8], [4.14, 0.5], [4.82, -0.1], [4.94, 0.1], [5.96, -0.8], [6.33, -1.0]];      // the breath
export function poseAt(t, t0 = t) {          // t0: time of the frame; t: a moment inside the open shutter
  const w1 = Math.sin(t * 1.31 + 0.4), w2 = Math.sin(t * 0.93 + 2.1), w3 = Math.sin(t * 2.3 + 1.0), tk = talk(t);
  const jx = 0.004 * Math.sin(Math.floor(t0 * 2.7) * 12.9), jy = 0.0027 * Math.sin(Math.floor(t0 * 2.1) * 7.7);      // the eye never rests on one point
  const g = guide(t), shame = curve(SHAME, g), up = curve(UPSET, g), ang = curve(ANGER, g), bk = blink(g), hush = curve(HUSH, g), pr = Math.max(press(t), hush), body = turn(guide(t - 0.16)); let x = curve(GX, g), y = curve(GY, g); for (const q of SINKS) { x += q[2] * sink(g, q); y += q[3] * sink(g, q); }
  return {
    gazeX: x + jx, gazeY: y + jy, blink: bk, lidUp: curve(LIDS, g) * (1 - bk),
    brow: curve(BROW, g), browInR: 0.10 + 0.84 * shame + 0.12 * ang, browInL: 0.10 + 0.74 * shame + 0.10 * ang, browOutR: -0.22 * shame - 0.04 * ang, browOutL: -0.12 * shame - 0.03 * ang, furrow: 0.14 * shame + 0.86 * up,
    smile: 0, smileL: -0.05 * shame, smileR: -0.06 * shame, wide: 0.90 * wide(t), frown: (0.26 * shame + 0.20 * up + 0.35 * ang) * (1 - 0.5 * tk),
    open: Math.min(open(t) * (1 - 0.8 * press(t)), meet(t)) * (1 - Math.min(1, 1.9 * hush)), pucker: pucker(t), press: pr, tongueUp: tongueUp(t), teethClose: teethClose(t), fv: fv(t), jawSide: 0.10 * w3 * tk,
    headTurn: turn(g) + NO(g) + 0.30 * calm(g) * meas(YAW, t) + 0.008 * w2, nod: curve(NOD, g) + 0.60 * calm(g) * meas(PITCH, t) + 0.030 * beat(g) + 0.006 * w1, headTilt: -0.60 * calm(g) * meas(ROLL, t) - 0.030 * shame + curve(TILT, g) + 0.006 * w3,
    breath: curve(AIR, g), bodyTurn: 0.27 * body, lean: 0.10 * (body + 0.35) + 0.004 * w1
  };
}
