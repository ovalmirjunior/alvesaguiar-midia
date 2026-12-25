// The young man in the room of Seu Lino, R12: R2 "Mas, Seu Lino, lá em casa não chegou carta nenhuma!" and R3 "E se não mandaram?". A pure function from time to pose numbers.
// A pure function from time to pose numbers, in the three layers of his first shot: the head, the acting, the speech. The length, the words and the sounds come from cues.js and sounds.js.
import { clamp } from './sdf.js';
import { MOVE } from './move.js';
import { voice, follow } from './voice.js';
const V = voice('R2'); export const DUR = V.DUR, LIFT = [99, 99, 99, 99];      // LIFT: no fast flight of the hand in this shot, so each frame takes the same samples (main.js)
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

/* speech: [start, end, sound, strength]; voice.js makes the table from the sounds of the voice. The round mouths are those of the new page of his first shot (q05) */
const S = {              // open, pucker, wide, press, tongueUp, teethClose, fv
  _: [0.035, 0, 0, 0, 0, 0, 0], m: [0, 0.05, 0, 1, 0, 0, 0], s: [0.13, 0, 0.22, 0, 0, 1, 0], z: [0.13, 0, 0.22, 0, 0, 1, 0], t: [0.15, 0, 0.12, 0, 1, 0.6, 0], l: [0.20, 0, 0.12, 0, 1, 0.2, 0], n: [0.17, 0, 0.16, 0, 1, 0.35, 0], v: [0.10, 0, 0.04, 0, 0, 0.4, 1],
  j: [0.15, 0.55, 0, 0, 0, 0.9, 0], g: [0.18, 0, 0.05, 0, 0, 0, 0], r: [0.20, 0, 0.05, 0, 0.7, 0.2, 0], h: [0.24, 0, 0.08, 0, 0, 0, 0],
  a: [0.56, 0, 0.05, 0, 0, 0, 0], A: [0.30, 0, 0.06, 0, 0, 0, 0], E: [0.42, 0, 0.22, 0, 0, 0, 0], e: [0.31, 0, 0.26, 0, 0, 0, 0], i: [0.17, 0, 0.42, 0, 0, 0.2, 0], o: [0.42, 0.37, 0.04, 0, 0, 0, 0], O: [0.48, 0.26, 0.05, 0, 0, 0, 0], u: [0.25, 0.47, 0.02, 0, 0, 0, 0], U: [0.42, 0.50, 0.01, 0, 0, 0, 0]
};
const LINE = V.LINE;
export const WORD = V.WORD;
/* The acting below is written in the seconds of the guide voice (REF: its word times, and the end of the shot). guide(t) gives the moment of the guide that belongs to the moment t of the voice in WORD: with another voice every move keeps its word. With the guide itself guide(t) is t. real(g) is the way back, for the arm (gen/arm_times.mjs) */
/* THE ACTING of R12, one table for each shot. All times are seconds of the guide voice; guide(t) carries them to the words of the voice in the page.
   R2. He is sure of himself: he thinks he has the winning argument. 0.00 his eyes are still down, on what he just heard; 0.10 the thought: the eyes go up to Seu Lino, the brows follow, a small breath in. 0.40 "Mas": he comes forward. 1.46 a blink, then "lá em casa": the brow near the lens goes up. 2.19 "não chegou": the chin comes up a little. 2.80 the head says no, small, through "nenhuma", brows high. He holds it to the last frame.
   R3. One second, one question. He leans in from the first frame, before he speaks; the brows go together and up; on "mandaram" the head goes to the side and the chin comes up: he waits for the answer. */
