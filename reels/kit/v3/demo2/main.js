// Second scene, 4 s: a law sheet, a highlight, a smaller bill that slides in and is struck out. No glass, no stand.
import { createScene, look, V, sat, ss, lerp, bar, table, sheet, pen, strike, highlight } from 'kit3/kit.js';

const out3 = x => 1 - Math.pow(1 - sat(x), 3);
const marker = highlight({ on: { row: 'r3', text: '“consumação mínima”' }, k: t => ss((t - 1.2) / 1.0) });
const cut = strike({ on: 'diff', k: t => sat((t - 2.70) / .32) });

const law = sheet({ name: 'law', size: [9.2, 6.4], x0: .42, x1: 8.78, stretch: 1.55, fontSize: 72, lead: 'r1', lines: [2.5], seed: 25, marks: [marker],
  pose: () => ({ x: 1.2, y: 0, z: 9.3, a: 0, c: [.30, .20, 0, 0], on: true }),
  rows: [
    { name: 'lei', l: 'LEI ESTADUAL Nº 16.195/2016', size: 1.08, wl: 700, y: 1.2 },
    { name: 'art', l: 'Ceará, art. 1º', y: 2.08 },
    { name: 'r1', l: 'Fica proibida a cobrança de quaisquer valores,', y: 3.45 },
    { name: 'r2', l: 'a título de “consumação obrigatória” ou', y: 4.42 },
    { name: 'r3', l: '“consumação mínima” em bares [...]', y: 5.39 },
  ] });

const billAt = t => { const e = out3((t - 2.2) / .48); return { x: 1.2, y: 0, z: lerp(30, 15.5, e), a: lerp(7, -1.2, e) * Math.PI / 180, c: [.22, .16, 0, 0], on: t >= 2.2 }; };
const bill = sheet({ name: 'bill', size: [7.8, 3.7], x0: .45, x1: 7.35, stretch: 1.35, fontSize: 86, lead: 'diff', lines: [1.95], seed: 45, marks: [cut], pose: billAt,
  rows: [
    { name: 'diff', l: 'Diferença da mínima', r: 'R$ 94,00', wr: 700, y: 1.35 },
    { name: 'total', l: 'TOTAL', r: 'R$ 6,00', size: 1.18, wl: 700, wr: 700, y: 2.9 },
  ] });

// pen: enters from the right, strikes the first row, leaves to the right
function penAt(t) {
  const b = billAt(4), at = k => { const p = cut.tip(k); const q = bill.point(b, p[0], p[1]); q.y += .015; return q; };
  const away = V(17, 3.0, 20.5), aside = V(3.6, .40, 20.2), wd = V(.55, .72, .42).normalize(), flat = V(.985, .003, .17).normalize();
  if (t < 2.70) { const k = ss((t - 2.34) / .36), p = away.clone().lerp(at(0), k); p.y += 1.4 * Math.sin(Math.PI * k); return [p, wd.clone()]; }
  if (t <= 3.02) return [at(cut.k(t)), wd.clone()];
  const k = ss((t - 3.02) / .18), p = at(1).lerp(aside, k); p.y += 2.0 * Math.sin(Math.PI * k);
  return [p, wd.clone().lerp(flat, k).normalize()];
}

function camAt(t) {
  const e = sat(t / 3.2), k = e * (2 - e), dist = lerp(50.6, 47.6, k);
  const c = look(V(2.05, 0, 11.75), dist, 77);
  return { ...c, focus: dist, ap: .22 };
}

createScene({ light: bar(), parts: [table(), law, bill, pen({ pose: penAt })], camera: camAt, samples: 36 })
  .then(scene => scene.run({ dur: 4, hero: [
    { t: 1.0, names: ['law.lei', 'law.art', 'law.r1', 'law.r2', 'law.r3'] },
    { t: 3.6, names: ['law.lei', 'law.art', 'law.r1', 'law.r2', 'law.r3', 'bill.diff', 'bill.total'] },
  ] }))
  .catch(e => { console.error(e.stack || String(e)); });
