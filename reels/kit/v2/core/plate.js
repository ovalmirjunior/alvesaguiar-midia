// The plate of F7 (prototype): one DOM element (#plate), used for the hook and the ask. Moved by opacity only; a pure function of t.
import { ramp as getRamp } from './palette.js';
import { measure } from './text.js';
import { clamp } from './timing.js';

const MAXW = 884;
function fit(lines, pxMin) {
  for (let fs = 132; fs >= pxMin; fs -= 4) if (Math.max(...lines.map(l => measure('700 ' + fs + 'px P', l))) <= MAXW) return fs;
  throw new Error('plate lines do not fit at ' + pxMin + ' px: ' + lines.join(' / '));
}
export function createPlate({ hook, ask, tHookFadeStart, tHookOff, tAskOn, tEnd }) {
  const el = document.getElementById('plate'), hd = document.getElementById('hd'), endEl = document.getElementById('end');
  const cfg = [{ ...hook, id: 'hook' }, { ...ask, id: 'ask' }].map(c => ({ ...c, fs: fit(c.lines, c.pxMin), col: getRamp(c.ramp)[4] }));
  let shown = null;
  function fill(c) {
    if (shown === c.id) return; shown = c.id; el.textContent = '';
    for (const l of c.lines) {
      const d = document.createElement('div'), i = l.indexOf(c.hi);
      if (i >= 0) { d.appendChild(document.createTextNode(l.slice(0, i))); const s = document.createElement('span'); s.style.color = c.col; s.textContent = c.hi; d.appendChild(s); d.appendChild(document.createTextNode(l.slice(i + c.hi.length))) } else d.textContent = l;
      el.appendChild(d);
    }
    el.style.fontSize = c.fs + 'px';
  }
  function pose(t) {
    let c = null, k = 0;
    if (t < tHookOff) { c = cfg[0]; k = 1 - clamp((t - tHookFadeStart) / (tHookOff - tHookFadeStart)) }
    else if (t >= tAskOn) { c = cfg[1]; k = clamp((t - tAskOn) / .14) * (1 - clamp((t - tEnd) / .2)) }
    if (!c || k < .002) { el.style.opacity = 0; el.style.display = 'none'; hd.style.visibility = 'visible'; return }
    fill(c); el.style.display = 'block'; el.style.opacity = k; hd.style.visibility = 'hidden';
  }
  const TEXT_OFF = new URLSearchParams(location.search).get('notext') === '1';
  function rects() {
    const cs = getComputedStyle(el), out = [];
    if (cs.display === 'none' || +cs.opacity < .05 || +endEl.style.opacity >= .99) return out;
    for (const d of el.children) {
      const rg = document.createRange(); rg.selectNodeContents(d); const q = rg.getBoundingClientRect(); if (q.width < 1) continue;
      const o = { src: 'dom', comp: 'plate', text: d.textContent.slice(0, 40), x0: q.left, y0: q.top, x1: q.right, y1: q.bottom, px: parseFloat(getComputedStyle(d).fontSize) };
      out.push(TEXT_OFF ? { ...o, off: true } : o);
    }
    return out;
  }
  return { pose, rects, cfg, hdHidden: () => hd.style.visibility === 'hidden' };
}
