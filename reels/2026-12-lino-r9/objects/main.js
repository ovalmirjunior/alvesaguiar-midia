// R9: the four object scenes on the desk kit v3. ?scene=A|B|C|D. Times come from cues.js (scratch/lino-r9/tools/make_cues.py).
// A: the stand and the water, then the bill and the pen. B: the state law. C: the strike and the receipt. D: the stand, for the photo.
import { createScene, look, V, D2R, sat, ss, lerp, bar, table, stand, glass, sheet, pen, ellipse, strike, highlight } from 'kit3/kit.js';
import cues from './cues.js';

const SCENE = new URLSearchParams(location.search).get('scene') || 'A', Q = cues[SCENE];
if (!Q || !/^[ABCD]$/.test(SCENE)) throw new Error(`no scene "${SCENE}"`);
const out3 = x => 1 - Math.pow(1 - sat(x), 3);
const mixCam = (a, b, k) => { const tg = a.tg.clone().lerp(b.tg, k), n = {}; for (const q of ['dist', 'pitch', 'yaw', 'ap']) n[q] = lerp(a[q], b[q], k); return { tg, ...n }; };
const shot = (c, focusAt) => { const v = look(c.tg, c.dist, c.pitch, c.yaw); return { ...v, ap: c.ap, focus: focusAt ? focusAt.clone().sub(v.P).dot(v.f) : c.dist }; };

const theStand = () => stand({ name: 'card', lines: [
  { name: 'l1', text: 'CONSUMAÇÃO', size: 178, y: 505, spacing: 3 },
  { name: 'l2', text: 'MÍNIMA', size: 178, y: 725, spacing: 18 },
  { name: 'price', text: 'R$ 100', size: 372, y: 1235, weight: 500, family: 'NR' },
  { name: 'per', text: 'por pessoa', size: 158, y: 1500, weight: 400 },
] });
const BX = 1.2, BZ = 13.0;
const billRows = [
  { name: 'head', l: 'COMANDA 27', size: 1.32, wl: 700, y: 2.35 },
  { name: 'water', l: '1 água', r: 'R$ 6,00', y: 4.45 },
  { name: 'diff', l: 'Diferença da mínima', r: 'R$ 94,00', wr: 700, y: 6.35 },
  { name: 'total', l: 'TOTAL', r: 'R$ 100,00', size: 1.14, wl: 700, wr: 700, y: 9.05 },
];
const theBill = (pose, marks) => sheet({ name: 'bill', size: [8.6, 12], x0: .66, x1: 7.94, stretch: 1.2, fontSize: 110, lead: 'diff', lines: [3.1, 7.75], pose, marks, rows: billRows });