const ACT = {
  R2: {
    REF: { mas: [0.40, 0.745], seu: [0.895, 1.065], lino: [1.065, 1.44], la: [1.555, 1.755], em: [1.755, 1.85], casa: [1.85, 2.185], nao: [2.185, 2.34], chegou: [2.34, 2.685], carta: [2.685, 3.02], nenhuma: [3.02, 3.505] }, REFDUR: 83 / 24,
    AIR: [[0.00, 0.05], [0.16, 0.20], [0.28, 0.15], [0.35, 0.02], [0.40, 0]],
    LOOK0: [0.30, -0.17], LOOKT: 0.09,
    BROW: [[0.00, 0.10], [0.10, 0.10], [0.30, 1.02], [0.52, 0.92], [0.84, 0.52], [1.15, 0.74], [1.46, 0.40], [1.78, 0.62], [2.16, 0.46], [2.52, 0.62], [2.80, 0.66], [3.08, 1.06], [3.46, 1.00]],
    ARCH: [[1.46, 0], [1.76, 0.55], [2.20, 0.46], [2.66, 0.24], [3.00, 0.22]],
    LIDS: [[0.00, 0.40], [0.10, 0.44], [0.28, 0.86], [0.60, 0.74], [1.40, 0.60], [1.80, 0.66], [2.70, 0.70], [3.06, 0.96], [3.46, 0.92]],
    PLEA: [[0.00, 0.06], [0.30, -0.08], [1.10, 0.02], [1.76, -0.14], [2.70, -0.06], [3.08, -0.16], [3.46, -0.14]],
    SURP: [[0.08, 0], [0.30, 0.80], [0.60, 0.60], [1.10, 0.34], [2.70, 0.30], [3.08, 0.85], [3.46, 0.80]],
    DOUBT: [[0.00, 0.22], [0.12, 0.20], [0.30, 0.05], [2.10, 0.06], [2.42, 0.24], [2.80, 0.12], [3.10, 0.05]], LOW: [[0.00, 0]],
    TURN: [[-0.10, 0.22], [0.12, 0.23], [0.50, 0.33], [1.10, 0.37], [1.50, 0.35], [1.90, 0.30], [2.40, 0.33], [2.85, 0.33], [3.46, 0.34]],
    NOD: [[-0.10, 0.06], [0.10, 0.055], [0.34, -0.055], [0.56, 0.035], [0.95, 0.01], [1.24, 0.045], [1.56, 0.00], [1.98, 0.035], [2.30, -0.035], [2.72, -0.005], [3.06, -0.060], [3.46, -0.045]],
    TILT: [[0.00, 0.02], [0.50, 0.00], [1.20, 0.03], [1.52, 0.02], [1.90, 0.075], [2.40, 0.03], [2.90, 0.00], [3.46, 0.01]],
    PITCH: [[-0.05, 0.000], [0.52, 0.045], [1.40, 0.050], [1.95, 0.030], [2.60, 0.042], [3.10, 0.066], [3.46, 0.070]],
    BREATH: [[0.00, -0.5], [0.32, 0.9], [0.80, 0.1], [0.92, 0.3], [1.44, -0.4], [1.56, 0.4], [2.60, -0.2], [3.46, -0.8]],
    BL: [[1.445, 0.07, 0.02, 0.15, 1]],
    NO: t => 0.074 * Math.sin((t - 2.80) / 0.48 * 2 * Math.PI) * ease(2.76, 2.96, t), Q0: 0.7
  },
  R3: {
    REF: { e: [0.30, 0.36], se: [0.36, 0.48], nao: [0.48, 0.63], mandaram: [0.63, 1.16] }, REFDUR: 30 / 24,
    AIR: [[0.00, 0.08], [0.13, 0.20], [0.25, 0.10], [0.32, 0]],
    LOOK0: [0.50, -0.015], LOOKT: -1,
    BROW: [[-0.10, 0.10], [0.20, 0.96], [0.50, 0.84], [0.72, 0.90], [0.94, 1.22], [1.25, 1.18]],
    ARCH: [[0.00, 0]],
    LIDS: [[0.00, 0.55], [0.22, 0.90], [0.70, 0.84], [0.95, 1.00], [1.25, 0.98]],
    PLEA: [[-0.10, 0.25], [0.24, 1.00], [1.25, 1.00]],
    SURP: [[0.00, 0]],
    DOUBT: [[-0.10, 0.45], [0.22, 0.95], [0.80, 0.86], [1.25, 0.80]], LOW: [[-0.10, 0.10], [0.25, 0.22], [0.80, 0.10], [1.25, 0.08]],
    TURN: [[-0.12, 0.24], [0.32, 0.37], [0.70, 0.37], [1.25, 0.35]],
    NOD: [[-0.12, 0.00], [0.26, 0.050], [0.60, 0.060], [0.92, -0.015], [1.25, -0.020]],
    TILT: [[-0.10, 0.00], [0.34, 0.035], [0.60, 0.045], [0.95, 0.105], [1.25, 0.110]],
    PITCH: [[-0.22, -0.012], [0.38, 0.115], [0.80, 0.124], [1.25, 0.140]],
    BREATH: [[-0.10, -0.3], [0.26, 1.0], [0.80, 0.0], [1.25, -0.5]],
    BL: [],
    NO: t => 0, Q0: 2.1
  }
}['R2'], REF = ACT.REF, REFDUR = ACT.REFDUR;
export const { guide, real } = follow([[0, 0], ...Object.keys(REF).map(k => [WORD[k][0], REF[k][0]]), [DUR, REFDUR]]);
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
const START = { open: 0.10, pucker: 0, wide: 0.04, press: 0, tongueUp: 0, teethClose: 0.10, fv: 0 }, say = k => t => mix(START[k], speech(t)[k], ease(0.00, 0.10, t));
// in the silence the lips part with the small breath, then they come together for "Mas"
const AIR = ACT.AIR;
const GLEE = [[0, 0], [1, 0]];      // he never smiles in R12
const open = slow(t => say('open')(t) + curve(AIR, guide(t)), 3.7), pucker = slow(t => say('pucker')(t) * (1 - 0.24 * curve(GLEE, guide(t))), 4.25), wide = slow(say('wide'), 3), press = slow(say('press'), 1.9), tongueUp = slow(say('tongueUp'), 2), teethClose = slow(say('teethClose'), 3.2), fv = slow(say('fv'), 2.2);

