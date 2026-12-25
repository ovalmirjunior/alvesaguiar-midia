// The folded form in his hand, in the place of the phone of R11: the same box (width, height, depth), so the approved grip holds it. One sheet folded twice, as a letter: three layers that open a little at the top, where no finger lies. y goes up along the paper, -z is the side toward the lens.
import * as THREE from 'three';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };      // drawn by the processor: the graphics chip draws letters a little differently from one page load to the next (1 of 255 in a few points)
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
function print(w, h) {      // the first page of the form: its name, a few grey lines, two rows of boxes, a line for the signature. No shop, no name, no amount
  const K = 1000, W = Math.round(w * K), H = Math.round(h * K), [c, g] = cv(W, H); g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H);
  const m = W * 0.10, L = (y, a, b, k = 7, col = '#a9a9a6') => { g.fillStyle = col; g.fillRect(m + a * (W - 2 * m), y * H, (b - a) * (W - 2 * m), k); };
  g.fillStyle = '#1d2024'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '700 100px "DIN Condensed"'; const s = 100 * W * 0.88 / g.measureText('CREDIÁRIO').width; g.font = `700 ${s}px "DIN Condensed"`; g.save(); g.translate(W * 0.06, H * 0.150); g.scale(1, 1.30); g.fillText('CREDIARIO', 0, 0); { const x = g.measureText('CREDI').width, w = g.measureText('A').width, c = g.measureText('H').actualBoundingBoxAscent; g.beginPath(); g.moveTo(x + w * 0.52, -c * 1.05); g.lineTo(x + w * 0.80, -c * 1.05); g.lineTo(x + w * 1.08, -c * 1.25); g.lineTo(x + w * 0.74, -c * 1.25); g.fill(); } g.restore();      // the accent by hand, close to its A and a little to the right: the paper leans, and the one of the font stood over the I
  L(0.172, 0, 1, 9, '#6d7278'); for (const [y, b] of [[0.215, 1], [0.262, 0.72]]) L(y, 0, b, 14, '#b9b9b4');
  g.strokeStyle = '#a9a9a6'; g.lineWidth = 6; for (const y of [0.325, 0.405]) for (const [a, b] of [[0, 0.60], [0.66, 1]]) g.strokeRect(m + a * (W - 2 * m), y * H, (b - a) * (W - 2 * m), H * 0.052);
  for (const [y, b] of [[0.515, 1], [0.562, 0.92], [0.609, 1], [0.656, 0.60]]) L(y, 0, b, 14, '#b9b9b4'); L(0.80, 0.30, 1, 8, '#6d7278');
  return tex(c);
}
function blank() { const [c, g] = cv(16, 16); g.fillStyle = '#f3efe5'; g.fillRect(0, 0, 16, 16); return tex(c); }
export function addPaper(add, ph, [w, h, d]) {
  const T = 0.007, b = h / 2, front = print(w, h), plain = blank();
  // a layer: a thin sheet; f(y, x) its place in depth
  const sheet = (y0, y1, x0, x1, f, t) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, T, 8, 40, 1); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + f(P.getY(i), P.getX(i))); g.computeVertexNormals(); add(ph, g, 'USEUV PAPER', { tex: t }); };
  const u = y => Math.max(0, (y - 0.10) / (b - 0.10)), z0 = -d / 2 + T / 2, z1 = d / 2 - T / 2;
  sheet(-b, b, -w / 2, w / 2, (y, x) => z0 - 0.050 * u(y) ** 2 - 0.016 * u(y) * Math.cos(3.1 * x / w), front);      // the page toward the lens leans out at its free upper end
  sheet(-b, b - 0.030, -w / 2 + 0.006, w / 2 + 0.010, y => -0.004 + 0.020 * u(y) ** 2, plain);
  sheet(-b, b + 0.018, -w / 2 + 0.002, w / 2 + 0.004, y => z1 + 0.055 * u(y) ** 2, plain);
  { const g = new THREE.CylinderGeometry(d / 2, d / 2, w, 14, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateX(Math.PI); g.scale(1, 0.55, 1); g.translate(0, -b, 0); add(ph, g, 'USEUV PAPER', { tex: plain }); }      // the fold at the lower edge
}
