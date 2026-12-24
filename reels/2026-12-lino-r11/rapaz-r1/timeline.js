// The young man at home, one take, to the lens: "Paguei a conta, e cortaram minha luz! Aí paguei a mesma conta de novo, pra religar."
// A pure function from time to pose numbers. Three layers: the head (a few slow turns of this text, and the small quick part of a movement measured on a video),
// the acting (gaze, brows, smile) and the speech (one mouth shape for each sound, mixed by weight). The light of the home stands in power.js.
import { clamp } from './sdf.js';
import { MOVE } from './move.js';
import { voice } from './voice.js';
const V = voice('R1'); export const DUR = V.DUR;      // the length, the words and the sounds of the shot come from cues.js and sounds.js
const mix = (a, b, x) => a + (b - a) * x, F = 1 / 24, bell = (t, c, s) => Math.exp(-(((t - c) / s) ** 2));
const ease = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
// a soft curve through [time, value] points: no overshoot at the points, no corner
const curve = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return mix(K[i - 1][1], K[i][1], ease(K[i - 1][0], K[i][0], t)); return K[K.length - 1][1]; };
// a measured curve, one value every 2 frames, Catmull-Rom between them
const meas = (A, t) => { const x = clamp(t / (2 * F), 0, A.length - 1.001), i = Math.floor(x), u = x - i, p = j => A[clamp(i + j, 0, A.length - 1)]; return p(0) + 0.5 * u * (p(1) - p(-1) + u * (2 * p(-1) - 5 * p(0) + 4 * p(1) - p(2) + u * (3 * (p(0) - p(1)) + p(2) - p(-1)))); };
/* The measured movement lasts 4.5 s. After its last value it goes on as its own image through that point: same speed there, so no corner. quick: what is left without its slow turns, which belong to another text */
const ext = A => { const n = A.length - 1, B = [...A]; for (let k = 1; k <= 26; k++) B.push(2 * A[n] - A[n - k]); return B; };
const quick = A => { const B = ext(A); return B.map((v, i) => { let s = 0, w = 0; for (let j = -10; j <= 10; j++) { const g = Math.exp(-(j * j) / 18); s += g * B[clamp(i + j, 0, B.length - 1)]; w += g; } return v - s / w; }); };
const YAW = quick(MOVE.yaw), PITCH = quick(MOVE.pitch), ROLL = ext(MOVE.roll);

/* speech: [start, end, sound, strength]; voice.js makes the table from the sounds of the voice.
   The round mouths (o, u, U) are a little wider, more open and less round than in p11 (there o .30 .65, u .14 .90, U .34 .92): four readers saw a small hole in the beard */
const S = {              // open, pucker, wide, press, tongueUp, teethClose, fv
  _: [0.035, 0, 0, 0, 0, 0, 0], m: [0, 0.05, 0, 1, 0, 0, 0], s: [0.13, 0, 0.22, 0, 0, 1, 0], z: [0.13, 0, 0.22, 0, 0, 1, 0], t: [0.15, 0, 0.12, 0, 1, 0.6, 0], l: [0.20, 0, 0.12, 0, 1, 0.2, 0], n: [0.17, 0, 0.16, 0, 1, 0.35, 0], v: [0.10, 0, 0.04, 0, 0, 0.4, 1],
  j: [0.15, 0.55, 0, 0, 0, 0.9, 0], g: [0.18, 0, 0.05, 0, 0, 0, 0], r: [0.20, 0, 0.05, 0, 0.7, 0.2, 0], h: [0.24, 0, 0.08, 0, 0, 0, 0],
  a: [0.56, 0, 0.05, 0, 0, 0, 0], A: [0.30, 0, 0.06, 0, 0, 0, 0], E: [0.42, 0, 0.22, 0, 0, 0, 0], e: [0.31, 0, 0.26, 0, 0, 0, 0], i: [0.17, 0, 0.42, 0, 0, 0.2, 0], o: [0.42, 0.37, 0.04, 0, 0, 0, 0], O: [0.48, 0.26, 0.05, 0, 0, 0, 0], u: [0.25, 0.47, 0.02, 0, 0, 0, 0], U: [0.42, 0.50, 0.01, 0, 0, 0, 0]
};
const LINE = V.LINE;
export const WORD = { ...V.WORD, gar: V.SOUND.filter(q => q[0] === 'g').at(-1)[1] };      // start and end of each word in the shot; gar: the last syllable of "religar"
/* The acting below is written in the seconds of the guide voice (GUIDE: its word times). guide(t) gives the moment of the guide that belongs to the moment t of the voice in WORD: with another voice the eyes, brows, head and smile keep their words. With the guide itself guide(t) is t */
const GUIDE = {paguei: [0.01, 0.29], a: [0.29, 0.374], conta: [0.374, 0.82], e: [0.965, 1.063], cortaram: [1.063, 1.51], minha: [1.51, 1.765], luz: [1.765, 2.065], ai: [2.42, 2.63], paguei2: [2.63, 2.965], a2: [2.965, 3.025], mesma: [3.025, 3.398], conta2: [3.398, 3.742], de: [3.742, 3.845], novo: [3.845, 4.215], pra: [4.35, 4.505], religar: [4.505, 4.98], gar: 4.705};
/* The light falls on "conta", and it is dark by 0.5 s whatever the voice does; it comes back on the last syllable of "religar". The acting around the two events hangs on the light, not on the word: FALLF and RISEF are the first darker and the first lighter frame (power.js takes them from here).
   After the last syllable the acting runs to its last smile in the time that the shot leaves: the breath of relief starts inside the word when the shot is short */
