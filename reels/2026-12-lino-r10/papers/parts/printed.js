// A sheet of the kit with a print of its own: the paper, the curl, the hit test and the marks stay the approved ones, only the picture on it is ours.
// paint(g, px, text): draws in px (170 px per cm). text(name, string, x, y, { em, weight, align, stretch, color, spacing }) prints one text and registers its box:
// x and y (baseline) in cm from the top left corner of the sheet, em in cm, stretch makes the letters taller.
import { sheet } from 'kit3/parts/sheet.js';
import { canvas, ctex, fibres, speck, thermal } from 'kit3/core/print.js';

const BS = 170;

// edges: null keeps the torn receipt edge of the kit; [depth of the tear at the top in cm, teeth per cm, depth at the bottom] cuts the paper another way.
export function printed({ size, seed = 15, paint, paper = '#f1ece0', edges = null, ...rest }) {
  const s = sheet({ ...rest, size, seed, rows: [], lines: [] }), init = s.init, glsl = s.glsl, [bw, bl] = size;
  if (edges) s.glsl = n => { const g = glsl(n), old = '-.10*abs(fract(uv.x*2.9)*2.-1.)', cut = `-(uv.y<0.?${edges[0].toFixed(4)}:${edges[2].toFixed(4)})*abs(fract(uv.x*${edges[1].toFixed(4)})*2.-1.)`; if (g.funcs.split(old).length !== 2) throw new Error('the paper edge of the kit changed'); return { ...g, funcs: g.funcs.replace(old, cut) }; };
  s.init = async ctx => {
    const w = Math.round(bw * BS), h = Math.round(bl * BS), [c, g] = canvas(w, h);
    g.fillStyle = paper; g.fillRect(0, 0, w, h); fibres(g, w, h, seed, 3000, 40, .12); speck(g, w, h, seed + 1, 8);
    const text = (name, str, x, y, { em = .7, weight = 400, align = 'left', stretch = 1.2, color = '#15110f', spacing = 0 } = {}) => {
      if (name in s.rows) throw new Error(`two texts named "${name}"`);
      const f = em * BS, font = `${weight} ${f}px HG`;
      g.save(); g.font = font; g.letterSpacing = spacing * BS + 'px'; g.textAlign = 'left'; g.fillStyle = color;
      const m = g.measureText(str), wd = m.width / BS - spacing, cap = g.measureText('H').actualBoundingBoxAscent * stretch / BS, lx = align === 'center' ? x - wd / 2 : align === 'right' ? x - wd : x;
      if (lx < 0 || lx + wd > bw) throw new Error(`"${str}" leaves the paper`);
      g.scale(1, stretch); g.fillText(str, lx * BS, y * BS / stretch); g.restore();
      return (s.rows[name] = { x0: lx, x1: lx + wd, y0: y - m.actualBoundingBoxAscent * stretch / BS, y1: y + m.actualBoundingBoxDescent * stretch / BS, w: wd, base: y, cap, size: f, row: { name, l: str, r: '' }, right: null, font, lx });
    };
    paint(g, BS, text);
    thermal(g, w, h, 31);
    const U = await init(ctx), key = Object.keys(U).find(k => /^tBill\d*$/.test(k));
    U[key].dispose(); U[key] = ctex(c);
    for (const m of rest.marks || []) if (m.word) s.rows[m.name] = m.word();      // the word of a stamp print is a text of the sheet too
    return U;
  };
  return s;
}

// dashed line of the kit receipts
export const dashed = (g, px, x0, x1, y) => { g.save(); g.strokeStyle = '#4a433d'; g.lineWidth = 4; g.setLineDash([17, 12]); g.beginPath(); g.moveTo(x0 * px, y * px); g.lineTo(x1 * px, y * px); g.stroke(); g.restore(); };
