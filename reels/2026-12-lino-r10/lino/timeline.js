// R10: the three shots of Seu Lino. ?shot=L0|L1|L2. A pure function from time to pose numbers; the mouth stays closed in every shot.
// The times of the words come from cues.js (scratch/lino-r10/tools/make_cues.py); the durations of the gestures are those of the approved clip.
import { clamp, sstep } from '/kit/lino-v1/sdf.js';
import cues from './cues.js';

const SHOT = new URLSearchParams(location.search).get('shot') || 'L0', Q = cues[SHOT];
if (!Q || !/^L[0-2]$/.test(SHOT)) throw new Error(`no shot "${SHOT}"`);
export const DUR = Q.dur;

const ease = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const bump = (a, b, t) => Math.sin(Math.PI * clamp((t - a) / (b - a), 0, 1)) ** 2;
const jump = (t0, rad, t) => { const d = 0.021 + 0.0022 * Math.abs(rad) * 57.3, x = clamp((t - t0) / d, 0, 1); return x * x * (3 - 2 * x); };
const blinkAt = (t0, t) => sstep(t0, t0 + 0.08, t) * (1 - sstep(t0 + 0.10, t0 + 0.28, t));
const mix = (a, b, k) => a + (b - a) * k;

// framing: centre x, y and half width in units; the default framing of the approved look is [0.1, -0.78, 3.6]
const FR = { L0: [[0.10, 1.96, 2.86], [0.10, 1.96, 2.70]], L1: [[0.10, -0.62, 3.50], [0.10, -0.56, 3.40]], L2: [[0.10, -0.58, 3.44], [0.10, -0.66, 3.54]] }[SHOT];
export function frameAt(t) {
  const x = clamp(t / DUR, 0, 1), k = SHOT === 'L0' ? 1 - (1 - x) ** 2 : x * x * (3 - 2 * x) * 0.5 + x * 0.5, [cx, cy, s] = FR[0].map((v, i) => mix(v, FR[1][i], k));
  return [cx - s, cx + s, cy - s * 16 / 9, cy + s * 16 / 9];
}

// what is alive in every shot: breath, small sways, small jumps of the eyes
function alive(t, t0, seed) {
  const w1 = Math.sin(t * 1.31 + 0.4 + seed), w2 = Math.sin(t * 0.93 + 2.1 + seed), w3 = Math.sin(t * 1.77 + 1.0 + seed), k = Math.floor(t0 * 1.4 + seed), h = Math.floor(t0 * 1.1 + seed);
  return { w1, w2, w3, br: Math.sin(t * 2 * Math.PI / 3.4 - 0.6 + seed), live: 0.05 * Math.sin(t * 1.9 + 0.7 + seed) + 0.03 * Math.sin(t * 3.1 + seed), sx: 0.012 * Math.sin(k * 12.9), sy: 0.007 * Math.sin(h * 7.7) };
}

