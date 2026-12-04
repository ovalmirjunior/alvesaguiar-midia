// Till slips for kit v2 (promoted from the D2 prototype, made general): a thin card with a sawtooth top edge and a canvas the Reel draws.
// The kit holds no word of a Reel: draw(g, w, h, state) belongs to the page. Words drawn through txt() enter TEXTRECTS as for any printed surface.
import { dyn, paper } from '../core/text.js';
import { clamp, lerp } from '../core/timing.js';

export function sawShape(stage, w, d, teeth = 14, h = .05) {
  const T = stage.THREE, s = new T.Shape(), x0 = -w / 2, y0 = -d / 2, y1 = d / 2;
  s.moveTo(x0, y0); s.lineTo(x0 + w, y0); s.lineTo(x0 + w, y1 - h);
  for (let i = 0; i < teeth; i++) { const xa = x0 + w - (i + .5) * w / teeth, xb = x0 + w - (i + 1) * w / teeth; s.lineTo(xa, y1); s.lineTo(xb, y1 - h) }
  s.lineTo(x0, y0); return s;
}
// a check mark that draws with k (0 to 1), centred at (cx, cy)
export const tick = (g, cx, cy, k, col, lw = 22) => {
  if (k <= 0) return; const pts = [[cx - 52, cy + 4], [cx - 16, cy + 44], [cx + 56, cy - 40]], a = Math.min(1, k / .4), b = clamp((k - .4) / .6);
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  g.lineTo(lerp(pts[0][0], pts[1][0], a), lerp(pts[0][1], pts[1][1], a)); if (b > 0) g.lineTo(lerp(pts[1][0], pts[2][0], b), lerp(pts[1][1], pts[2][1], b)); g.stroke();
};
// grey placeholder bars (rounded, 30 canvas px high, 70 apart) of the given widths
export const bars = (g, x, y, ws) => { g.fillStyle = 'rgba(15,23,34,.13)'; ws.forEach((w, i) => { g.beginPath(); g.roundRect(x, y + i * 70, w, 30, 15); g.fill() }) };

// createSlip(stage, {name, w, d, cw, ch, draw, teeth, side, lean, state0}) -> {group, W, D, set(key, state)}
//   w x d: size in world units; cw x ch: canvas px; draw(g, w, h, state): the Reel's drawing; teeth: saw teeth; side: edge colour;
//   lean: true gives a group whose hinge is the bottom edge (rotate group.rotation.x to lean it; 0 = lying flat, 90 degrees = standing);
//   state0: the state drawn first. set(key, state) redraws only when `key` (a string) changes: quantize animated values into the key (steps of 1/30).
export function createSlip(stage, { name, w = 1.25, d = 2.0, cw = 1000, ch = 1600, draw, teeth = 14, side = '#eceef2', lean = false, state0 = {} } = {}) {
  if (!name || typeof draw !== 'function') throw new Error('createSlip needs name and draw');
  const tex = dyn(cw, ch, (g, W_, H_, o) => draw(g, W_, H_, o)); tex.upd('0', state0);
  const card = stage.card(sawShape(stage, w, d, teeth), w, d, .006, tex.t, { side, rough: .55 });
  let group = card;
  if (lean) { group = new stage.THREE.Group(); card.position.set(0, 0, -d / 2); group.add(card); stage.scene.add(group) }
  stage.register({ name, group });
  return { group, W: w, D: d, set(key, state) { tex.upd(String(key), state) } };
}

// 4 s timeline for the component page (?c=slip): one leaning slip and one flat slip with wordless bars, a check that draws with t
export function selfTest(stage) {
  const mk = (name, w, d, cw, ch, bw) => createSlip(stage, { name, w, d, cw, ch, state0: { k: 0 }, lean: name === 'lean',
    draw: (g, W_, H_, o) => { paper(g, W_, H_, '#fbfbf9', 1); bars(g, 70, 120, bw); g.fillStyle = '#2f9e6b'; g.beginPath(); g.arc(W_ - 150, H_ - 200, 70, 0, Math.PI * 2); g.fill(); tick(g, W_ - 150, H_ - 200, o.k, '#ffffff', 18) } });
  const a = mk('lean', 1.25, 2.0, 1000, 1600, [620, 760, 540, 700]), b = mk('flat', 1.4, 1.1, 1120, 880, [520, 400]);
  a.group.position.set(0, 0, -1); a.group.rotation.x = 52 * Math.PI / 180; b.group.position.set(4.5, .03, -1.5); b.group.rotation.y = -.15;
  stage.camKey(0, stage.shot(2.2, -1.5, 30, 42), { cut: true });
  const frame = t => { const k = Math.round(clamp((t - 1) / 1.5) * 30) / 30; a.set(String(k), { k }); b.set(String(k), { k }) };
  return { dur: 4, frame, times: [0, 1, 1.6, 2.2, 3.5] };
}