export const FALLF = clamp(Math.ceil(WORD.conta[0] * 24 - 1e-6), 5, 9), RISEF = Math.ceil(WORD.gar * 24 - 1e-6);
const ANCHOR = (() => { const A = [[0, 0]]; for (const k of Object.keys(GUIDE)) if (k !== 'gar') A.push(k === 'conta' ? [FALLF / 24, 9 / 24] : [WORD[k][0], GUIDE[k][0]]); A.push([RISEF / 24, 113 / 24], [DUR, Math.min(136 / 24, 113 / 24 + 1.6 * (DUR - RISEF / 24))]);
  A.sort((p, q) => p[0] - q[0]); return A.filter((p, i) => !i || p[0] - A[i - 1][0] > 0.02 && p[1] > A[i - 1][1]); })();
const way = t => { let i = 1; while (i < ANCHOR.length - 1 && t >= ANCHOR[i][0]) i++; const [a, u] = ANCHOR[i - 1], [b, v] = ANCHOR[i]; return t < 0 ? t : t >= DUR ? v + t - b : u + (v - u) * (t - a) / (b - a); };
export const guide = t => { let s = 0; for (let k = -4; k <= 4; k++) s += way(t + k * 0.03) - k * 0.03; return s / 9; };      // a mean over a quarter of a second: the speed of the acting has no corner at a word
export const real = g => { let a = -1, b = DUR + 1; for (let i = 0; i < 40; i++) { const m = 0.5 * (a + b); if (guide(m) < g) a = m; else b = m; } return 0.5 * (a + b); };      // the way back: where a moment of the guide stands in this voice (gen/arm_times.mjs)
const HAND0 = real(0.70); export const LIFT = [HAND0 + 0.22, HAND0 + 0.95, HAND0 + 0.51, HAND0 + 0.80];      // while the hand flies up, a frame takes more samples (main.js): from, to, fastest from, to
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
const say = k => t => speech(t)[k];      // the shot begins with 0.10 s of silence: the lips close for the P of "Paguei" and open with its sound
// the smile: none in this shot (the OP, 2026-12-24: "o rapaz da um sorriso desnecessario, ali a situacao da embaraçosa"). GLEE is the neutral mouth of this face before the light goes (0.16 in FACES of character.js) and 0 after it; ARCH, SQUINT and HALF, which made the dry smiles, are 0
const GLEE = [[0, 0.14], [0.42, 0.11], [0.58, 0], [5.7, 0]];
const open = slow(say('open'), 4.3), pucker = slow(t => say('pucker')(t) * (1 - 0.24 * curve(GLEE, guide(t))), 4.25), wide = slow(say('wide'), 3), press = slow(say('press'), 1.9), tongueUp = slow(say('tongueUp'), 2), teethClose = slow(say('teethClose'), 3.6), fv = slow(say('fv'), 2.2);

