// The room behind him: wall, photographs, curtain, armchair and lace cloth.
import * as THREE from 'three';
import { rng, mix } from './sdf.js';
import * as M from './model.js';
/* frames: chosen on the focus plane, pushed to the wall */
const K = 25 / 19, wx = x => x * K, wy = y => 1.3 + (y - 1.3) * K;
const frames = [{ x: -2.78, y: 3.55, w: 1.30, h: 2.15, k: 1 }, { x: -0.72, y: 4.75, w: 1.95, h: 2.05, k: 2 }, { x: 1.35, y: 4.10, w: 1.28, h: 1.80, k: 3 }, { x: -1.35, y: 2.55, w: 1.15, h: 1.55, k: 1 }].map(f => ({ x: wx(f.x), y: wy(f.y), w: f.w * K, h: f.h * K, k: f.k }));
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, flip = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
function wallTex() {
  const [c, g] = cv(1024, 1024), R = rng(3); const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#4a453d'); gr.addColorStop(0.45, '#5f594e'); gr.addColorStop(0.75, '#776e5e'); gr.addColorStop(1, '#8f826d'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.filter = 'blur(26px)'; for (let i = 0; i < 90; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,240,210,.045)' : 'rgba(20,15,10,.06)'; g.beginPath(); g.ellipse(R() * 1024, R() * 1024, 30 + R() * 90, 20 + R() * 60, R() * 3, 0, 7); g.fill(); }
  g.filter = 'blur(11px)'; g.fillStyle = 'rgba(14,9,5,.62)'; for (const f of frames) { const X = (f.x + 8) / 16 * 1024, Y = (1 - (f.y - 1.3 + 8) / 16) * 1024, w = f.w * 64, h = f.h * 64; g.fillRect(X - w / 2 - 15, Y - h / 2 + 8, w + 6, h + 10); }
  return tex(c);
}
function picTex(k, asp) {
  const w = 384, h = Math.round(w / asp), [c, g] = cv(w, h); g.fillStyle = '#85795f'; g.fillRect(0, 0, w, h);
  const m = 46, G = g.createLinearGradient(0, m, 0, h); G.addColorStop(0, '#594c3b'); G.addColorStop(1, '#352b20'); g.fillStyle = G; g.fillRect(m, m, w - 2 * m, h - 2 * m);
  g.save(); g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); g.clip(); g.filter = 'blur(5px)';
  const person = (x, y, s, coat, light, hat) => {
    const E = (a, b, c, d, r = 0) => { g.beginPath(); g.ellipse(x + a * s, y + b * s, c * s, d * s, r, 0, 7); g.fill(); }, woman = coat[1] > '9';
    g.fillStyle = woman ? '#3b2d20' : '#241a12'; E(0, -0.14, woman ? 0.72 : 0.60, woman ? 0.78 : 0.70);                       // hair behind the face
    g.fillStyle = '#b79f7e'; g.fillRect(x - s * 0.2, y + s * 0.4, s * 0.4, s * 0.7);
    g.fillStyle = coat; g.beginPath(); g.moveTo(x - s * 0.3, y + s * 0.92); g.bezierCurveTo(x - s * 1.35, y + s * 1.1, x - s * 1.2, y + s * 2, x - s * 1.25, y + s * 4.2); g.lineTo(x - s * (woman ? 1.5 : 0.95), y + s * 9); g.lineTo(x + s * (woman ? 1.5 : 0.95), y + s * 9); g.lineTo(x + s * 1.25, y + s * 4.2); g.bezierCurveTo(x + s * 1.2, y + s * 2, x + s * 1.35, y + s * 1.1, x + s * 0.3, y + s * 0.92); g.fill();
    g.fillStyle = light; g.beginPath(); g.moveTo(x - s * 0.32, y + s * 0.9); g.lineTo(x + s * 0.32, y + s * 0.9); g.lineTo(x, y + s * (woman ? 1.5 : 2.3)); g.fill();
    g.strokeStyle = 'rgba(20,12,6,.35)'; g.lineWidth = s * 0.12; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x + q * s * 0.85, y + s * 1.9); g.lineTo(x + q * s * 0.8, y + s * 4); g.stroke(); }
    g.fillStyle = '#cbb594'; E(0, 0.06, 0.47, 0.60); g.fillStyle = 'rgba(70,48,30,.35)'; E(0.22, 0.1, 0.24, 0.5);
    g.fillStyle = 'rgba(45,30,20,.75)'; E(-0.18, 0, 0.09, 0.06); E(0.18, 0, 0.09, 0.06); E(0, 0.36, 0.14, 0.04);
    if (hat) { g.fillStyle = '#1f1710'; E(0, -0.42, 0.95, 0.15); g.fillRect(x - s * 0.5, y - s * 1.0, s, s * 0.58); } };
  const s = w * 0.125; if (k === 1) { person(w * 0.37, h * 0.36, s, '#9b8c70', '#b9ab8e'); person(w * 0.63, h * 0.33, s * 1.05, '#3a2e23', '#d8c9ab'); } else if (k === 2) { person(w * 0.38, h * 0.42, s, '#a39478', '#c2b497'); person(w * 0.62, h * 0.37, s * 1.1, '#2d241b', '#dccdb0'); } else { person(w * 0.40, h * 0.34, s * 1.1, '#2d241b', '#d8c9ab', 1); person(w * 0.64, h * 0.42, s * 0.95, '#8d7d62', '#b9ab8e'); }
  g.filter = 'none'; g.fillStyle = 'rgba(92,72,46,.46)'; g.fillRect(0, 0, w, h); g.restore(); return tex(c);
}
function laceTex() {          // dense crochet: a cloth of stitched columns with punched rows of holes and a scalloped hem
  const w = 1560, h = 904, [c, g] = cv(w, h), R = rng(9), m = 62; g.clearRect(0, 0, w, h); g.fillStyle = '#fff';
  g.fillRect(m, 0, w - 2 * m, h - m); const sc = []; for (let x = m + 45; x < w - m; x += 90) sc.push([x, h - m, 0]); for (let y = 40; y < h - m; y += 90) sc.push([m, y, 1], [w - m, y, 2]);
  for (const [x, y] of sc) { g.beginPath(); g.arc(x, y, 47, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-atop';
  for (let x = 0; x < w; x += 13) { const G = g.createLinearGradient(x, 0, x + 13, 0); G.addColorStop(0, 'rgba(60,45,28,.55)'); G.addColorStop(0.3, 'rgba(60,45,28,0)'); G.addColorStop(0.7, 'rgba(60,45,28,0)'); G.addColorStop(1, 'rgba(60,45,28,.55)'); g.fillStyle = G; g.fillRect(x, 0, 13, h); }
  for (let y = 0; y < h; y += 11) for (let x = 0; x < w; x += 13) { g.fillStyle = `rgba(60,45,28,${0.12 + 0.30 * R()})`; g.fillRect(x + 2, y + ((x / 13) & 1) * 5, 9, 2.5); }
  const holes = [], H = (x, y, a, b, r = 0) => holes.push([x, y, a, b, r]);
  const line = (x0, y0, x1, y1, st, a, b, r) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / st); for (let i = 0; i <= n; i++) H(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, a, b, r); };
  for (const x of [118, 172, w - 118, w - 172]) line(x, 20, x, h - 130, 40, 11, 16);
  line(226, h - 128, w - 226, h - 128, 40, 15, 10);
  const cx = [390, 780, 1170], cy = 330;
  for (const x of cx) for (const [s, a, b] of [[1, 11, 17], [0.70, 9, 13], [0.36, 10, 15]]) { const X = 178 * s, Y = 262 * s, r = Math.atan2(X, Y); line(x, cy - Y, x + X, cy, 41, a, b, -r); line(x + X, cy, x, cy + Y, 41, a, b, r); line(x, cy + Y, x - X, cy, 41, a, b, -r); line(x - X, cy, x, cy - Y, 41, a, b, r); }
  for (const x of cx) { for (const [a, b] of [[0, 0]]) H(x + a, cy + b, 13, 13); }
  for (const x of [195 + 0, 585, 975, 1365]) for (const y of [40, 620]) for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) if (Math.abs(i) + j < 3) H(x + i * 42, y + (y < 300 ? j : -j) * 46, 10, 13);
  for (const [x, y, k] of sc) for (let i = 0; i < 4; i++) { const a = (k === 1 ? Math.PI / 2 : k === 2 ? -Math.PI / 2 : 0) + Math.PI * (i + 0.5) / 4; H(x + Math.cos(a) * 26, y + Math.sin(a) * 26, 8.5, 9, a); }
  g.filter = 'blur(4px)'; g.fillStyle = 'rgba(50,35,20,.30)'; for (const [x, y, a, b, r] of holes) { g.beginPath(); g.ellipse(x, y, a + 5, b + 5, r, 0, 7); g.fill(); } g.filter = 'none';
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (const [x, y, a, b, r] of holes) { g.beginPath(); g.ellipse(x + R() * 2 - 1, y + R() * 2 - 1, a, b, r, 0, 7); g.fill(); }
  return tex(c, false);
}
export function createRoom(add) {
  const room = new THREE.Group();
  add(room, M.mesh(M.chair, [-3.9, -8.0, -2.5], [3.9, 1.5, 2.4], 0.045), 'CLOTH CHAIR', { c: [0.262, 0.236, 0.192], s: 200, k: 0.0013, r: 0.9 });
  add(room, M.laceGeo(), 'LACE FLIP USEUV', { c: [0.82, 0.71, 0.53], tex: laceTex() });
  const wall = add(room, new THREE.PlaneGeometry(16, 16), 'WALL USEUV', { tex: wallTex(), nocast: 1 }); wall.position.set(0, 1.3, -5);
  for (const f of frames) {
    const g = new THREE.Group(); g.position.set(f.x, f.y, -4.9); room.add(g); const o = { c: [0.034, 0.017, 0.007], r: 0.55, nocast: 1 }, b = 0.13;
    const s = new THREE.Shape(); s.moveTo(-f.w / 2, -f.h / 2); s.lineTo(f.w / 2, -f.h / 2); s.lineTo(f.w / 2, f.h / 2); s.lineTo(-f.w / 2, f.h / 2); s.closePath();
    const p = new THREE.Path(), a = f.w / 2 - b, c = f.h / 2 - b; p.moveTo(-a, -c); p.lineTo(-a, c); p.lineTo(a, c); p.lineTo(a, -c); p.closePath(); s.holes.push(p);
    add(g, new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 5 }), '', o);
    add(g, new THREE.PlaneGeometry(f.w - 2 * b + 0.05, f.h - 2 * b + 0.05), 'PIC USEUV', { tex: picTex(f.k, (f.w - 2 * b) / (f.h - 2 * b)), nocast: 1 }).position.z = 0.03;
  }
  // floor, side table with a lace doily, and the edge of a lamp
  const fl = add(room, new THREE.PlaneGeometry(40, 14), '', { c: [0.050, 0.028, 0.015], r: 0.6, nocast: 1 }); fl.rotation.x = -Math.PI / 2; fl.position.set(0, -8.7, 1.9);
  const low = add(room, new THREE.PlaneGeometry(40, 6), '', { c: [0.10, 0.085, 0.068], r: 0.9, nocast: 1 }); low.position.set(0, -9.0, -5.02);
  const bx = (w, h, d, x, y, z, c, s = 0.04) => { const m = add(room, M.mesh((a, b, e) => M.rboxf(a, b, e, w / 2, h / 2, d / 2, s), [-w / 2 - 0.1, -h / 2 - 0.1, -d / 2 - 0.1], [w / 2 + 0.1, h / 2 + 0.1, d / 2 + 0.1], 0.05), '', { c, r: 0.38 }); m.position.set(x, y, z); return m; };
  const WOOD = [0.105, 0.045, 0.020]; bx(2.8, 0.18, 2.2, 4.32, -3.02, -1.7, WOOD, 0.06); bx(2.4, 0.75, 1.9, 4.35, -3.5, -1.75, [0.070, 0.030, 0.014]); bx(0.24, 5.2, 0.24, 3.25, -6.2, -0.95, [0.070, 0.030, 0.014]);
  add(room, M.doilyGeo(3.42, 5.4, -2.905, -2.6, -0.565, 0.62), 'LACE FLIP USEUV', { c: [0.86, 0.76, 0.60], tex: laceTex() });
  add(room, M.doilyGeo(3.47, 5.4, -2.925, -2.6, -0.60, 0.46), 'FLIP', { c: [0.46, 0.38, 0.27], r: 0.9 });          // its plain lining
  const sh = add(room, new THREE.LatheGeometry([[0.40, 0.55], [0.62, -0.42]].map(p => new THREE.Vector2(...p)), 48), 'FLIP', { c: [1.1, 0.82, 0.50], r: 0.9, nocast: 1 }); sh.position.set(4.66, 0.25, -1.7);
  add(room, M.curtainGeo(2.75, 7.0, -4.3, 7.5, 0.10, 1.3), 'CURTAIN FLIP USEUV', { c: [1.0, 0.88, 0.70], g: [3.2, 5.0], nocast: 1 });
  return room;
}
