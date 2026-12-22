// The approved 6 s bar scene: table stand, glass of water, bill and pen.
import { createScene, V, D2R, sat, ss, lerp, bar, table, stand, glass, sheet, pen, ellipse } from 'kit3/kit.js';

const BX = 1.2, BZ = 13.0;
const drawK = t => { const x = sat((t - 3.5) / .8); return lerp(x, x * x * (3 - 2 * x), .75); };
function billAt(t) { const s = sat((t - 1.98) / .80), e = 1 - Math.pow(1 - s, 3.2), u = Math.max(0, t - 2.42), fl = Math.exp(-u * 7.5), live = t < 5.5 ? 1 : 0;
  return { x: lerp(BX - 25, BX, e), y: 1.3 * Math.pow(1 - s, 2), z: lerp(BZ + 3.5, BZ, e), a: lerp(26, 1.4, e) * D2R + .012 * Math.sin(u * 15) * fl * live,
    c: [1.25 + .55 * (1 - e) + .30 * Math.cos(u * 17) * fl * (s > 0 ? 1 : 0) * live, .62 + .35 * (1 - e) + .16 * Math.sin(u * 19) * fl * live, .28 * Math.pow(1 - s, 1.5), 9 * s], on: t > 1.985 }; }

const circle = ellipse({ on: 'diff.r', k: drawK });
const bill = sheet({ name: 'bill', size: [8.6, 12], x0: .66, x1: 7.94, stretch: 1.2, fontSize: 110, lead: 'diff', lines: [3.1, 7.75], pose: billAt, marks: [circle],
  rows: [
    { name: 'head', l: 'COMANDA 27', size: 1.32, wl: 700, y: 2.35 },
    { name: 'water', l: '1 água', r: 'R$ 6,00', y: 4.45 },
    { name: 'diff', l: 'Diferença da mínima', r: 'R$ 94,00', wr: 700, y: 6.35 },
    { name: 'total', l: 'TOTAL', r: 'R$ 100,00', size: 1.14, wl: 700, wr: 700, y: 9.05 },
  ] });

const card = stand({ name: 'card', lines: [
  { name: 'l1', text: 'CONSUMAÇÃO', size: 178, y: 505, spacing: 3 },
  { name: 'l2', text: 'MÍNIMA', size: 178, y: 725, spacing: 18 },
  { name: 'price', text: 'R$ 100', size: 372, y: 1235, weight: 500, family: 'NR' },
  { name: 'per', text: 'por pessoa', size: 158, y: 1500, weight: 400 },
] });

// pen: rests, draws the circle, rests again
function penAt(t) { const b = billAt(6), at = k => { const p = circle.tip(k); return bill.point(b, p[0], p[1]); };
  const rest = V(BX + 2.0, .40, BZ + 7.7), rd = V(.93, .003, .37).normalize(), rest2 = V(BX - 2.1, .40, BZ + 7.25), rd2 = V(.960, .003, .280).normalize(), wd = V(.50, .76, .54).normalize();
  if (t < 3.5) { const k = ss((t - 2.92) / .58), p = rest.clone().lerp(at(0), k); p.y += 2.6 * Math.sin(Math.PI * k) * (1 - .25 * k); return [p, rd.clone().lerp(wd, ss((t - 2.92) / .46)).normalize()]; }
  if (t <= 4.3) { const k = drawK(t), p = at(k); p.y += .015; const d = wd.clone(); d.x += .05 * Math.cos(k * 6.6 - 2.6); d.z += .06 * Math.sin(k * 6.6 - 2.6); const w = Math.sin(Math.PI * k); return [p, wd.clone().lerp(d, w).normalize()]; }
  const k = ss((t - 4.3) / .95), p = at(1).lerp(rest2, k); p.y += 2.9 * Math.pow(Math.sin(Math.PI * Math.pow(k, .8)), 1.0); return [p, wd.clone().lerp(rd2, ss((t - 4.42) / .83)).normalize()]; }

function camAt(t) { const k = ss((t - 1.98) / .84), kf = ss((t - 2.08) / .66), push = Math.min(t, 2.8) / 2, e = sat((t - 2.7) / 2.8), st = 1 - Math.pow(1 - e, 3);
  const tg = V(2.62, 7.5, 0).lerp(V(BX + .80, .2, BZ - .75), k), dist = lerp(73 - 4.4 * push, 46.0 - 1.0 * st, k), pit = lerp(7.4, 67.5, k) * D2R, yaw = lerp(-8 + 1.2 * push, 0, k) * D2R;
  const f = V(-Math.sin(yaw) * Math.cos(pit), -Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)), P = tg.clone().addScaledVector(f, -dist), r = V(Math.cos(yaw), 0, -Math.sin(yaw)), u = r.clone().cross(f);
  const fa = V(0, 7.7, .02).sub(P).dot(f), fb = V(BX + 1.5, .5, BZ + .3).sub(P).dot(f); return { P, f, r, u, focus: lerp(fa, fb, kf), ap: lerp(1.05, .27, k) }; }

createScene({ light: bar(), parts: [table(), card, glass(), bill, pen({ pose: penAt })], camera: camAt, denoise: t => ss((t - 2.62) / .24), samples: 36 })
  .then(scene => scene.run({ dur: 6, hero: [
    { t: 0, names: ['card.l1', 'card.l2', 'card.price', 'card.per'] },
    { t: 5.5, names: ['bill.head', 'bill.water', 'bill.diff', 'bill.total'] },
  ] }))
  .catch(e => { console.error(e.stack || String(e)); });
