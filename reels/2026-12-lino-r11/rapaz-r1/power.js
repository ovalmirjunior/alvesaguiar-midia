// The power of the home as a function of the time only. lamp: how much of the light on him comes from the lamps (1 on, 0 off). far: the same for the picture of the room, where the shade glows a little longer. phone: how much of the light of his phone reaches his face; fill: the same for the light of the street from the left.
// The times hang on the words of the voice (WORD, written by gen/line.py): the light dies inside "conta" and comes back on the last syllable of "religar".
import { FALLF, RISEF, guide } from './timeline.js';
const FALL0 = FALLF, RISE0 = RISEF;      // the first darker frame, the first lighter frame
const FALL = [1, 0.42, 0.08, 0], GLOW = [1, 0.46, 0.17, 0.04, 0], RISE = [0, 0.55, 0.95, 0.30, 0.24, 0.74, 1];      // one value for each frame, straight lines between them; RISE: on, one short dip, on
const steps = (A, f) => { const x = Math.min(A.length - 1, Math.max(0, f)), i = Math.min(A.length - 2, Math.floor(x)); return A[i] + (A[i + 1] - A[i]) * (x - i); };
const PHONE = [[0.42, 0.82], [0.95, 0.90], [1.70, 1]], STREET = [[1.05, 1], [1.75, 0]];      // the screen is awake in the low hand, its light grows while the hand comes up; until then the light of the street helps his face: the viewer decides in this second
const st = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export const EVENTS = { fall: [(FALL0 - 1) / 24, (FALL0 + 2) / 24], rise: [(RISE0 - 1) / 24, (RISE0 + 5) / 24] };
export function power(t) {
  const f = t * 24, g = guide(t), r = steps(RISE, f - RISE0 + 1), a = Math.max(steps(FALL, f - FALL0 + 1), r), b = Math.max(steps(GLOW, f - FALL0 + 1), r); const along = K => { let p = K[0][1]; for (let i = 1; i < K.length; i++) p += (K[i][1] - K[i - 1][1]) * st(K[i - 1][0], K[i][0], g); return p; };
  return { lamp: a, far: b, phone: along(PHONE), fill: along(STREET) };
}
