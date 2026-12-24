// R11, shot D: the desk. A complaint sheet that the pen writes, two receipts, the answer of the company. Kit v3, light of the room of R10.
// Every time comes from the words of cues.js (line l3); nothing here names a second of a voice. Every value depends only on t.
import { createScene, look, V, D2R, sat, ss, lerp, table, pen } from 'kit3/kit.js';
import cues from './cues.js';
import { home } from './parts/home.js';
import { printed, dashed } from './parts/printed.js';
import { line, stampPrint } from './parts/inks.js';
import { leaves } from './parts/leaves.js';

const Q = cues.shots.D, DUR = Q.frames / 24;
const word = text => { const h = Q.words.filter(w => w[0].replace(/[,.:!?]/g, '').toLowerCase() === text); if (h.length !== 1) throw new Error(`word "${text}": ${h.length} hits`); return { s: h[0][1], e: h[0][2] }; };
const W = { reclame: word('reclame').s, escrito: word('escrito').e, dois: word('dois').s, guarde: word('guarde').s };
const out3 = x => 1 - Math.pow(1 - sat(x), 3);
const slideIn = ({ from, to, t0, T, y = 0, lift = 2, c = [.30, .18], ph = 8 }) => t => {
  const s = sat((t - t0) / T), e = out3(s), u = Math.max(0, t - t0 - T * .74), fl = s > 0 ? Math.exp(-u * 8) * sat(u * 40) : 0;
  return { x: lerp(from.x, to.x, e), y: y + lift * Math.pow(1 - s, 2), z: lerp(from.z, to.z, e), a: lerp(from.a, to.a, e) * D2R + .010 * Math.sin(u * 15) * fl,
    c: [c[0] + .32 * (1 - e) + .11 * Math.sin(u * 18) * fl, c[1] + .26 * (1 - e) + .09 * Math.sin(u * 16) * fl, .18 * Math.pow(1 - s, 1.5), ph * s], on: t > t0 }; };

// beat 1: the sheet and its three written lines, strokes that are not letters
const SHEET = [10.2, 10.6], PEN_T0 = W.reclame, PEN_T1 = Math.max(W.escrito, W.reclame + .8), LAP = (PEN_T1 - PEN_T0) / 3, DRAW = .82 * LAP;
const scrawl = r => { const x0 = .9, x1 = [8.9, 9.2, 6.6][r], y = 4.3 + 1.55 * r;
  return u => [lerp(x0, x1, u) + .13 * Math.sin(u * 61 + r * 2), y + .17 * Math.sin(u * 47 + r) * (.55 + .45 * Math.sin(u * 17 + r * 3)) + .07 * Math.sin(u * 113) - (Math.sin(u * 23 + r) > .93 ? .22 : 0)]; };
const lineK = r => t => sat((t - PEN_T0 - r * LAP) / DRAW);
const strokes = [0, 1, 2].map(r => line({ on: 'title', at: scrawl(r), k: lineK(r), width: .085, seed: r * 2.1 + 1 }));
const sheetPose = slideIn({ from: { x: -15, z: -6.5, a: -11 }, to: { x: -2.1, z: -4.2, a: -.8 }, t0: -.30, T: .75, c: [.22, .04] });
const page = printed({ name: 'recl', size: SHEET, seed: 27, edges: [.05, 4.6, 0], inkColor: '#1f3f8f', marks: strokes, pose: sheetPose, paint(g, px, text) {
  text('title', 'RECLAMAÇÃO', SHEET[0] / 2, 2.15, { em: 1.22, weight: 700, align: 'center', stretch: 1.25 }); dashed(g, px, .9, SHEET[0] - .9, 2.85);
} });

// beat 3: the answer comes from the right and lies half over the sheet
const LETTER = [8.2, 7.0];
const letterPose = slideIn({ from: { x: 17, z: -3.6, a: 14 }, to: { x: 3.35, z: -1.75, a: 2.0 }, t0: W.guarde - .05, T: .55, y: 1.15, lift: 2.4, c: [.16, .18] });
const letter = printed({ name: 'resp', size: LETTER, seed: 52, edges: [.04, 3.1, 0], paper: '#e9eef3', pose: letterPose, paint(g, px, text) {
  text('title', 'RESPOSTA', LETTER[0] / 2, 2.05, { em: 1.18, weight: 700, align: 'center', stretch: 1.25, color: '#14264d' }); dashed(g, px, .8, LETTER[0] - .8, 2.75);
  g.fillStyle = '#8b919a'; [[.8, 6.6], [.8, 7.3], [.8, 5.7], [.8, 3.9]].forEach(([a, b], i) => g.fillRect(a * px, (3.55 + .72 * i) * px, (b - a) * px, .17 * px));
} });