/* THE ACTING. The eyes go first, then the head, then the mouth. Calm eyes: they rest on five places in 5.7 s (lens, lamp, lens, phone, lens); every way between two of them goes with a blink or a turn of the head.
   0.00 he speaks to the lens, the lamp is on. 0.42 the light dies inside "conta": a surprise: eyes wide, up to the lamp, brows high, chin up, no blink; the sentence goes on.
   1.02 "e cortaram": back to the lens, upset: the brows down and together, the head says no. "minha luz!": the inner ends of the brows go up, a large mouth.
   2.34 "Aí paguei a mesma conta": down to the phone. 3.46 "de novo, pra religar": to the lens, embarrassed: the inner ends of the brows up, the corners of the mouth a little down.
   4.71 the light is back inside "religar": the brows go up a little. Then he is ashamed: the eyes sink from the lens, down and a little to his left, away from the lens and from the phone, with one slow blink on the way, and stay there; the head sinks by one or two degrees, one short breath out, the lips press together lightly. */
// the gaze sinks: from, to (seconds of the guide), how far to the side and down. sink() has soft ends and one even speed between them, so the eyes never jump: under 0.05 rad in a frame
const SINK = [4.72, 5.37, 0.1, -0.54], sink = g => { const x = clamp((g - SINK[0]) / (SINK[1] - SINK[0]), 0, 1), r = 0.12; return (x < r ? x * x / (2 * r) : x < 1 - r ? x - r / 2 : 1 - r - (1 - x) * (1 - x) / (2 * r)) / (1 - r); };
const ASIDE = [[5.04, 0], [5.56, 0.03]];      // the head follows the eyes a little: only the head, so the arm and the shirt keep their bake
const calm = g => 1 - 0.75 * ease(4.70, 5.02, g);      // the quick movements of the head fade: he stands still, ashamed
const LAMP = [-0.27, 0.42];      // the lamp that lights him stands high at the left of the lens
const GX = [[0.53, 0], [0.64, LAMP[0]], [1.02, LAMP[0]], [1.13, 0]], GY = [[0.53, 0], [0.64, LAMP[1]], [1.02, LAMP[1]], [1.13, 0]];
const BROW = [[0, 0.20], [0.42, 0.18], [0.57, 1.20], [0.96, 1.05], [1.10, 0.04], [1.24, -0.03], [1.48, -0.02], [1.66, 0.14], [1.87, 0.62], [2.10, 0.48], [2.46, 0.06], [2.98, 0.04], [3.11, 0.30], [3.34, 0.12], [3.62, 0.34], [3.78, 0.62], [4.00, 0.66], [4.32, 0.40], [4.68, 0.34], [4.90, 0.64], [5.12, 0.46], [5.44, 0.20], [5.7, 0.18]];      // both brows
const ARCH = [[0, 0], [5.7, 0]];      // his left brow alone, the one near the lens
const LIDS = [[0, 0.50], [0.42, 0.50], [0.55, 1.00], [1.00, 1.00], [1.13, 0.64], [1.50, 0.64], [1.87, 0.95], [2.12, 0.75], [2.42, 0.30], [3.40, 0.25], [3.62, 0.75], [4.00, 0.62], [4.66, 0.55], [4.86, 0.70], [5.08, 0.44], [5.42, 0.20], [5.7, 0.18]];
const SQUINT = [[0, 0], [5.7, 0]];      // the smile lifts the lower lid beside it
const SHAME = [[0, 0.22], [0.42, 0.22], [0.58, 0.46], [1.00, 0.44], [1.14, 0], [1.48, 0], [1.72, 0.85], [2.10, 1], [2.50, 0.72], [3.00, 0.66], [3.46, 0.70], [3.78, 1], [4.62, 1], [4.90, 0.82], [5.10, 0.82], [5.42, 1], [5.7, 1]];      // the inner ends of the brows go up, the corners of the mouth a little down
const UPSET = [[1.00, 0], [1.15, 0.75], [1.50, 0.75], [1.74, 0.45], [2.08, 0.40], [2.42, 0]], ANGER = [[1.00, 0], [1.15, 1], [1.50, 1], [1.70, 0]], HALF = [[0, 0], [5.7, 0]];      // the fold between the brows; brows down and together on "cortaram"; the smile on one side
/* blinks: start, down, shut, up, how far. None at the two events of the light; the last one is the breath of relief */
const BL = [[1.005, 0.07, 0.02, 0.14, 1], [2.32, 0.08, 0.03, 0.17, 1], [3.445, 0.07, 0.02, 0.15, 1], [4.98, 0.10, 0.04, 0.16, 1]];
const blink = t => BL.reduce((m, [a, dn, hold, up, k]) => Math.max(m, k * ease(a, a + dn, t) * (1 - ease(a + dn + hold, a + dn + hold + up, t))), 0);
const BEAT = [[0.22, 0.6], [0.48, 0.9], [1.36, 0.8], [1.90, 1], [2.52, 0.6], [2.92, 0.7], [3.13, 1], [3.48, 0.8], [3.96, 1], [4.86, 0.5]];      // the stressed syllables: a small nod
const beat = (t, s = 0.075) => BEAT.reduce((m, [c, k]) => m + k * bell(t, c, s), 0);
/* The lips meet at each p, b and m. The mean over 4.3 frames eats a short sound: the p of "pra" and the one of "empresa" last 0.025 s, and the mouth stayed open by 0.05 there (finding F4 of the review of 2026-12-24). So the mouth is shut from one frame before to one frame after the middle of the sound (0.034 s early, as the whole mouth is): a hold of 0.083 s, so at least one frame of the film is shut for all the time of its open shutter, and its neighbour is shut or almost shut. Before the hold the mouth closes, and after it the mouth opens, by at most 0.195 in a frame.
   Only the number open obeys: talk(t), and with it the smile, the frown and the chin, stay as they were */