const BEAT = V.STRESSED;      // the stressed vowels: a small nod on each
const beat = (t, s = 0.075) => BEAT.reduce((m, c) => m + bell(t, c, s), 0);
/* The lips meet at each p, b and m. The mean over 4.3 frames eats a short sound: the p of "pra" and the one of "empresa" last 0.025 s, and the mouth stayed open by 0.05 there (finding F4 of the review of 2026-12-24). So the mouth is shut from one frame before to one frame after the middle of the sound (0.034 s early, as the whole mouth is): a hold of 0.083 s, so at least one frame of the film is shut for all the time of its open shutter, and its neighbour is shut or almost shut. Before the hold the mouth closes, and after it the mouth opens, by at most 0.195 in a frame.
   Only the number open obeys: talk(t), and with it the smile, the frown and the chin, stay as they were */
const MEET = V.SOUND.filter(q => 'mpb'.includes(q[0])).map(q => 0.5 * (q[1] + q[2]) - 0.034);
const meet = t => MEET.reduce((m, c) => Math.min(m, 0.195 * Math.max(0, Math.abs(t - c) / F - 1)), 1);
const talk = t => clamp(open(t) * 2.2 + pucker(t), 0, 1);
const smile = slow(t => 0.10 * wide(t), 7);      // only the pull of a wide vowel

/* the head: turn (0: to the lens, more: to Seu Lino) and nod (over 0: down). It leaves after the eyes */
const LINO = [0.50, -0.015];      // where Seu Lino sits, seen from the lens
const dart = (t0, t) => { const x = clamp((t - t0) / 0.055, 0, 1); return x * x * (3 - 2 * x); };
const blink = t => ACT.BL.reduce((m, [a, dn, hold, up, k]) => Math.max(m, k * ease(a, a + dn, t) * (1 - ease(a + dn + hold, a + dn + hold + up, t))), 0);
const turn = t => curve(ACT.TURN, t);
export function poseAt(t, t0 = t) {          // t0: time of the frame; t: a moment inside the open shutter
  const w1 = Math.sin(t * 1.31 + 1.4), w2 = Math.sin(t * 0.93 + 0.6), w3 = Math.sin(t * 2.3 + 2.0), tk = talk(t), pr = press(t), q = clamp(t, 0, DUR) + ACT.Q0;
  const jx = 0.004 * Math.sin(Math.floor(t0 * 2.7) * 12.9), jy = 0.0027 * Math.sin(Math.floor(t0 * 2.1) * 7.7);      // the eye never rests on one point
  const g = guide(t), plea = curve(ACT.PLEA, g), arch = curve(ACT.ARCH, g), surp = curve(ACT.SURP, g), up = curve(ACT.DOUBT, g), low = curve(ACT.LOW, g), bk = blink(g), pitch = curve(ACT.PITCH, g), to = dart(ACT.LOOKT, g);
  const body = turn(guide(t - 0.16));
  return {
    gazeX: mix(ACT.LOOK0[0], LINO[0], to) + jx, gazeY: mix(ACT.LOOK0[1], LINO[1], to) + jy, blink: bk, lidUp: curve(ACT.LIDS, g) * (1 - bk),
    brow: curve(ACT.BROW, g) - 0.30 * low, browInR: 0.10 + 0.84 * plea + 0.30 * arch, browInL: 0.10 + 0.74 * plea - 0.10 * arch, browOutR: 0.90 * arch - 0.22 * plea + 0.42 * surp, browOutL: -0.20 * arch - 0.12 * plea + 0.42 * surp, furrow: 0.12 * Math.max(0, plea) + 0.80 * up,
    smile: smile(t) - 0.05, smileL: 0, smileR: -0.02, frown: (0.07 + 0.22 * Math.max(0, plea) + 0.20 * up) * (1 - 0.5 * tk),
    open: Math.min(open(t) * (1 - 0.8 * pr), meet(t)), pucker: pucker(t), press: pr, tongueUp: tongueUp(t), teethClose: teethClose(t), fv: fv(t), jawSide: 0.10 * w3 * tk,
    headTurn: turn(g) + ACT.NO(g) + 0.30 * meas(YAW, q) + 0.008 * w2, nod: curve(ACT.NOD, g) - 0.80 * pitch + 0.60 * meas(PITCH, q) + 0.040 * beat(t) + 0.006 * w1, headTilt: -0.50 * (meas(ROLL, q) - meas(ROLL, ACT.Q0)) + curve(ACT.TILT, g) + 0.006 * w3,
    breath: curve(ACT.BREATH, g), pitch, bodyTurn: 0.10 + 0.36 * body, lean: 0.10 * (0.33 - body) + 0.004 * w1
  };
}