const SCENES = {
  // the approved bar scene: the whip to the bill starts on "Mas", the circle grows on "noventa"
  A() {
    const go = Math.min(Q.mas - .04, Q.noventa - 1.36), tb = t => t - go + 1.98, tp = t => t - (Q.noventa - .05) + 3.5;      // the clocks of the approved scene, for the bill and for the pen
    const drawK = t => { const x = sat((tp(t) - 3.5) / .8); return lerp(x, x * x * (3 - 2 * x), .75); };
    const billAt = time => { const t = tb(time), s = sat((t - 1.98) / .80), e = 1 - Math.pow(1 - s, 3.2), u = Math.max(0, t - 2.42), fl = Math.exp(-u * 7.5);
      return { x: lerp(BX - 25, BX, e), y: 1.3 * Math.pow(1 - s, 2), z: lerp(BZ + 3.5, BZ, e), a: lerp(26, 1.4, e) * D2R + .012 * Math.sin(u * 15) * fl,
        c: [1.25 + .55 * (1 - e) + .30 * Math.cos(u * 17) * fl * (s > 0 ? 1 : 0), .62 + .35 * (1 - e) + .16 * Math.sin(u * 19) * fl, .28 * Math.pow(1 - s, 1.5), 9 * s], on: t > 1.985 }; };
    const circle = ellipse({ on: 'diff.r', k: drawK }), bill = theBill(billAt, [circle]);
    const END = Q.dur + 9, at = k => { const p = circle.tip(k); return bill.point(billAt(END), p[0], p[1]); };
    const penAt = time => { const t = tp(time), rest = V(BX + 2.0, .40, BZ + 7.7), rd = V(.93, .003, .37).normalize(), rest2 = V(BX - 2.1, .40, BZ + 7.25), rd2 = V(.960, .003, .280).normalize(), wd = V(.50, .76, .54).normalize();
      if (t < 3.5) { const k = ss((t - 2.92) / .58), p = rest.clone().lerp(at(0), k); p.y += 2.6 * Math.sin(Math.PI * k) * (1 - .25 * k); return [p, rd.clone().lerp(wd, ss((t - 2.92) / .46)).normalize()]; }
      if (t <= 4.3) { const k = drawK(time), p = at(k); p.y += .015; const d = wd.clone(); d.x += .05 * Math.cos(k * 6.6 - 2.6); d.z += .06 * Math.sin(k * 6.6 - 2.6); return [p, wd.clone().lerp(d, Math.sin(Math.PI * k)).normalize()]; }
      const k = ss((t - 4.3) / .95), p = at(1).lerp(rest2, k); p.y += 2.9 * Math.sin(Math.PI * Math.pow(k, .8)); return [p, wd.clone().lerp(rd2, ss((t - 4.42) / .83)).normalize()]; };
    const camera = time => { const t = tb(time), k = ss((t - 1.98) / .84), kf = ss((t - 2.08) / .66), e = sat((t - 2.7) / 2.8), st = 1 - Math.pow(1 - e, 3);
      // before the whip: a slow push to the sign, then the look goes to the glass on "água"
      const push = sat(time / go), w = ss((time - Q.agua + .42) / .62);
      const wide = mixCam({ tg: V(2.62, 5.75, 0), dist: 74.5, pitch: 7.4, yaw: -8, ap: 1.05 }, { tg: V(2.62, 5.75, 0), dist: 67.5, pitch: 7.4, yaw: -6.8, ap: 1.05 }, push);
      const water = mixCam(wide, { tg: V(3.05, 5.95, 0), dist: 64, pitch: 7.6, yaw: -6.0, ap: 1.05 }, w);
      const down = { tg: V(BX + .80, .2, BZ - .75), dist: 46.0 - 1.0 * st, pitch: 67.5, yaw: 0, ap: .27 };
      const c = mixCam(water, down, k), v = look(c.tg, c.dist, c.pitch, c.yaw), z = p => p.clone().sub(v.P).dot(v.f);
      const near = lerp(z(V(0, 7.7, .02)), z(V(8.3, 7.2, .3)), w);
      return { ...v, ap: c.ap, focus: lerp(near, z(V(BX + 1.5, .5, BZ + .3)), kf) }; };
    return { parts: [table(), theStand(), glass(), bill, pen({ pose: penAt })], camera, denoise: t => ss((tb(t) - 2.62) / .24),
      hero: [{ t: .5, names: ['card.l1', 'card.l2', 'card.price', 'card.per'] }, { t: go - .1, names: ['card.l1', 'card.l2', 'card.price', 'card.per'] }, { t: Q.dur - .1, names: ['bill.head', 'bill.water', 'bill.diff', 'bill.total'] }] };
  },

  // the law sheet lands, the marker grows over "consumação mínima"
  B() {
    const marker = highlight({ on: { row: 'r3', text: '“consumação mínima”' }, k: t => ss((t - Q.mark + .10) / (Q.mark_end - Q.mark - .05)) });
    const law = sheet({ name: 'law', size: [9.2, 6.4], x0: .42, x1: 8.78, stretch: 1.55, fontSize: 72, lead: 'r1', lines: [2.5], seed: 25, marks: [marker],
      pose: t => { const s = sat((t + .16) / .62), e = out3(s), u = Math.max(0, t - .34), fl = Math.exp(-u * 8); return { x: lerp(12, 1.2, e), y: 2.2 * Math.pow(1 - s, 2), z: lerp(4.5, 9.3, e), a: lerp(-16, .8, e) * D2R + .010 * Math.sin(u * 15) * fl, c: [.30 + .35 * (1 - e) + .12 * Math.sin(u * 18) * fl, .20 + .30 * (1 - e) + .10 * Math.sin(u * 16) * fl, .20 * Math.pow(1 - s, 1.5), 8 * s], on: true }; },
      rows: [
        { name: 'lei', l: 'LEI ESTADUAL Nº 16.195/2016', size: 1.08, wl: 700, y: 1.2 },
        { name: 'art', l: 'Ceará, art. 1º', y: 2.08 },
        { name: 'r1', l: 'Fica proibida a cobrança de quaisquer valores,', y: 3.45 },
        { name: 'r2', l: 'a título de “consumação obrigatória” ou', y: 4.42 },
        { name: 'r3', l: '“consumação mínima” em bares [...]', y: 5.39 },
      ] });
    const rest = [V(1.9, .40, 18.9), V(.960, .003, .280).normalize()];      // the pen lies still below the sheet
    const camera = t => { const e = sat(t / Q.dur), k = e * (2 - e); return shot({ tg: V(1.62, 0, 10.62).lerp(V(1.50, 0, 10.36), k), dist: lerp(46.5, 42.6, k), pitch: 77, yaw: 0, ap: .22 }); };
    return { parts: [table(), law, pen({ pose: () => rest })], camera, hero: [{ t: 1.2, names: ['law.lei', 'law.art', 'law.r1', 'law.r2', 'law.r3'] }, { t: Q.dur - .1, names: ['law.lei', 'law.art', 'law.r1', 'law.r2', 'law.r3'] }] };
  },

  // the same bill, circle included: the pen strikes the row on "só", the receipt slides over the old total on "peça a nota"
  C() {
    const t0 = Q.so - .06, cutK = t => sat((t - t0) / .42), slide = Q.peca - .06;
    const circle = ellipse({ on: 'diff.r', k: () => 1 }), cut = strike({ on: 'diff', k: cutK });
    const billPose = { x: BX, y: 0, z: BZ, a: 1.4 * D2R, c: [.55, .12, 0, 0], on: true }, bill = theBill(() => billPose, [circle, cut]);
    const nota = sheet({ name: 'nota', size: [9.0, 5.0], x0: .72, x1: 7.75, stretch: 1.25, fontSize: 100, lead: 'total', lines: [1.95], seed: 45,
      pose: t => { const s = sat((t - slide) / .50), e = out3(s), u = Math.max(0, t - slide - .36), fl = Math.exp(-u * 9); return { x: lerp(26, 1.55, e), y: 1.02 + 1.2 * Math.pow(1 - s, 2), z: lerp(21, 17.55, e), a: lerp(-14, -1.6, e) * D2R + .010 * Math.sin(u * 15) * fl, c: [.16 + .30 * (1 - e) + .08 * Math.sin(u * 17) * fl, .14 + .25 * (1 - e), .16 * Math.pow(1 - s, 1.5), 7 * s], on: t > slide }; },
      rows: [
        { name: 'head', l: 'NOTA FISCAL', size: .96, wl: 700, y: 1.35 },
        { name: 'water', l: '1 água', r: 'R$ 6,00', size: .92, y: 3.0 },
        { name: 'total', l: 'TOTAL', r: 'R$ 6,00', size: 1.10, wl: 700, wr: 700, y: 4.3 },
      ] });
    const at = k => { const p = cut.tip(k), q = bill.point(billPose, p[0], p[1]); q.y += .015; return q; };
    const wd = V(.55, .72, .42).normalize(), from = V(BX + 6.2, 3.4, BZ + 5.0), away = V(17, 4.2, 20);
    const penAt = t => { if (t < t0) { const k = ss((t - t0 + .52) / .52), p = from.clone().lerp(at(0), k); p.y += 1.0 * Math.sin(Math.PI * k); return [p, wd.clone()]; }
      if (t <= t0 + .42) return [at(cutK(t)), wd.clone()];
      const k = ss((t - t0 - .42) / .46), p = at(1).lerp(away, k); p.y += 1.6 * Math.sin(Math.PI * k); return [p, wd.clone()]; };
    const camera = t => { const e = sat(t / Q.dur), k = e * (2 - e); return shot({ tg: V(BX + .80, .2, 14.32).lerp(V(BX + .80, .2, 14.56), k), dist: lerp(46.4, 44.6, k), pitch: 70, yaw: 0, ap: .24 }, V(BX + 1.2, .3, BZ + 1.5)); };
    return { parts: [table(), bill, nota, pen({ pose: penAt })], camera, hero: [{ t: Q.so + .5, names: ['bill.head', 'bill.water', 'bill.diff', 'bill.total'] }, { t: Q.dur - .05, names: ['bill.water', 'bill.diff', 'nota.head', 'nota.water', 'nota.total'] }] };
  },

  // the photo: a hand-held look at the stand, still from the click on (the overlay draws the viewfinder)
  D() {
    const camera = time => { const t = Math.min(time, Q.click), u = Q.click - t, h = sat(u / .5), s = (a, b, c) => Math.sin(t * a + c) * b;
      return shot({ tg: V(1.18 + h * (s(5.1, .22, .3) + .5 * u), 6.80 + h * (s(4.3, .18, 1.2) - .7 * u), 0), dist: 80.5 + 6 * u, pitch: 5.2 + h * s(3.7, .25, 2), yaw: -4.6 + h * s(4.7, .35, .8) - 2.4 * u, ap: .72 }, V(0, 7.7, .02)); };
    return { parts: [table(), theStand(), glass()], camera, denoise: () => 0, hero: [{ t: 0, names: ['card.l1', 'card.l2', 'card.price', 'card.per'] }, { t: Q.click, names: ['card.l1', 'card.l2', 'card.price', 'card.per'] }] };
  },
};

const s = SCENES[SCENE]();
createScene({ light: bar(), parts: s.parts, camera: s.camera, denoise: s.denoise, samples: 36 })
  .then(scene => scene.run({ dur: Q.dur, hero: s.hero }))
  .catch(e => { console.error(e.stack || String(e)); });
