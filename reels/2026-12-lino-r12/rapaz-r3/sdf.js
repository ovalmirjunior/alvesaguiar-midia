// SDF helpers and a sparse surface-nets mesher with Newton projection (smooth organic meshes).
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
export const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
export const len2 = (x, y) => Math.sqrt(x * x + y * y);
export const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
  const k0 = Math.sqrt(a * a + b * b + c * c);
  const d = a / rx, e = b / ry, f = c / rz, k1 = Math.sqrt(d * d + e * e + f * f);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
// superellipsoid: p = 2 is an ellipsoid, more gives flatter sides and a rounder corner (a brain case is not a ball)
export function sell(x, y, z, cx, cy, cz, rx, ry, rz, p) {
  const a = Math.abs(x - cx) / rx, b = Math.abs(y - cy) / ry, c = Math.abs(z - cz) / rz, s = Math.pow(a, p) + Math.pow(b, p) + Math.pow(c, p);
  if (s < 1e-6) return -Math.min(rx, ry, rz);
  const k = Math.pow(s, 1 / p), g = Math.pow(k, 1 - p), u = Math.pow(a, p - 1) / rx * g, v = Math.pow(b, p - 1) / ry * g, w = Math.pow(c, p - 1) / rz * g;
  return (k - 1) / Math.max(Math.sqrt(u * u + v * v + w * w), 0.25);
}
export function cone(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  const qx = px - dx * h, qy = py - dy * h, qz = pz - dz * h;
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * h);
}
export function rbox(x, y, z, cx, cy, cz, hx, hy, hz, r) {
  const a = Math.abs(x - cx) - hx, b = Math.abs(y - cy) - hy, c = Math.abs(z - cz) - hz;
  const A = Math.max(a, 0), B = Math.max(b, 0), C = Math.max(c, 0);
  return Math.sqrt(A * A + B * B + C * C) + Math.min(Math.max(a, b, c), 0) - r;
}
export function seg2(x, y, ax, ay, bx, by) {
  const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay;
  const h = clamp((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
  return len2(px - dx * h, py - dy * h);
}
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function grad(f, x, y, z, e, o) {
  o[0] = f(x + e, y, z) - f(x - e, y, z); o[1] = f(x, y + e, z) - f(x, y - e, z); o[2] = f(x, y, z + e) - f(x, y, z - e);
  const l = len3(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return l / (2 * e);
}
export function project(f, p, iso = 0, n = 5) {
  const g = [0, 0, 0];
  for (let i = 0; i < n; i++) { const m = grad(f, p[0], p[1], p[2], 0.004, g), d = (f(p[0], p[1], p[2]) - iso) / Math.max(m, 0.4); p[0] -= g[0] * d; p[1] -= g[1] * d; p[2] -= g[2] * d; }
  return g;
}

export function polygonise(f, mn, mx, h, safety = 1.7) {
  const B = 4, nb = [0, 1, 2].map(i => Math.ceil((mx[i] - mn[i]) / (h * B)));
  const nx = nb[0] * B, ny = nb[1] * B, nz = nb[2] * B, sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const vals = new Float32Array(sx * sy * sz).fill(1e3), blocks = [];
  const hd = h * B * 0.5, R = hd * 1.7321 * safety + h;
  for (let c = 0; c < nb[2]; c++) for (let b = 0; b < nb[1]; b++) for (let a = 0; a < nb[0]; a++) {
    const d = f(mn[0] + (a * B) * h + hd, mn[1] + (b * B) * h + hd, mn[2] + (c * B) * h + hd);
    if (Math.abs(d) > R) continue;
    blocks.push(a, b, c);
    for (let k = c * B; k <= c * B + B; k++) for (let j = b * B; j <= b * B + B; j++) for (let i = a * B; i <= a * B + B; i++) {
      const q = i + sx * (j + sy * k); if (vals[q] === 1e3) vals[q] = f(mn[0] + i * h, mn[1] + j * h, mn[2] + k * h);
    }
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  const each = cb => { for (let q = 0; q < blocks.length; q += 3) for (let k = blocks[q + 2] * B; k < blocks[q + 2] * B + B; k++) for (let j = blocks[q + 1] * B; j < blocks[q + 1] * B + B; j++) for (let i = blocks[q] * B; i < blocks[q] * B + B; i++) cb(i, j, k); };
  each((i, j, k) => {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = vals[(i + (c & 1)) + sx * ((j + ((c >> 1) & 1)) + sy * (k + (c >> 2)))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) return;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    cell[i + nx * (j + ny * k)] = pos.length / 3; pos.push(mn[0] + (i + x / n) * h, mn[1] + (j + y / n) * h, mn[2] + (k + z / n) * h);
  });
  each((i, j, k) => {
    const s0 = vals[i + sx * (j + sy * k)] < 0, c = (a, b, d) => (a < 0 || b < 0 || d < 0) ? -1 : cell[a + nx * (b + ny * d)];
    const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; flip ? idx.push(a, d, b, a, e, d) : idx.push(a, b, d, a, d, e); };
    if (s0 !== (vals[i + 1 + sx * (j + sy * k)] < 0)) quad(c(i, j, k), c(i, j - 1, k), c(i, j - 1, k - 1), c(i, j, k - 1), s0);
    if (s0 !== (vals[i + sx * (j + 1 + sy * k)] < 0)) quad(c(i, j, k), c(i, j, k - 1), c(i - 1, j, k - 1), c(i - 1, j, k), s0);
    if (s0 !== (vals[i + sx * (j + sy * (k + 1))] < 0)) quad(c(i, j, k), c(i - 1, j, k), c(i - 1, j - 1, k), c(i, j - 1, k), s0);
  });
  const P = new Float32Array(pos), N = new Float32Array(pos.length), g = [0, 0, 0], e = h * 0.45;
  for (let q = 0; q < P.length; q += 3) {
    for (let s = 0; s < 2; s++) {
      const m = grad(f, P[q], P[q + 1], P[q + 2], e, g), d = clamp(f(P[q], P[q + 1], P[q + 2]) / Math.max(m, 0.5), -h * 0.6, h * 0.6);
      P[q] -= g[0] * d; P[q + 1] -= g[1] * d; P[q + 2] -= g[2] * d;
    }
    grad(f, P[q], P[q + 1], P[q + 2], e, g); N[q] = g[0]; N[q + 1] = g[1]; N[q + 2] = g[2];
  }
  return { P, N, I: new Uint32Array(idx) };
}
