// Beat layer, shared by style A and style B: shot.json "beats" and "notes" turned into channel values, a pure function of the time t.
// Channels (shot.json notes): body (shell_settle; idle is applied by each style), gaze, head offset (head_tilt, nod), eyes (blink), arms, mouth (lipsync.js).
// All angles are degrees in the creature frame (faces +z, y up, its left side is +x). Pitch is positive when the head goes down (rotation about +x),
// yaw is positive toward +x, roll is a rotation about the head's forward axis (+z).
// Every move is eased (smoothstep or sin^2); no linear snaps; no state; seeded random is not needed.

export const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
// 0 -> 1 -> hold -> 0 over [t0, t1], each ramp lasts `rise` of the beat
function bump(t, t0, t1, rise = 0.35) {
  if (t <= t0 || t >= t1) return 0;
  const r = rise * (t1 - t0);
  return sm((t - t0) / r) * sm((t1 - t) / r);
}
// n smooth dips 0 -> 1 -> 0 over [t0, t1]
function pulses(t, t0, t1, n = 1) {
  if (t <= t0 || t >= t1) return 0;
  const s = Math.sin(Math.PI * n * (t - t0) / (t1 - t0));
  return s * s;
}

// Gaze, in degrees relative to the body (shot.json beats: look_at_other, look_at_camera).
// capybara: +10 at the start, turns to +30 (world yaw 40 + 30 = 70). tortoise: 0 at the start (world yaw -40), -30 (world yaw -70), then +34 toward the lens.
const GAZE = {
  capybara: { start: 10, look_at_other: 30 },
  tortoise: { start: 0, look_at_other: -30, look_at_camera: 34 },
};
// Roll sign of "toward the camera": the capybara faces world yaw 70 (toward +x), the tortoise faces -70 (toward -x); the camera sits at +z.
// A positive roll about the forward axis lifts the head's top toward +z for the capybara and toward -z for the tortoise.
const TOWARD_CAMERA = { capybara: +1, tortoise: -1 };
const NOD = { capybara: 7, tortoise: 8 };                              // degrees of one nod
const BOB = { capybara: { amp: 3, words: ['lino', 'coisa'] }, tortoise: { amp: 1.2, words: ['pode', 'calma', 'devagar'] } };   // "small head bob" and "less head bob" on talk
// Upstage-arm gesture peaks (degrees; negative x swings forward): shot.json beats arm_gesture_small.
const GESTURE = {
  capybara: { side: 'l', shoulder: -15, forearm: -50, hand: -15 },
  tortoise: { side: 'r', shoulder: -15, forearm: -40, hand: -15 },
};
// share of the head yaw and pitch that goes to the neck when a creature has one (tortoise: neck -12, head -18 of -30)
export const NECK_SHARE = { capybara: 0.3, tortoise: 0.4 };
export const NECK_COUNTS_A = { capybara: false, tortoise: true };       // style A: the capybara has no neck part

const norm = w => w.toLowerCase().replace(/[^a-záéíóúâêôãõàç]/g, '');

// Retime the beats from the hint timing to the measured cue times (shot.json notes "Timing"):
//  - each talk beat takes the start and end of its line in cues.json;
//  - a non-blink beat that lies inside a talk window [hint t0, hint t1) is stretched in proportion to that window;
//  - any other non-blink beat that starts at or after the end of the first hint window (3.20 s) shifts by (measured lino1 start - hint lino1 start);
//  - blinks keep their written times.
// With cues equal to the hints the result is the written timing.
export function retimeBeats(shot, cues) {
  const talk = shot.beats.filter(b => b.action === 'talk');
  const wins = talk.map(b => {
    const L = cues.lines.find(l => l.who === b.who);
    return { who: b.who, h0: b.t0, h1: b.t1, r0: L ? L.t0 : b.t0, r1: L ? L.t1 : b.t1 };
  }).sort((x, y) => x.h0 - y.h0);
  const first = wins[0], last = wins[wins.length - 1];
  const shift = last.r0 - last.h0;
  const mapT = (t, w) => w.r0 + (t - w.h0) * (w.r1 - w.r0) / (w.h1 - w.h0);
  return shot.beats.map(b => {
    if (b.action === 'talk') { const w = wins.find(x => x.who === b.who); return { ...b, t0: w.r0, t1: w.r1 }; }
    if (b.action === 'blink') return b;
    const w = wins.find(x => b.t0 >= x.h0 && b.t0 < x.h1);
    if (w) return { ...b, t0: mapT(b.t0, w), t1: mapT(b.t1, w) };
    if (b.t0 >= first.h1) return { ...b, t0: b.t0 + shift, t1: b.t1 + shift };
    return b;
  });
}

export function createBeats(shot, cues) {
  const by = { capybara: [], tortoise: [] };
  for (const b of retimeBeats(shot, cues)) by[b.who].push(b);
  const of = (who, action) => by[who].filter(b => b.action === action);
  // word bobs from the cue words of the speaker
  const bobs = { capybara: [], tortoise: [] };
  for (const L of cues.lines) for (const [w, s, e] of L.words) if (BOB[L.who] && BOB[L.who].words.includes(norm(w))) bobs[L.who].push([s, e]);

  function gaze(who, t) {
    const G = GAZE[who]; let v = G.start;
    const list = by[who].filter(b => b.action === 'look_at_other' || b.action === 'look_at_camera').sort((a, b) => a.t0 - b.t0);
    for (const b of list) {
      const target = G[b.action];
      if (t >= b.t1) v = target;
      else { if (t > b.t0) v = lerp(v, target, sm((t - b.t0) / (b.t1 - b.t0))); break; }
    }
    return v;
  }
  function roll(who, t) {
    let r = 0;
    for (const b of of(who, 'head_tilt')) {
      const m = /Roll\s+([\d.]+)\s+degrees\s+(toward|away from)/.exec(b.notes);
      if (!m) continue;
      const sign = TOWARD_CAMERA[who] * (m[2] === 'toward' ? 1 : -1);
      r += sign * parseFloat(m[1]) * bump(t, b.t0, b.t1, 0.4);
    }
    return r;
  }
  function pitch(who, t) {
    let p = 0;
    for (const b of of(who, 'nod')) p += NOD[who] * pulses(t, b.t0, b.t1, /two/.test(b.notes) ? 2 : 1);
    for (const [s, e] of bobs[who]) p += BOB[who].amp * pulses(t, s, e, 1);
    return p;
  }
  function blink(who, t) {
    let k = 0;
    for (const b of of(who, 'blink')) k = Math.max(k, pulses(t, b.t0, b.t1, 1));     // 0 open, 1 closed
    return k;
  }
  function gesture(who, t) {
    let e = 0;
    for (const b of of(who, 'arm_gesture_small')) e = Math.max(e, bump(t, b.t0, b.t1, 0.35));
    const G = GESTURE[who];
    return { side: G.side, e, shoulder: G.shoulder * e, forearm: G.forearm * e, hand: G.hand * e };
  }
  function settle(who, t) {
    let e = 0;
    for (const b of of(who, 'shell_settle')) e = Math.max(e, pulses(t, b.t0, b.t1, 1));
    return e;
  }
  // one object per creature and time
  function state(who, t) {
    return { yaw: gaze(who, t), pitch: pitch(who, t), roll: roll(who, t), blink: blink(who, t), gesture: gesture(who, t), settle: settle(who, t) };
  }
  return { state };
}

// The no-contact rule: each creature stays inside a vertical cylinder of radius 0.60 m around its mark (shot.json notes).
export const NO_CONTACT_RADIUS = 0.60;