const MEET = V.SOUND.filter(q => 'mpb'.includes(q[0])).map(q => 0.5 * (q[1] + q[2]) - 0.034);
const meet = t => MEET.reduce((m, c) => Math.min(m, 0.195 * Math.max(0, Math.abs(t - c) / F - 1)), 1);
const talk = t => clamp(open(t) * 2.2 + pucker(t), 0, 1);
const smile = slow(t => Math.min(1, curve(GLEE, guide(t)) * (1 - 0.55 * pucker(t)) * (1 - 0.18 * talk(t)) * (1 - 0.20 * press(t)) + 0.30 * wide(t)), 7);      // the cheeks are slower than the lips

/* the head: turn (0: to the lens, less: to the side of his phone) and nod (over 0: down). It leaves after the eyes and takes 0.4 to 0.6 s */
const TURN = [[0, -0.25], [0.50, -0.25], [0.92, -0.36], [1.04, -0.36], [1.42, -0.19], [2.28, -0.18], [2.80, -0.40], [3.40, -0.38], [3.98, -0.20], [4.70, -0.22], [5.10, -0.27], [5.56, -0.17], [5.7, -0.17]];
const NOD = [[0, 0.00], [0.43, 0.00], [0.80, -0.16], [1.04, -0.16], [1.36, 0.06], [1.88, -0.02], [2.26, 0.00], [2.80, 0.20], [3.40, 0.18], [3.92, 0.03], [4.64, 0.05], [5.00, 0.052], [5.46, 0.070], [5.7, 0.072]];
const TILT = [[0, 0], [2.30, 0], [2.90, 0.05], [3.42, 0.05], [3.95, 0.10], [4.62, 0.10], [5.10, 0.05], [5.55, 0.00]];
const NO = t => 0.085 * Math.sin((t - 1.08) / 0.42 * 2 * Math.PI) * ease(1.03, 1.18, t) * (1 - ease(1.55, 1.85, t));      // the head says no on "cortaram"
const turn = t => curve(TURN, t);
/* LK: the gaze that meets the glass of the phone, one value for each frame from the frame f (written by gen/gaze2.py from the baked phone) */
const LOOK = t => ease(2.34, 2.47, t) * (1 - ease(3.46, 3.58, t));
/*LK*/const LK = [{f: 62, x: [-0.491, -0.492, -0.492, -0.492, -0.492, -0.491, -0.49, -0.489, -0.487, -0.484, -0.482, -0.481, -0.479, -0.478, -0.477, -0.476, -0.475, -0.473, -0.472, -0.47, -0.468, -0.466, -0.463, -0.461, -0.459, -0.458, -0.456, -0.455, -0.454, -0.454, -0.453, -0.453, -0.453, -0.453, -0.453, -0.453, -0.453, -0.452, -0.452], y: [-0.531, -0.533, -0.536, -0.539, -0.544, -0.549, -0.555, -0.561, -0.567, -0.573, -0.579, -0.584, -0.589, -0.594, -0.598, -0.602, -0.606, -0.611, -0.615, -0.619, -0.623, -0.626, -0.63, -0.632, -0.635, -0.637, -0.639, -0.64, -0.641, -0.641, -0.64, -0.639, -0.637, -0.635, -0.631, -0.627, -0.623, -0.618, -0.614]}];/*KL*/
const tab = (A, x) => { const c = clamp(x, 0, A.length - 1.001), i = Math.floor(c), u = c - i, p = j => A[clamp(i + j, 0, A.length - 1)]; return A.length < 2 ? A[0] : p(0) + 0.5 * u * (p(1) - p(-1) + u * (2 * p(-1) - 5 * p(0) + 4 * p(1) - p(2) + u * (3 * (p(0) - p(1)) + p(2) - p(-1)))); };
const toPhone = (k, v, t) => { const a = LOOK(guide(t)); return a > 0 ? mix(v, tab(LK[0][k], t * 24 - LK[0].f), a) : v; };
export function poseAt(t, t0 = t) {          // t0: time of the frame; t: a moment inside the open shutter
  const w1 = Math.sin(t * 1.31 + 0.4), w2 = Math.sin(t * 0.93 + 2.1), w3 = Math.sin(t * 2.3 + 1.0), tk = talk(t), pr = press(t);
  const jx = 0.004 * Math.sin(Math.floor(t0 * 2.7) * 12.9), jy = 0.0027 * Math.sin(Math.floor(t0 * 2.1) * 7.7);      // the eye never rests on one point
  const g = guide(t), glee = curve(GLEE, g), shame = curve(SHAME, g), arch = curve(ARCH, g), sq = curve(SQUINT, g), up = curve(UPSET, g), half = curve(HALF, g), ang = curve(ANGER, g), sigh = bell(g, 5.24, 0.10), bk = blink(g);
  const body = turn(guide(t - 0.16));
  return {
    gazeX: toPhone('x', curve(GX, g) + SINK[2] * sink(g) + jx, t), gazeY: toPhone('y', curve(GY, g) + SINK[3] * sink(g) + jy, t), blink: sq + (1 - sq) * bk, lidUp: curve(LIDS, g) * (1 - bk),
    brow: curve(BROW, g), browInR: 0.10 + 0.84 * shame + 0.12 * ang, browInL: 0.10 + 0.74 * shame + 0.48 * arch + 0.10 * ang, browOutR: -0.20 * arch - 0.22 * shame - 0.04 * ang, browOutL: arch - 0.12 * shame - 0.03 * ang, furrow: 0.14 * shame + 0.86 * up,
    smile: smile(t), smileL: 0.06 * glee + 0.06 * shame + 0.20 * half, smileR: -0.05 * glee - 0.06 * shame - 0.16 * half, frown: (0.24 * shame * (1 - 0.7 * half) + 0.20 * up + 0.35 * ang + -0.07 * ease(4.90, 5.40, g)) * (1 - 0.5 * tk),
    open: Math.min(open(t) * (1 - 0.8 * pr), meet(t)) + 0.06 * sigh, pucker: pucker(t) + 0.1 * sigh, press: Math.max(pr, 0.6 * ease(5.26, 5.46, g)), tongueUp: tongueUp(t), teethClose: teethClose(t), fv: fv(t), jawSide: 0.10 * w3 * tk,
    headTurn: turn(g) + curve(ASIDE, g) + NO(g) + 0.30 * calm(g) * meas(YAW, t) + 0.008 * w2, nod: curve(NOD, g) + 0.60 * calm(g) * meas(PITCH, t) + 0.030 * beat(g) + 0.006 * w1, headTilt: -0.60 * meas(ROLL, t) - 0.030 * shame + curve(TILT, g) + 0.006 * w3,
    breath: curve([[0, 0.7], [0.82, -0.1], [0.95, 0.1], [2.08, -0.8], [2.42, 0.8], [4.24, -0.3], [4.38, -0.2], [4.80, -0.8], [5.10, 0.9], [5.50, -0.9], [5.7, -0.9]], g), bodyTurn: 0.27 * body, lean: 0.10 * (body + 0.35) + 0.004 * w1
  };
}
