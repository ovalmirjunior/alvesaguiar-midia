// R12, shot D: a report, an envelope and a reply. Kit v3, R11 wood, light and camera.
// All voice times come from cues.js. Every pose and mark depends only on t.
import { createScene, look, V, D2R, sat, ss, lerp, table } from 'kit3/kit.js';
import cues from './cues.js';
import { home } from './parts/home.js';
import { printed, dashed } from './parts/printed.js';
import { stampPrint } from './parts/inks.js';
import { leaves } from './parts/leaves.js';

const Q = cues.shots.D, DUR = Q.frames / cues.fps;
const word = text => {
  const h = Q.words.filter(w => w[3] === 'l3' && w[0].replace(/[,.:!?]/g, '').toLowerCase() === text);
  if (h.length !== 1) throw new Error(`word "${text}": ${h.length} hits`);
  return { s: h[0][1], e: h[0][2] };
};
const W = { consulte: word('consulte'), nome: word('nome').s, prova: word('prova').s, envio: word('envio').s, guarde: word('guarde').s };
const out3 = x => 1 - Math.pow(1 - sat(x), 3);
const press = at => t => sat((t - at) / .08);
const slideIn = ({ from, to, t0, T, y = 0, lift = 2, c = [.30, .18], ph = 8 }) => t => {
  const s = sat((t - t0) / T), e = out3(s), u = Math.max(0, t - t0 - T * .74), fl = s > 0 ? Math.exp(-u * 8) * sat(u * 40) : 0;
  return { x: lerp(from.x, to.x, e), y: y + lift * Math.pow(1 - s, 2), z: lerp(from.z, to.z, e), a: lerp(from.a, to.a, e) * D2R + .010 * Math.sin(u * 15) * fl,
    c: [c[0] + .32 * (1 - e) + .11 * Math.sin(u * 18) * fl, c[1] + .26 * (1 - e) + .09 * Math.sin(u * 16) * fl, .18 * Math.pow(1 - s, 1.5), ph * s], on: t > t0 };
};
const bars = (g, px, rows) => {
  g.fillStyle = '#8b919a';
  rows.forEach(([x, y, width]) => g.fillRect(x * px, y * px, width * px, .17 * px));
};

// Beat 1: the report arrives from the left and rests before "consulte" ends.
const SHEET = [10.2, 10.6];
const reportPose = slideIn({ from: { x: -19, z: -6.5, a: -11 }, to: { x: -2.1, z: -4.2, a: -.8 }, t0: -.12, T: Math.min(.50, W.consulte.e + .12), c: [.22, .04] });
const report = printed({ name: 'report', size: SHEET, seed: 27, edges: [.05, 4.6, 0], inkColor: '#961e20', pose: reportPose,
  marks: [stampPrint({ name: 'stamp', on: 'title', text: 'NEGATIVADO', at: [5.1, 4.9], size: [9.1, 1.9], em: 1.12, turn: -4, k: press(W.nome) })],
  paint(g, px, text) {
    text('title', 'CONSULTA', 5.1, 1.95, { em: 1.22, weight: 700, align: 'center', stretch: 1.25 });
    text('item', 'Seu nome', 5.1, 3.25, { em: 1.12, align: 'center', stretch: 1.25 });
    dashed(g, px, .9, SHEET[0] - .9, 6.15);
    bars(g, px, [[.9, 7.0, 7.9], [.9, 7.72, 8.2], [.9, 8.44, 6.6], [.9, 9.16, 4.8]]);
  }
});

