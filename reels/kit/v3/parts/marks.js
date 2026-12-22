// Marks on a sheet. Each mark grows from 0 to 1 with k(t) and gives the pen-tip point at progress k.
// All points are in sheet centimetres from the top-left corner.
// `on`: 'row', 'row.r' (the right-hand value) or { row, text } (a piece of the left text).
import { D2R } from '../core/timing.js';

const base = (type, layer, on, k, make) => {
  let geo = null;
  return {
    type, layer, on, k,
    place(box) { geo = make(box); this.rect = geo.rect; },
    draw(g, rect, px, v) { geo.draw(g, rect, px, v); },
    tip(v) { if (!geo) throw new Error('mark used before its sheet was built'); return geo.tip(v); },
  };
};

// hand-made ellipse: starts upper left, runs clockwise, overlaps its start
export function ellipse({ on, k = () => 1 }) {
  return base('ellipse', 'ink', on, k, box => {
    const E = { cx: box.x1 - box.w / 2 - .01, cy: box.base - box.cap / 2, a: box.w / 2 + .28, b: box.cap / 2 + .42 };
    const ell = k => { const th = (58 + 396 * k) * D2R, g = 1 + .055 * (k - .5) + .018 * Math.sin(th * 2 + .8); return [E.cx + E.a * g * Math.cos(th) + .05 * Math.sin(k * 5), E.cy + E.b * (g + .10 * (k - .5)) * Math.sin(th) + .055 * Math.cos(th) * -1]; };
    const padX = Math.max(.35, .0455 * E.a + .12), padY = Math.max(.35, .0955 * E.b + .12);      // the hand-made line leaves the ellipse by a part of its size
    return {
      rect: [E.cx - E.a - padX, E.cy - E.b - padY, E.cx + E.a + padX, E.cy + E.b + padY],
      tip: ell,
      draw(G, r, IS, k) { if (k <= 0) return; G.lineCap = 'round'; const n = 260; for (let i = 0; i < n * k; i++) { const a = ell(i / n), b = ell(Math.min(k, (i + 1) / n)), u = i / n, w = .078 + .014 * Math.sin(u * 9 + 1) + .010 * Math.sin(u * 31) - .02 * Math.max(0, u - .93) / .07; const v = 215 + 40 * Math.sin(u * 47) * Math.sin(u * 13); G.globalCompositeOperation = 'lighten'; G.strokeStyle = `rgb(${v},${v},${v})`; G.lineWidth = w * IS; G.beginPath(); G.moveTo((a[0] - r[0]) * IS, (a[1] - r[1]) * IS); G.lineTo((b[0] - r[0]) * IS, (b[1] - r[1]) * IS); G.stroke(); } },
    };
  });
}

// one hand-made line through the middle of the box
export function strike({ on, k = () => 1 }) {
  const width = .085;
  return base('strike', 'ink', on, k, box => {
    const x0 = box.x0 - .14, x1 = box.x1 + .18, y = box.base - box.cap * .46;
    const at = u => [x0 + (x1 - x0) * u, y + .07 - .13 * u + .030 * Math.sin(u * 7.3 + .6) + .012 * Math.sin(u * 23)];
    return {
      rect: [x0 - .3, y - .4, x1 + .3, y + .4],
      tip: at,
      draw(G, r, IS, k) { if (k <= 0) return; G.lineCap = 'round'; const n = 220; for (let i = 0; i < n * k; i++) { const u = i / n, a = at(u), b = at(Math.min(k, (i + 1) / n)), w = width * (1 + .17 * Math.sin(u * 9 + 1) + .11 * Math.sin(u * 31) - .28 * Math.max(0, u - .9) / .1); const v = 218 + 37 * Math.sin(u * 47) * Math.sin(u * 13); G.globalCompositeOperation = 'lighten'; G.strokeStyle = `rgb(${v},${v},${v})`; G.lineWidth = w * IS; G.beginPath(); G.moveTo((a[0] - r[0]) * IS, (a[1] - r[1]) * IS); G.lineTo((b[0] - r[0]) * IS, (b[1] - r[1]) * IS); G.stroke(); } },
    };
  });
}

// wide soft marker behind the letters; the sheet multiplies it into the paper, so the letters stay dark
export function highlight({ on, k = () => 1 }) {
  return base('highlight', 'hi', on, k, box => {
    const x0 = box.x0 - .07, x1 = box.x1 + .07, top = box.base - box.cap * 1.22, bot = box.base + box.cap * .36, cy = (top + bot) / 2, half = (bot - top) / 2;
    return {
      rect: [x0 - .3, top - .3, x1 + .3, bot + .3],
      tip: v => [x0 + (x1 - x0) * v, cy],
      draw(G, r, IS, k) {
        if (k <= 0) return;
        const xe = x0 + (x1 - x0) * k, P = (x, y) => [(x - r[0]) * IS, (y - r[1]) * IS];
        const body = (pad, alpha) => {
          const n = 40; G.globalCompositeOperation = 'lighten'; G.fillStyle = `rgb(${alpha},${alpha},${alpha})`; G.beginPath();
          for (let i = 0; i <= n; i++) { const x = x0 + (xe - x0) * i / n, p = P(x, cy - half - pad + .022 * Math.sin(x * 5.1) + .012 * Math.sin(x * 13.7)); if (i) G.lineTo(...p); else G.moveTo(...p); }
          for (let i = n; i >= 0; i--) { const x = x0 + (xe - x0) * i / n, p = P(x, cy + half + pad + .020 * Math.sin(x * 4.3 + 2) + .012 * Math.sin(x * 11.9)); G.lineTo(...p); }
          G.closePath(); G.fill();
        };
        G.filter = 'blur(6px)'; body(.035, 110); body(-.02, 240); G.filter = 'none';
      },
    };
  });
}
