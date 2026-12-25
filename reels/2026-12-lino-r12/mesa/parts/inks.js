// Two more marks for a sheet of the kit, with the same contract as parts/marks.js: a free pen line and a rubber stamp print.
import { canvas } from 'kit3/core/print.js';
import { rng, sat, lerp } from 'kit3/core/timing.js';

// free pen line. at: u => [x, y] in sheet cm, u from 0 to 1. `on` is any text of the sheet (the kit asks for one).
export function line({ on, at, k = () => 1, width = .085, seed = 1 }) {
  const n = 160, pts = Array.from({ length: n + 1 }, (_, i) => at(i / n)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return {
    type: 'line', layer: 'ink', on, k, tip: at, place() {},
    rect: [Math.min(...xs) - .25, Math.min(...ys) - .25, Math.max(...xs) + .25, Math.max(...ys) + .25],
    draw(G, r, IS, v) { if (v <= 0) return; G.lineCap = 'round'; G.globalCompositeOperation = 'lighten';
      for (let i = 0; i < n * v; i++) { const u = i / n, a = at(u), b = at(Math.min(v, (i + 1) / n)), w = width * (1 + .17 * Math.sin(u * 9 + seed) + .11 * Math.sin(u * 31 + seed * 2.3) - .30 * sat((u - .9) / .1)), c = Math.round(216 + 39 * Math.sin(u * 47 + seed) * Math.sin(u * 13 + seed * 3));
        G.strokeStyle = `rgb(${c},${c},${c})`; G.lineWidth = w * IS; G.beginPath(); G.moveTo((a[0] - r[0]) * IS, (a[1] - r[1]) * IS); G.lineTo((b[0] - r[0]) * IS, (b[1] - r[1]) * IS); G.stroke(); } },
  };
}

// print of a rubber stamp: a frame and one word, turned by `turn` degrees around `at` [x, y] cm. size: [w, h] cm of the frame.
// The ink is uneven as from a hand: fuller at one side, dry spots, a little squeezed out at the edges of the letters. k: 0 before the hit, 1 after it.
export function stampPrint({ name = 'stamp', on, text, at, size, turn = -6, em, stretch = 1.2, spacing = .05, k, seed = 5 }) {
  const [w, h] = size, a = turn * Math.PI / 180, R = Math.hypot(w, h) / 2 + .2, S = 200;
  let mask = null, cap = 0, wide = 0;
  const local = (x, y) => [at[0] + x * Math.cos(a) - y * Math.sin(a), at[1] + x * Math.sin(a) + y * Math.cos(a)];
  function make() {
    const n = Math.round(2 * R * S), [c, g] = canvas(n, n), r = rng(seed);
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2); g.rotate(a); g.filter = 'blur(1.6px)'; g.strokeStyle = g.fillStyle = '#fff'; g.lineJoin = 'round';
    const box = (d, lw, q) => { g.lineWidth = lw * S; g.beginPath(); g.roundRect((-w / 2 + d) * S, (-h / 2 + d) * S, (w - 2 * d) * S, (h - 2 * d) * S, q * S); g.stroke(); };
    box(.05, .10, .16); box(.21, .035, .08);
    g.font = `700 ${em * S}px HG`; g.letterSpacing = spacing * S + 'px'; g.textAlign = 'left'; cap = g.measureText('H').actualBoundingBoxAscent * stretch / S; wide = g.measureText(text).width / S - spacing;
    if (wide > w - .5) throw new Error(`stamp word is ${wide.toFixed(2)} cm wide, the frame is ${w}`);
    g.save(); g.scale(1, stretch); g.fillText(text, -wide / 2 * S, cap / 2 * S / stretch); g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none';
    // uneven ink: soft clouds, fine grain, a few dry hairs
    const [c2, g2] = canvas(48, 48), im = g2.createImageData(48, 48); for (let i = 0; i < 48 * 48; i++) { const v = 150 + 105 * r(); im.data.set([v, v, v, 255], i * 4); } g2.putImageData(im, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c2, 0, 0, n, n);
    const side = g.createLinearGradient(0, n * .3, n, n * .7); side.addColorStop(0, '#fff'); side.addColorStop(.6, '#f4f4f4'); side.addColorStop(1, '#b4b4b4'); g.fillStyle = side; g.fillRect(0, 0, n, n);
    const px = g.getImageData(0, 0, n, n), d = px.data; for (let i = 0; i < d.length; i += 4) { const q = r(), v = d[i] * (q < .035 ? .35 : .86 + .14 * r()); d[i] = d[i + 1] = d[i + 2] = v; } g.putImageData(px, 0, 0);
    return c;
  }
  return {
    type: 'stamp', name, layer: 'ink', on, k, tip: () => at, rect: [at[0] - R, at[1] - R, at[0] + R, at[1] + R],
    place() { mask = make(); },
    // box of the word in sheet cm, for boxes(t)
    word() { const p = [[-wide / 2, -cap / 2], [wide / 2, -cap / 2], [-wide / 2, cap / 2], [wide / 2, cap / 2]].map(q => local(...q)), xs = p.map(q => q[0]), ys = p.map(q => q[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), w: wide, cap, base: at[1] + cap / 2 }; },
    draw(G, r, IS, v) { if (v <= 0) return; G.globalCompositeOperation = 'lighten'; G.globalAlpha = lerp(.75, 1, v); G.drawImage(mask, (this.rect[0] - r[0]) * IS, (this.rect[1] - r[1]) * IS, 2 * R * IS, 2 * R * IS); G.globalAlpha = 1; },
  };
}