// Beat 2: one closed envelope arrives from below and lands on "prova". The kit takes two printed sheets at most, so the envelope is a leaf (as the receipts of R11):
// two equal leaves at one place, one without and one with the stamp; the second takes the place of the first at the press.
const ENVELOPE = [11, 6.6], ENV_T = .24, REST = { x: -1, z: 6.0, yaw: -.017 }, NAVY = '#14264d';
const envelopePaint = stamped => (g, px, text, mark) => {
  g.save(); g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(5.5 * px, 3.45 * px); g.lineTo(11 * px, 0); g.closePath(); g.fillStyle = 'rgba(96,116,138,.20)'; g.fill();
  g.strokeStyle = '#6f7d8b'; g.lineWidth = .07 * px; g.beginPath(); g.moveTo(0, 0); g.lineTo(5.5 * px, 3.45 * px); g.lineTo(11 * px, 0); g.stroke(); g.restore();
  text('title', 'AVISO', 5.5, 1.95, { em: 1.22, weight: 700, stretch: 1.25, color: NAVY });
  if (stamped) mark(stampPrint({ on: 'x', text: 'ENVIADO?', at: [5.5, 4.75], size: [7.0, 1.9], em: 1.14, turn: -5, k: () => 1 }), '#0b2456');
};
const envelopePose = (t, i) => {
  if (i !== (t < W.envio ? 0 : 1) || t < W.prova - ENV_T) return { x: REST.x, y: -30, z: REST.z, yaw: 0, tip: 0, roll: 0, bend: .08 };
  const s = sat((t - W.prova + ENV_T) / ENV_T), e = out3(s), u = Math.max(0, t - W.prova), v = Math.max(0, t - W.envio);
  const wob = Math.exp(-u * 11) * Math.sin(u * 34) * (u > 0) + .5 * Math.exp(-v * 14) * Math.sin(v * 40) * (v > 0);
  return { x: REST.x, y: .04 + 4.5 * Math.pow(1 - s, 2), z: REST.z + 15 * (1 - e), yaw: REST.yaw - .16 * (1 - e), tip: .18 * (1 - e) + .02 * wob, roll: 0, bend: .08 + .22 * (1 - e) + .06 * wob };
};
const envelope = leaves({ name: 'env', size: ENVELOPE, seed: 61, paper: '#dfe5ea', list: [{ name: 'a', paint: envelopePaint(false) }, { name: 'b', paint: envelopePaint(true) }], pose: envelopePose });

// Beat 3: the reply overlaps the blank lower part of the report, below its three texts.
const LETTER = [8.2, 6.6];      // its lower edge ends above the word on the envelope
const letterPose = slideIn({ from: { x: 19, z: -3.6, a: 14 }, to: { x: 3.4, z: 0, a: 2 }, t0: W.guarde - .05, T: .45, y: 1.15, lift: 2.4, c: [.16, .18] });
const letter = printed({ name: 'resp', size: LETTER, seed: 52, edges: [.04, 3.1, 0], paper: '#e9eef3', pose: letterPose, paint(g, px, text) {
  text('title', 'RESPOSTA', LETTER[0] / 2, 2.05, { em: 1.18, weight: 700, align: 'center', stretch: 1.25, color: '#14264d' });
  dashed(g, px, .8, LETTER[0] - .8, 2.75);
  bars(g, px, [[.8, 3.55, 5.8], [.8, 4.27, 6.5], [.8, 4.99, 4.9], [.8, 5.65, 3.1]]);
} });

const HIT = [W.nome, W.prova, W.envio];
const camera = t => { const e = sat(t / DUR), k = .5 * e + .5 * ss(e);
  const tg = V(lerp(-.55, -.30, k), 0, lerp(-.55, .05, k));
  for (const h of HIT) if (t > h) tg.y += .05 * Math.exp(-(t - h) * 14) * Math.sin((t - h) * 60);
  const v = look(tg, lerp(91, 85.5, k), lerp(73, 75, k), lerp(1.3, -.3, k));
  return { ...v, ap: .30, focus: tg.clone().sub(v.P).dot(v.f) };
};
const reportNames = ['report.title', 'report.item', 'report.stamp'];
const envelopeNames = ['env.b.title', 'env.b.stamp'];
const hero = [{ t: W.nome + .10, names: reportNames },
  { t: Math.min(W.envio + .10, W.guarde - .1), names: [...reportNames, ...envelopeNames] },
  { t: DUR - .05, names: [...reportNames, ...envelopeNames, 'resp.title'] }];
createScene({ light: home({ pool: [-.8, -1], wide: .72 }), parts: [table(), report, envelope, letter], camera, samples: 36, exposure: 1.6 })
  .then(scene => scene.run({ dur: DUR, hero }))
  .catch(e => { console.error(e.stack || String(e)); });
