// Small paper leaves of one size, each with its own print: parts/cards.js of R10 with a paint function per leaf. The shader is the one of the cards.
// list: [{ name, paint(g, px, text, mark) }]; text(key, string, x, y, { em, weight, stretch, color }) is centred on x, baseline y, cm from the top left of the leaf.
// pose: (t, i) => ({ x, y, z, yaw, tip, roll, bend }). box name: <name>.<leaf>.<key>
import * as THREE from 'three';
import { cards } from './cards.js';
import { canvas, ctex, fibres, speck } from 'kit3/core/print.js';
import { fnum } from 'kit3/core/timing.js';

const S = 170, THICK = .055;

export function leaves({ name = 'leaf', list, size, pose, paper = '#f4ecdb', seed = 61 }) {
  const N = list.length, [w, l] = size, hw = w / 2, hl = l / 2, layout = [];
  const axes = b => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(b.tip, b.yaw, b.roll, 'YXZ'));
  const base = cards({ name, size, pose, cards: list.map(q => ({ name: q.name, text: q.name })) });
  function print() {
    const W = Math.round(w * S), H = Math.round(l * S), [c, g] = canvas(W, H * N);
    g.fillStyle = paper; g.fillRect(0, 0, W, H * N); fibres(g, W, H * N, seed, 3400, 42, .15); speck(g, W, H * N, seed + 1, 8);
    list.forEach((q, i) => {
      g.save(); g.translate(0, i * H);
      const text = (key, str, x, y, { em = .8, weight = 400, stretch = 1.2, color = '#15110f' } = {}) => {
        g.save(); g.font = `${weight} ${em * S}px HG`; g.textAlign = 'left'; g.fillStyle = color;
        const m = g.measureText(str), wd = m.width / S, cap = g.measureText('H').actualBoundingBoxAscent * stretch / S, lx = x - wd / 2;
        if (lx < .1 || lx + wd > w - .1) throw new Error(`"${str}" leaves the leaf`);
        g.scale(1, stretch); g.fillText(str, lx * S, y * S / stretch); g.restore();
        layout.push({ i, name: `${name}.${q.name}.${key}`, x0: lx - hw, x1: lx + wd - hw, z0: y - m.actualBoundingBoxAscent * stretch / S - hl, z1: y + m.actualBoundingBoxDescent * stretch / S - hl, base: y - hl, cap });
      };
      // a stamp print of parts/inks.js, pressed into the leaf in its own ink
      const mark = (stamp, color) => {
        stamp.place();
        const r = stamp.rect, [mc, mg] = canvas(Math.round((r[2] - r[0]) * S), Math.round((r[3] - r[1]) * S));
        mg.fillStyle = '#000'; mg.fillRect(0, 0, mc.width, mc.height); stamp.draw(mg, r, S, 1);
        const d = mg.getImageData(0, 0, mc.width, mc.height), a = d.data, rgb = [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));
        for (let k = 0; k < a.length; k += 4) { const v = a[k]; a[k] = rgb[0]; a[k + 1] = rgb[1]; a[k + 2] = rgb[2]; a[k + 3] = v; }
        mg.globalCompositeOperation = 'source-over'; mg.putImageData(d, 0, 0); g.drawImage(mc, r[0] * S, r[1] * S);
        const b = stamp.word(); layout.push({ i, name: `${name}.${q.name}.stamp`, x0: b.x0 - hw, x1: b.x1 - hw, z0: b.y0 - hl, z1: b.y1 - hl, base: b.base - hl, cap: b.cap });
      };
      q.paint(g, S, text, mark); g.restore();
    });
    return ctex(c);
  }
  return {
    ...base, layout,
    async init(ctx) { const U = await base.init(ctx); U.tCards.dispose(); layout.length = 0; U.tCards = print(); return U; },
    boxes(t, project) {
      return layout.map(q => { const b = pose(t, q.i), m = axes(b), at = (x, z) => project(new THREE.Vector3(x, b.bend * (x / hw) ** 2 + THICK, z).applyMatrix4(m).add(new THREE.Vector3(b.x, b.y, b.z))), p = [];
        for (let k = 0; k <= 8; k++) { const x = q.x0 + (q.x1 - q.x0) * k / 8; p.push(at(x, q.z0), at(x, q.z1)); }
        const xs = p.map(v => v[0]), ys = p.map(v => v[1]), cap = x => { const c = at(x, q.base), d = at(x, q.base - q.cap); return Math.hypot(c[0] - d[0], c[1] - d[1]); };
        return { name: q.name, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), capPx: Math.min(cap(q.x0), cap(q.x1)) }; });
    },
  };
}
