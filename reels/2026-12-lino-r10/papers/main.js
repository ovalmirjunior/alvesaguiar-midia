// R10: the paper scenes on the desk kit v3, ?scene=B|C|D|E. Every time comes from cues.js; every value depends only on t.
// B: the dead speaker and three cards. C: the days of the calendar. D: the three options. E: the invoice and the stamped protocol.
import { createScene, look, V, D2R, sat, ss, lerp, table, sheet, pen, ellipse, highlight } from 'kit3/kit.js';
import cues from './cues.js';
import { home } from './parts/home.js';
import { speaker } from './parts/speaker.js';
import { printed, dashed } from './parts/printed.js';
import { line, stampPrint } from './parts/inks.js';
import { cards } from './parts/cards.js';
import { marker } from './parts/marker.js';
import { stamper } from './parts/stamper.js';

const SCENE = new URLSearchParams(location.search).get('scene') || 'B', Q = cues[SCENE];
const out3 = x => 1 - Math.pow(1 - sat(x), 3);
const mixCam = (a, b, k) => { const tg = a.tg.clone().lerp(b.tg, k), n = {}; for (const q of ['dist', 'pitch', 'yaw', 'ap']) n[q] = lerp(a[q], b[q], k); return { tg, ...n }; };
const shot = (c, focusAt) => { const v = look(c.tg, c.dist, c.pitch, c.yaw); return { ...v, ap: c.ap, focus: focusAt ? focusAt.clone().sub(v.P).dot(v.f) : c.dist }; };
// a sheet slides in and settles (the curve of R9). from, to: { x, z, a in degrees }; t0: start; T: seconds of the slide; y: height at rest; c: curls at rest
const slideIn = ({ from, to, t0, T, y = 0, lift = 2, c = [.30, .18], ph = 8 }) => t => {
  const s = sat((t - t0) / T), e = out3(s), u = Math.max(0, t - t0 - T * .74), fl = s > 0 ? Math.exp(-u * 8) * sat(u * 40) : 0;
  return { x: lerp(from.x, to.x, e), y: y + lift * Math.pow(1 - s, 2), z: lerp(from.z, to.z, e), a: lerp(from.a, to.a, e) * D2R + .010 * Math.sin(u * 15) * fl,
    c: [c[0] + .32 * (1 - e) + .11 * Math.sin(u * 18) * fl, c[1] + .26 * (1 - e) + .09 * Math.sin(u * 16) * fl, .18 * Math.pow(1 - s, 1.5), ph * s], on: t > t0 }; };

