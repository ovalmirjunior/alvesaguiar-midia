// The shot of 6.5 s: a pure function from time to pose numbers.
// He looks aside, turns to the lens (the eyes jump first, the head follows), says one word, warns with the finger, nods and smiles.
import { clamp, sstep } from './sdf.js';
const ease = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const bump = (a, b, t) => Math.sin(Math.PI * clamp((t - a) / (b - a), 0, 1)) ** 2;
// a jump of the eyes: about 21 ms plus 2.2 ms for each degree, fast start and soft landing. It is never a slow slide.
const jump = (t0, rad, t) => { const d = 0.021 + 0.0022 * Math.abs(rad) * 57.3, x = clamp((t - t0) / d, 0, 1); return x * x * (3 - 2 * x); };
// a blink: the lid falls in about 80 ms, rests, and opens in about twice that time
const blinkAt = (t0, t) => sstep(t0, t0 + 0.08, t) * (1 - sstep(t0 + 0.10, t0 + 0.28, t));
const keys = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * sstep(K[i - 1][0], K[i][0], t); return K[K.length - 1][1]; };
// "a-ten-ção": the jaw opens on each vowel and all but closes on t and s; the lips go forward at the end of "ção"
const JAW = [[1.24, 0], [1.38, 0.62], [1.52, 0.10], [1.64, 0.46], [1.80, 0.08], [1.98, 0.80], [2.16, 0.26], [2.36, 0]], LIPS = [[1.98, 0], [2.18, 0.55], [2.42, 0]];
export const DUR = 6.5;
const S = 0.45;              // the gesture starts after the word
export function poseAt(t, t0 = t) {          // t0: time of the frame; t: a moment inside the open shutter
  const w1 = Math.sin(t * 1.31 + 0.4), w2 = Math.sin(t * 0.93 + 2.1), w3 = Math.sin(t * 1.77 + 1.0), u = t - S;
  const br = Math.sin(t * 2 * Math.PI / 3.4 - 0.6);
  // the arm dips first, rises on an arc, passes the pose by a little and settles
  const arm = ease(2.02, 2.88, u) * (1 - ease(4.62, 5.62, u)) + 0.035 * bump(2.72, 3.3, u) - 0.028 * bump(1.78, 2.22, u);
  const point = ease(2.2, 2.92, u) * (1 - ease(4.66, 5.35, u));
  const brow = ease(1.92, 2.4, u) * (1 - 0.25 * ease(2.7, 3.5, u)) * (1 - ease(4.45, 5.1, u));
  const tilt = ease(2.05, 2.86, u) * (1 - ease(4.72, 5.75, u));
  const smile = ease(4.78, 5.62, u), nod = bump(3.2, 4.42, u), blink = Math.max(blinkAt(0.53, t), blinkAt(2.50, t), blinkAt(5.09, t));
  // the muscles do not start together: brow, then mouth; his right brow and his left corner lead
  const warn = ease(2.10, 2.80, u) * (1 - ease(4.50, 5.05, u)), lead = ease(4.66, 5.46, u), live = 0.05 * Math.sin(t * 1.9 + 0.7) + 0.03 * Math.sin(t * 3.1);
  // eyes: aside and a little down, one jump to the lens, then small jumps between his two points of interest in the viewer's face
  const GX = 0.44, GY = -0.17, on = jump(0.56, GX, t), hd = ease(0.585, 1.14, t), k = Math.floor(t0 * 1.4), h = Math.floor(t0 * 1.1);
  const sx = 0.012 * Math.sin(k * 12.9), sy = 0.007 * Math.sin(h * 7.7), glance = jump(2.56, 0.20, t) - jump(2.98, 0.20, t);      // he checks his own hand as it rises
  const face = ease(1.86, 2.62, u) * (1 - 0.5 * ease(4.7, 5.8, u)), open = keys(JAW, t), say = ease(1.10, 1.45, t) * (1 - ease(1.95, 2.45, t));
  return {
    gazeX: GX * (1 - on) + sx * on - 0.20 * glance, gazeY: GY * (1 - on) + sy * on - 0.15 * glance, blink, brow: 0.02 + 0.50 * brow + 0.22 * say, smile: 0.18 + 0.60 * smile - 0.14 * warn - 0.06 * say,
    browInR: 0.13 + 0.10 * brow + live + 0.10 * smile, browInL: 0.10 + 0.02 * brow + 0.7 * live + 0.13 * smile, browOutR: 0.40 * brow - 0.08 * smile + 0.16 * bump(1.80, 2.30, t), browOutL: 0.10 * brow - 0.10 * smile,
    furrow: 0.34 * warn, frown: 0.34 * warn, smileL: 0.03 + 0.14 * lead, smileR: 0.04 * smile, pucker: 0.05 * warn + keys(LIPS, t), open, jawSide: 0.5 * open * Math.sin(t * 5.0),
    headTilt: -0.045 + 0.008 * w3 + 0.115 * tilt - 0.03 * smile, headTurn: 0.36 - 0.20 * hd + 0.016 * w2 - 0.13 * face, nod: 0.07 * (1 - hd) + 0.012 * w1 - 0.030 * bump(1.28, 1.60, t) + 0.045 * bump(1.82, 2.34, t) - 0.025 * tilt + 0.15 * nod + 0.02 * smile,
    armR: arm, pointR: point, handRX: 0.016 * w1 * tilt, handRY: (0.018 * w3 - 0.07 * bump(3.3, 4.5, u)) * tilt, handRZ: 0.03 * w2 * tilt, wristR: -0.14 * bump(2.1, 2.9, u) - 0.10 * bump(3.34, 4.5, u) * point,
    breath: br, lean: 0.004 * w2 + 0.014 * tilt, bodyTurn: 0.12 - 0.04 * hd - 0.03 * ease(1.95, 2.95, u) * (1 - 0.4 * ease(4.8, 5.9, u))
  };
}