// beat 2: two equal receipts, the second a quarter of a second after the first
const RCPT = [7.2, 5.7], HIT = [W.dois, W.dois + .25], REST = [{ x: -4.85, z: 5.15, yaw: .030 }, { x: 2.65, z: 5.25, yaw: -.028 }];
const paint = (g, px, text, mark) => {
  text('head', 'COMPROVANTE', RCPT[0] / 2, 1.35, { em: .86, weight: 700, stretch: 1.25 }); dashed(g, px, .45, RCPT[0] - .45, 1.85);
  text('item', 'Conta de luz', RCPT[0] / 2, 3.0, { em: .96 });
  mark(stampPrint({ on: 'x', text: 'PAGO', at: [RCPT[0] / 2, 4.38], size: [4.3, 1.75], em: 1.12, turn: -7, k: () => 1 }), '#5a0805');
};
const receiptPose = (t, i) => { const p = REST[i], s = sat((t - HIT[i] + .24) / .24), e = out3(s), u = Math.max(0, t - HIT[i]), wob = t > HIT[i] ? Math.exp(-u * 11) * Math.sin(u * 34) : 0;
  if (t < HIT[i] - .24) return { x: p.x, y: -30, z: p.z, yaw: p.yaw, tip: 0, roll: 0, bend: .08 };
  return { x: p.x + (i ? 3.0 : -3.0) * (1 - e), y: .04 + 5.5 * Math.pow(1 - s, 2), z: p.z + 7.5 * (1 - e), yaw: p.yaw + (i ? -.28 : .28) * (1 - e), tip: .20 * (1 - e) + .025 * wob, roll: (i ? -.05 : .05) * (1 - e), bend: .10 + .22 * (1 - e) + .06 * wob }; };
const receipts = leaves({ name: 'rcpt', size: RCPT, list: [{ name: 'a', paint }, { name: 'b', paint }], pose: receiptPose });

// the pen: comes from the lower right, writes the three lines, lifts and leaves to the upper right before the receipts land
const END = DUR + 5, on = p => { const q = page.point(sheetPose(END), p[0], p[1]); q.y += .02; return q; };
const DIR = V(.56, .68, .47).normalize(), away = [V(13.5, 5.5, -3), V(.78, .55, .30).normalize()], come = [V(12.5, 3.5, 12), V(.70, .48, .53).normalize()];
const penAt = t => {
  const tip0 = on(scrawl(0)(0));
  if (t < PEN_T0) { const k = sat((t - PEN_T0 + .85) / .85), p = come[0].clone().lerp(tip0, ss(k)); p.y += 1.0 * Math.sin(Math.PI * k); return [p, come[1].clone().lerp(DIR, ss(k)).normalize()]; }
  for (let r = 0; r < 3; r++) { const s = PEN_T0 + r * LAP, at = scrawl(r);
    if (t <= s + DRAW) { const p = at(lineK(r)(t)), d = DIR.clone(); d.x += .09 * Math.sin(t * 41); d.z += .07 * Math.cos(t * 53); return [on(p), d.normalize()]; }
    if (r < 2 && t < s + LAP) { const k = (t - s - DRAW) / (LAP - DRAW), p = on(at(1)).lerp(on(scrawl(r + 1)(0)), ss(k)); p.y += .8 * Math.sin(Math.PI * k); return [p, DIR.clone()]; } }
  const last = scrawl(2)(1), k = ss((t - PEN_T0 - 2 * LAP - DRAW) / .55), p = on(last).lerp(away[0], k); p.y += 2.0 * Math.sin(Math.PI * k); return [p, DIR.clone().lerp(away[1], k).normalize()];
};

// a slow push in with a small turn, so that something moves in every second; a light bump at each landing
const camera = t => { const e = sat(t / DUR), k = .5 * e + .5 * ss(e);
  const tg = V(lerp(-.55, -.30, k), 0, lerp(-.55, .05, k)); for (const h of HIT) if (t > h) tg.y += .05 * Math.exp(-(t - h) * 14) * Math.sin((t - h) * 60);
  const v = look(tg, lerp(91, 85.5, k), lerp(73, 75, k), lerp(1.3, -.3, k)); return { ...v, ap: .30, focus: tg.clone().sub(v.P).dot(v.f) }; };

const sheetNames = ['recl.title'], rc = ['a', 'b'].flatMap(n => ['head', 'item', 'stamp'].map(k => `rcpt.${n}.${k}`));
const hero = [{ t: Math.min(W.reclame + .3, DUR), names: sheetNames }, { t: Math.min(HIT[1] + .55, W.guarde - .1), names: [...sheetNames, ...rc] }, { t: DUR - .05, names: [...sheetNames, ...rc, 'resp.title'] }];
createScene({ light: home({ pool: [-.8, -1], wide: .72 }), parts: [table(), page, letter, pen({ pose: penAt }), receipts], camera, samples: 36, exposure: 1.6 })
  .then(scene => scene.run({ dur: DUR, hero }))
  .catch(e => { console.error(e.stack || String(e)); });
