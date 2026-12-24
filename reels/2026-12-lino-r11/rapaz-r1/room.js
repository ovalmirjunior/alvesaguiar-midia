// Behind the young man: the wall, the photographs and the curtain of the room of Seu Lino, out of focus.
import * as THREE from 'three';
import { rng } from './sdf.js';
import * as M from './model.js';
const frames = [{ x: -1.96, y: 4.25, w: 1.45, h: 1.90, k: 2 }, { x: -2.95, y: 1.90, w: 1.15, h: 1.45, k: 1 }, { x: 0.45, y: 5.05, w: 1.30, h: 1.60, k: 3 }];      // none of them touches the outline of the head in the film view
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, flip = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
function wallTex() {          // plaster: darker at the left, warm where the window reaches it, with one soft beam across
  const [c, g] = cv(1024, 1024), R = rng(3), G = g.createLinearGradient(0, 0, 1024, 0); G.addColorStop(0.32, '#3a3935'); G.addColorStop(0.44, '#45443d'); G.addColorStop(0.53, '#4c4a41'); G.addColorStop(0.590, '#625a4a'); G.addColorStop(0.68, '#8f7f60'); g.fillStyle = G; g.fillRect(0, 0, 1024, 1024);
  g.filter = 'blur(26px)'; for (let i = 0; i < 90; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,240,210,.045)' : 'rgba(20,15,10,.06)'; g.beginPath(); g.ellipse(R() * 1024, R() * 1024, 30 + R() * 90, 20 + R() * 60, R() * 3, 0, 7); g.fill(); }
  g.filter = 'blur(20px)'; g.fillStyle = 'rgba(255,222,165,.07)'; g.beginPath(); g.moveTo(640, 150); g.lineTo(300, 560); g.lineTo(300, 760); g.lineTo(640, 390); g.fill();
  g.filter = 'blur(11px)'; g.fillStyle = 'rgba(14,9,5,.60)'; for (const f of frames) { const X = (f.x + 8) / 16 * 1024, Y = (1 - (f.y - 1.3 + 8) / 16) * 1024, w = f.w * 64, h = f.h * 64; g.fillRect(X - w / 2 - 15, Y - h / 2 + 8, w + 6, h + 10); }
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
function clothTex() {          // the curtain in the light of the window: its near edge is in the shade, so it does not fight with the face
  const [c, g] = cv(1024, 8), G = g.createLinearGradient(0, 0, 1024, 0); G.addColorStop(0, '#6d5a46'); G.addColorStop(0.030, '#b89a78'); G.addColorStop(0.069, '#f0d0ab'); G.addColorStop(0.20, '#f6dcbc'); g.fillStyle = G; g.fillRect(0, 0, 1024, 8); return tex(c);
}
export function createRoom(add) {
  const room = new THREE.Group(), wall = add(room, new THREE.PlaneGeometry(16, 16), 'WALL USEUV', { tex: wallTex(), nocast: 1 }); wall.position.set(0, 1.3, -5);
  for (const f of frames) {
    const g = new THREE.Group(); g.position.set(f.x, f.y, -4.9); room.add(g); const o = { c: [0.040, 0.019, 0.008], r: 0.75, nocast: 1 }, b = 0.13;
    const s = new THREE.Shape(); s.moveTo(-f.w / 2, -f.h / 2); s.lineTo(f.w / 2, -f.h / 2); s.lineTo(f.w / 2, f.h / 2); s.lineTo(-f.w / 2, f.h / 2); s.closePath();
    const p = new THREE.Path(), a = f.w / 2 - b, c = f.h / 2 - b; p.moveTo(-a, -c); p.lineTo(-a, c); p.lineTo(a, c); p.lineTo(a, -c); p.closePath(); s.holes.push(p);
    add(g, new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 5 }), '', o);
    add(g, new THREE.PlaneGeometry(f.w - 2 * b + 0.05, f.h - 2 * b + 0.05), 'PIC USEUV', { tex: picTex(f.k, (f.w - 2 * b) / (f.h - 2 * b)), nocast: 1 }).position.z = 0.03;
  }
  add(room, M.curtainGeo(1.25, 6.5, -4.3, 13, 0.080, 0.4), 'WALL FLIP USEUV', { tex: clothTex(), nocast: 1 });
  return room;
}
// the wall under the window: the camera does not see it, but it holds the low window light off his neck and shoulder, so the jaw stands out and the face is the brightest place. It belongs to the light of his face: every set needs it
export function createSill(add) {
  const g = new THREE.Group(), sill = add(g, new THREE.PlaneGeometry(4.6, 4), '', { m: { colorWrite: false, depthWrite: false } }); sill.rotation.y = Math.PI / 2; sill.position.set(2.0, -0.25, -0.75); return g;
}