const SHOTS = {
  // the hook: he hears the sentence, turns to the viewer and lifts one brow; the brow is on its way up in frame 0
  L0(t, t0) {
    const a = alive(t, t0, 0.9), u = t + 0.22, up = ease(0.04, 0.56, u), hd = ease(-0.12, 0.66, u);
    return { gazeX: a.sx - 0.10 * (1 - hd), gazeY: a.sy, brow: 0.10 + 0.40 * up, browInL: 0.10 + 0.12 * up + a.live, browInR: 0.10 + 0.7 * a.live, browOutL: 0.10 + 0.58 * up, browOutR: -0.08 * up, furrow: 0.14 * up, smile: 0.10, frown: 0.22 * up, pucker: 0.06 * up,
      headTurn: -0.16 + 0.19 * hd, headTilt: 0.03 - 0.10 * hd, nod: 0.040 - 0.055 * hd + 0.006 * a.w1, breath: a.br, lean: 0.010 * hd, bodyTurn: 0.04 + 0.02 * hd };
  },
  // the warning: the index finger is up on "avisa"
  L1(t, t0) {
    const a = alive(t, t0, 1.1), u = t - Q.avisa + 2.46;      // u: the clock of the gesture in the approved clip; the finger is almost up when the word starts to sound
    const arm = ease(2.02, 2.88, u) + 0.035 * bump(2.72, 3.3, u) - 0.028 * bump(1.78, 2.22, u), point = ease(2.2, 2.92, u), brow = ease(1.92, 2.4, u) * (1 - 0.25 * ease(2.7, 3.5, u)), tilt = ease(2.05, 2.86, u), face = ease(1.86, 2.62, u), warn = ease(2.10, 2.80, u);
    const yes = bump(Q.responde - 0.16, Q.responde + 0.66, t);      // one small nod on "responde"
    const glance = jump(2.12 + Q.avisa - 2.46, 0.20, t) - jump(2.52 + Q.avisa - 2.46, 0.20, t);
    return { gazeX: a.sx - 0.20 * glance, gazeY: a.sy - 0.15 * glance + 0.055 * yes, blink: blinkAt(2.05 + Q.avisa - 2.46, t), brow: 0.04 + 0.48 * brow, browInR: 0.13 + 0.10 * brow + a.live, browInL: 0.10 + 0.02 * brow + 0.7 * a.live, browOutR: 0.40 * brow, browOutL: 0.10 * brow,
      furrow: 0.40 * warn, frown: 0.36 * warn, pucker: 0.05 * warn, smile: 0.16 - 0.12 * warn, smileL: 0.03, headTilt: -0.045 + 0.008 * a.w3 + 0.115 * tilt, headTurn: 0.16 + 0.016 * a.w2 - 0.13 * face, nod: 0.02 + 0.010 * a.w1 - 0.025 * tilt + 0.095 * yes,
      armR: arm, pointR: point, handRX: 0.016 * a.w1 * tilt + 0.040 * yes, handRY: (0.018 * a.w3 - 0.05 * bump(3.2, 4.3, u)) * tilt, handRZ: 0.03 * a.w2 * tilt, wristR: -0.14 * bump(2.1, 2.9, u) - 0.08 * bump(3.2, 4.3, u), breath: a.br, lean: 0.004 * a.w2 + 0.014 * tilt, bodyTurn: 0.08 - 0.03 * ease(1.95, 2.95, u) };
  },
  // the send-ask: the hand comes down and he smiles with his mouth closed
  L2(t, t0) {
    const a = alive(t, t0, 3.7), u = t + 4.46;              // u: the clock of the approved clip, a little before the hand starts to fall
    const down = ease(4.62, 5.62, u), arm = 1 - down, point = 1 - ease(4.66, 5.35, u), tilt = 1 - ease(4.72, 5.75, u), smile = ease(4.78, 5.62, u), lead = ease(4.66, 5.46, u), warn = 0.55 * (1 - ease(4.50, 5.05, u)), brow = 0.75 * (1 - ease(4.45, 5.1, u)), p = Q.presente, glad = ease(p - 0.25, p + 0.35, t), nod = bump(p - 0.10, p + 0.75, t);
    return { gazeX: a.sx, gazeY: a.sy + 0.05 * nod, blink: Math.max(blinkAt(0.56, t), blinkAt(p + 0.72, t)), brow: 0.02 + 0.50 * brow + 0.12 * glad, browInR: 0.13 + 0.10 * brow + a.live + 0.10 * smile, browInL: 0.10 + 0.7 * a.live + 0.13 * smile, browOutR: 0.40 * brow - 0.08 * smile, browOutL: 0.10 * brow - 0.10 * smile,
      furrow: 0.34 * warn, frown: 0.34 * warn, smile: 0.18 - 0.10 * warn + 0.50 * smile + 0.16 * glad, smileL: 0.03 + 0.14 * lead, smileR: 0.04 * smile, headTilt: -0.045 + 0.008 * a.w3 + 0.115 * tilt - 0.05 * glad, headTurn: 0.03 + 0.016 * a.w2 + 0.065 * down, nod: 0.012 * a.w1 - 0.025 * tilt + 0.02 * smile + 0.085 * nod,
      armR: arm, pointR: point, handRX: 0.016 * a.w1 * tilt, handRY: 0.018 * a.w3 * tilt, handRZ: 0.03 * a.w2 * tilt, breath: a.br, lean: 0.004 * a.w2 + 0.014 * tilt, bodyTurn: 0.05 + 0.012 * down };
  }
};
export const poseAt = (t, t0 = t) => SHOTS[SHOT](t, t0);