const SCENES = {
  // from a close look at the dead speaker the camera rises and goes back; the cards are dealt on the table, one on each name
  B() {
    const spk = speaker({ pos: [-.2, 4.3], turn: -13, led: () => 0 });
    const PLACE = [{ x: -6.9, z: 12.1, yaw: .035, w: .9 }, { x: -1.8, z: 18.8, yaw: -.025, w: -.7 }, { x: 3.1, z: 25.4, yaw: .020, w: -1.0 }], hit = [Q.loja, Q.assistencia, Q.fabrica].map(q => q + .03);
    const hand = V(5, 0, 62), slide = 3.0, tau = .070, vel = slide / tau, HL = 2.95, HW = 6.3;
    const pose = (t, i) => { const p = PLACE[i], s = t - hit[i]; if (s < -1) return { x: p.x, y: -30, z: p.z, yaw: 0, tip: 0, roll: 0, bend: .1 };
      const d = s < 0 ? slide - vel * s : slide * Math.exp(-s / tau), dir = V(p.x - hand.x, 0, p.z - hand.z).normalize(), e = s < 0 ? 1 : Math.exp(-s / .040), wob = s < 0 ? 0 : Math.exp(-s * 9) * Math.sin(s * 40);
      const tip = .17 * e + (s < 0 ? -.10 * s : 0), roll = (i - 1) * .04 * e + .015 * e;
      return { x: p.x - dir.x * d, z: p.z - dir.z * d, y: Math.abs(Math.sin(tip)) * HL + Math.abs(Math.sin(roll)) * HW + (s < 0 ? -8.5 * s : 0), yaw: p.yaw + p.w * d / vel * 1.3, tip, roll, bend: [.40, .32, .44][i] + .10 * e + .10 * wob }; };
    const deck = cards({ size: [12.6, 5.9], fontSize: 1.98, stretch: 1.28, pose, cards: [{ name: 'loja', text: 'loja' }, { name: 'assistencia', text: 'assistência' }, { name: 'fabrica', text: 'fábrica' }] });
    const go = Q.loja - .10;      // the camera is up when the first card lands, then it only drifts
    const near = { tg: V(-.3, 4.6, 4.7), dist: 57, pitch: 48.5, yaw: 6, ap: .38 }, far = { tg: V(-.3, 0, 13.0), dist: 131, pitch: 58, yaw: 0, ap: .62 }, end = { tg: V(-.3, 0, 12.75), dist: 128, pitch: 58.6, yaw: -.7, ap: .62 };
    const camera = t => { const k = sat(t / go), m = .25 * k + .75 * ss(k), c = mixCam(mixCam(near, far, m), end, sat((t - go * .8) / (Q.dur - go * .8))), a = spk.ledPoint.clone().lerp(V(-1, 1.0, 17), ss(t / go)); return shot(c, a); };
    const all = ['cards.loja', 'cards.assistencia', 'cards.fabrica'];
    return { parts: [table(), spk, deck], camera, pool: [-1, 14], wide: .62, denoise: t => lerp(.92, 1, ss((t - go) / .3)), hero: [{ t: 0, names: ['speaker.led', 'speaker.body'] }, { t: go, names: ['speaker.led', 'speaker.body'] }, { t: Q.dur - .05, names: ['speaker.body', ...all] }] };
  },

  // a leaf of 30 days: the pen strikes them week after week, then circles the last one on "trinta"
  C() {
    const COLS = 6, ROWS = 5, X0 = .46, CW = 1.38, Y0 = 1.42, CH = 1.62, EM = .86, ST = 1.25, cx = i => X0 + CW * ((i - 1) % COLS + .5), base = i => Y0 + CH * (Math.floor((i - 1) / COLS) + .5) + .37;
    const size = [9.2, 10], rest = { x: 1.0, y: 0, z: 10.6, a: .9 * D2R, c: [.95, .42, 0, 0], on: true };
    const t0 = -.06, tc = Q.trinta - .06, dc = Math.min(.70, Math.max(.50, Q.dias - Q.trinta - .03)), lap = (tc - .26 - t0) / ROWS, draw = .62 * lap;
    const row = r => { const a = cx(r * COLS + 1) - .62, b = cx(r === ROWS - 1 ? 29 : r * COLS + COLS) + .56, y = base(r * COLS + 1) - .36; return u => [lerp(a, b, u), y + .10 - .17 * u + .035 * Math.sin(u * 6.3 + r * 2.1) + .014 * Math.sin(u * 21 + r)]; };
    const rowK = r => t => { const x = sat((t - t0 - r * lap) / draw); return lerp(x, x * x * (3 - 2 * x), .6); };
    const strikes = Array.from({ length: ROWS }, (_, r) => line({ on: 'd1', at: row(r), k: rowK(r), width: .075, seed: r * 1.7 + 1 }));
    const circleK = t => { const x = sat((t - tc) / dc); return lerp(x, x * x * (3 - 2 * x), .75); }, circle = ellipse({ on: 'd30', k: circleK });
    const leaf = printed({ name: 'cal', size, seed: 33, edges: [.05, 4.6, 0], pose: () => rest, marks: [...strikes, circle], paint(g, px, text) {
      g.fillStyle = '#7a3324'; g.fillRect(X0 * px, .52 * px, CW * COLS * px, .62 * px);
      g.strokeStyle = '#8d8375'; g.lineWidth = 3; for (let c = 0; c <= COLS; c++) { g.beginPath(); g.moveTo((X0 + c * CW) * px, Y0 * px); g.lineTo((X0 + c * CW) * px, (Y0 + ROWS * CH) * px); g.stroke(); } for (let r = 0; r <= ROWS; r++) { g.beginPath(); g.moveTo(X0 * px, (Y0 + r * CH) * px); g.lineTo((X0 + COLS * CW) * px, (Y0 + r * CH) * px); g.stroke(); }
      for (let i = 1; i <= 30; i++) text(`d${i}`, String(i), cx(i), base(i), { em: EM, weight: 700, align: 'center', stretch: ST });
    } });
    const on = p => { const q = leaf.point(rest, p[0], p[1]); q.y += .015; return q; };
    const dirAt = x => V(.50 - .030 * (x - 4.6), .76, .52).normalize();      // the hand stays more to the right than the tip
    const hop = (a, b, k, h) => { const e = ss(k), p = on(a).lerp(on(b), e); p.y += h * Math.sin(Math.PI * k); return [p, dirAt(lerp(a[0], b[0], e))]; };
    const away = [V(13.5, 3.2, 21.5), V(.62, .55, .56).normalize()];
    const penAt = t => {
      for (let r = 0; r < ROWS; r++) { const s = t0 + r * lap, at = row(r); if (t < s + draw) { const p = at(rowK(r)(t)); return [on(p), dirAt(p[0])]; } if (r < ROWS - 1 && t < s + lap) return hop(at(1), row(r + 1)(0), (t - s - draw) / (lap - draw), .95); }
      const s = t0 + (ROWS - 1) * lap + draw; if (t < tc) return hop(row(ROWS - 1)(1), circle.tip(0), (t - s) / (tc - s), .9);
      if (t <= tc + dc) { const k = circleK(t), p = circle.tip(k), d = dirAt(p[0]); d.x += .05 * Math.cos(k * 6.6 - 2.6) * Math.sin(Math.PI * k); d.z += .06 * Math.sin(k * 6.6 - 2.6) * Math.sin(Math.PI * k); return [on(p), d.normalize()]; }
      const k = ss((t - tc - dc) / .55), a = on(circle.tip(1)), p = a.clone().lerp(away[0], k); p.y += 1.2 * Math.sin(Math.PI * k); return [p, dirAt(circle.tip(1)[0]).lerp(away[1], k).normalize()]; };
    const camera = t => { const k = ss((t - tc + .5) / 1.0), e = sat(t / Q.dur), a = { tg: V(1.50, .1, 10.05), dist: lerp(50.6, 49.6, e), pitch: 73, yaw: 0, ap: .24 }, b = { tg: V(1.50, .1, 10.42), dist: lerp(49.8, 48.6, e), pitch: 74.5, yaw: 0, ap: .24 }; return shot(mixCam(a, b, k)); };
    const all = Array.from({ length: 30 }, (_, i) => `cal.d${i + 1}`);
    return { parts: [table(), leaf, pen({ pose: penAt })], camera, pool: [.8, 9.5], wide: .92, hero: [{ t: 0, names: ['cal.d1', 'cal.d6', 'cal.d25', 'cal.d30'] }, { t: Q.dur - .05, names: all }] };
  },

  // three lines, one marker: it passes over all of them on "a escolha é sua", then paints one on each option
  D() {
    const T = [Q.troca, Q.dinheiro, Q.desconto].map(q => q - .05), L = [Math.min(.36, (T[1] - T[0]) * .62), Math.min(.72, (T[2] - T[1]) * .70), Math.min(.95, Q.dur - T[2] - .30)];
    const kOf = i => t => { const x = sat((t - T[i]) / L[i]); return lerp(x, x * x * (3 - 2 * x), .55); }, names = ['troca', 'dinheiro', 'desconto'], hi = names.map((n, i) => highlight({ on: n, k: kOf(i) }));
    const pose = slideIn({ from: { x: 13, z: 5.5, a: -15 }, to: { x: .95, z: 9.6, a: .7 }, t0: -.18, T: .62, c: [.90, .46] });
    const page = sheet({ name: 'opt', size: [9.2, 10.4], x0: .56, x1: 8.72, stretch: 1.42, fontSize: 150, lead: 'desconto', lines: [3.65, 6.75], seed: 27, marks: hi, pose, rows: [
      { name: 'troca', l: 'outro igual', wl: 700, y: 2.45 }, { name: 'dinheiro', l: 'dinheiro de volta', wl: 700, y: 5.55 }, { name: 'desconto', l: 'desconto proporcional', wl: 700, y: 8.65 } ] });
    const END = Q.dur + 5, on = p => { const q = page.point(pose(END), p[0], p[1]); q.y += .02; return q; };
    const dir = V(.56, .66, .50).normalize(), lean = k => { const d = dir.clone(); d.x += .10 * (.5 - k); return d.normalize(); }, low = [V(12.5, 3.5, 26), V(.70, .42, .58).normalize()];
    const come = T[0] - 1.05;      // the marker comes in with "a escolha é sua"
    const at = t => {
      if (t < T[0]) { const k = sat((t - come) / 1.05), e = ss(k), a = on(hi[0].tip(0)), p = low[0].clone().lerp(V(6.6, 2.4, 17.2), ss(k / .5)).lerp(a, ss((k - .30) / .70)); p.y += .5 * Math.sin(Math.PI * e); return [p, low[1].clone().lerp(lean(0), ss(k / .7)).normalize()]; }
      for (let i = 0; i < 3; i++) { const e = T[i] + L[i]; if (t <= e) { const k = kOf(i)(t); return [on(hi[i].tip(k)), lean(k)]; }
        if (i < 2 && t < T[i + 1]) { const k = (t - e) / (T[i + 1] - e), p = on(hi[i].tip(1)).lerp(on(hi[i + 1].tip(0)), ss(k)); p.y += .9 * Math.sin(Math.PI * k); return [p, lean(1 - ss(k))]; } }
      const k = ss((t - T[2] - L[2]) / .6), p = on(hi[2].tip(1)).lerp(V(11.5, 2.6, 21), k); p.y += .7 * Math.sin(Math.PI * k); return [p, lean(1).lerp(low[1], k * .6).normalize()]; };
    const camera = t => { const e = sat(t / Q.dur), k = e * (2 - e); return shot({ tg: V(1.62, 0, 11.1).lerp(V(1.56, 0, 10.75), k), dist: lerp(52.3, 48.6, k), pitch: 74, yaw: 0, ap: .22 }); };
    const all = names.map(n => 'opt.' + n);
    return { parts: [table(), page, marker({ pose: at })], camera, pool: [.8, 9], wide: .92, hero: [{ t: .9, names: all }, { t: Q.dur - .05, names: all }] };
  },

  // the speaker again: the invoice slides in beside it, then the protocol comes and the stamp hits it on "protocolo"
  E() {
    const spk = speaker({ pos: [4.5, 0], turn: -9, led: () => 0 }), HIT = Q.protocolo + .03;
    const nota = printed({ name: 'nota', size: [9.0, 7.2], seed: 45, pose: slideIn({ from: { x: -21, z: 4, a: 17 }, to: { x: -5.7, z: -.6, a: 2.2 }, t0: Q.nota - .12, T: .52, c: [.34, .20] }), paint(g, px, text) {
      text('head', 'NOTA FISCAL', .80, 2.35, { em: 1.10, weight: 700, stretch: 1.22 }); dashed(g, px, .80, 8.2, 3.45); text('item', '1 caixa de som', .80, 5.25, { em: 1.06, stretch: 1.22 }); } });
    const TURN = -5, at = [9.35, 7.35], mark = stampPrint({ on: 'title', text: 'RECEBIDO', at, size: [8.2, 2.45], em: 1.32, stretch: 1.20, turn: TURN, k: t => sat((t - HIT + .01) / .03) });
    const move = slideIn({ from: { x: -9, z: 36, a: -16 }, to: { x: -1.2, z: 10.3, a: -1.6 }, t0: Math.min(Q.guarde - .05, HIT - .82), T: .52, c: [.30, .20], ph: 7 });
    const prot = printed({ name: 'prot', size: [15, 10.4], seed: 52, inkColor: '#2f4f9b', marks: [mark], pose: move, paint(g, px, text) {
      text('title', 'PROTOCOLO', 1.0, 2.35, { em: 1.42, weight: 700, stretch: 1.2, spacing: .03 }); dashed(g, px, 1.0, 14.0, 3.15); text('line', 'Recebido pela loja', 1.0, 4.85, { em: 1.12, stretch: 1.22 }); } });
    const b = move(Q.dur + 5), spot = prot.point(b, ...at), turn = b.a - TURN * D2R, side = V(19, 9, 24);
    // comes in high from the lower right, stops over the spot, goes down fast; stays pressed for three frames, then leaves the same way
    const tool = t => { const s = t - HIT, up = 2.6; let p, k = 0;
      if (s < -.11) { k = 1 - ss((s + .62) / .51); p = spot.clone().add(V(0, up, 0)).lerp(side, k); }
      else if (s < 0) { const q = sat((s + .11) / .11); p = spot.clone().add(V(0, up * (1 - q * q), 0)); }
      else if (s < .13) p = spot.clone();
      else { const q = s - .13; k = Math.pow(sat((q - .05) / .50), 2) * (3 - 2 * sat((q - .05) / .50)); p = spot.clone().add(V(0, up * ss(q / .22), 0)).lerp(side, k); }
      return { p, turn: turn + .5 * k, lean: .32 * k + (s > 0 && s < .13 ? .012 * Math.sin(s * 48) : 0), nod: .16 * k, on: s > -.62 && s < .70 }; };
    const a0 = { tg: V(.35, 0, 1.8), dist: 90, pitch: 65, yaw: 1.2, ap: .42 }, a1 = { tg: V(-.1, 0, 4.1), dist: 99, pitch: 66.5, yaw: 0, ap: .42 }, a2 = { tg: V(-.2, 0, 4.3), dist: 95.5, pitch: 67, yaw: -.4, ap: .42 };
    const camera = t => { const s = t - HIT, c = mixCam(mixCam(a0, a1, ss((t - Q.guarde + .75) / 1.15)), a2, sat((t - HIT) / (Q.dur - HIT)) * .9), e = sat(t / Q.guarde); c.dist -= 1.6 * e * (1 - ss((t - Q.guarde + .75) / 1.15)); if (s > 0) c.tg.y += .10 * Math.exp(-s * 13) * Math.sin(s * 60); return shot(c, V(0, .6, 5)); };
    return { parts: [table(), spk, nota, prot, stamper({ pose: tool, size: [8.2, 2.5] })], camera, pool: [-.5, 6], wide: .62, denoise: () => .95, hero: [{ t: Q.guarde - .1, names: ['nota.head', 'nota.item', 'speaker.body'] }, { t: Q.dur - .05, names: ['speaker.body', 'nota.head', 'nota.item', 'prot.title', 'prot.line', 'prot.stamp'] }] };
  },
};
if (!Q || !SCENES[SCENE]) throw new Error(`no scene "${SCENE}"`);

const s = SCENES[SCENE]();
createScene({ light: home({ pool: s.pool, wide: s.wide }), parts: s.parts, camera: s.camera, denoise: s.denoise, samples: 36, exposure: 1.6 })
  .then(scene => scene.run({ dur: Q.dur, hero: s.hero }))
  .catch(e => { console.error(e.stack || String(e)); });
