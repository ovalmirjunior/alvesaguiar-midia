// Open gift box: a rigid box wrapped in plain paper, the lid leaning on it, crumpled tissue paper and a loose satin ribbon. No text.
// The shapes are triangle meshes made here from a seed, put in a bounding tree and traced in the shader.
import * as THREE from 'three';
import { fnum, rng } from 'kit3/core/timing.js';

const lin = a => `vec3(${a.map(fnum).join(',')})`;
const M = { OUT: 14, IN: 15, TISSUE: 16, RIBBON: 18 };          // material numbers
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- seeded noise
const h2 = (i, j, s) => { let t = Math.imul(i ^ 0x9E37, 374761393) + Math.imul(j ^ 0x51ED, 668265263) + Math.imul(s, 1274126177) | 0; t = Math.imul(t ^ t >>> 13, 1274126177); t = Math.imul(t ^ t >>> 15, 0x5bd1e995); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
// squared distance to the nearest of random points, 0..about 1: gentle bowls that meet in sharp straight creases, as in crumpled paper
const cell = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let m = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = i + a, v = j + b, dx = u + h2(u, v, s) - x, dy = v + h2(u, v, s + 71) - y; m = Math.min(m, dx * dx + dy * dy + .25 * h2(u, v, s + 137)); } return m; };
const crease = (x, y, s, size) => cell(x / size, y / size, s) - cell(x / size + 17.3, y / size - 9.1, s + 5);      // ridges minus valleys
// random heights on a turned triangle lattice, straight between them: flat facets with sharp folds, -.5..5
const facet = (x, y, s, size) => { const a = s * 1.93, c = Math.cos(a) / size, q = Math.sin(a) / size, u0 = c * x - q * y + 40.7, v0 = q * x + c * y + 23.1, k = (u0 + v0) * .366, i = Math.floor(u0 + k), j = Math.floor(v0 + k), f = u0 + k - i, g = v0 + k - j, A = h2(i, j, s), B = h2(i + 1, j + 1, s), C = f > g ? h2(i + 1, j, s) : h2(i, j + 1, s);
  return (f > g ? A + (C - A) * f + (B - C) * g : A + (C - A) * g + (B - C) * f) - .5; };

// ---- meshes. each grid shares its vertices, so the normals run smooth over it
function maker() {
  const P = [], N = [], UV = [], F = [], Mt = [];
  // rows x cols points: at(i, j) => [x, y, z, u, v]; mat(i, j) gives the material of the quad
  function grid(rows, cols, at, mat, wrap = false) {
    const base = P.length, n = rows * cols;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const p = at(i, j); P.push([p[0], p[1], p[2]]); UV.push([p[3], p[4]]); N.push([0, 0, 0]); }
    const id = (i, j) => base + i * cols + (wrap ? j % cols : j);
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j < (wrap ? cols : cols - 1); j++) {
      const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j + 1), d = id(i + 1, j), m = mat(i, j), flip = (i + j) & 1;
      for (const t of flip ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
        const e1 = add(P[t[1]], P[t[0]], -1), e2 = add(P[t[2]], P[t[0]], -1), k = cross(e1, e2); if (Math.hypot(...k) < 1e-9) continue;
        F.push(t); Mt.push(m); for (const v of t) N[v] = add(N[v], k); } }
    for (let v = base; v < base + n; v++) N[v] = unit(N[v]);
  }
  return { P, N, UV, F, Mt, grid };
}

// tray with an open top: half size H, corner radius rc, wall th. place: local point => box point. bow: how far each side bends, cm
function tray(mk, { H, rc, h, th, place, bow, top = 0 }) {
  const r = .055, prof = [], arc = (ci, cy, a0, a1, rr, k = 4) => { for (let q = 0; q <= k; q++) { const a = a0 + (a1 - a0) * q / k; prof.push([ci - rr * Math.cos(a), cy + rr * Math.sin(a)]); } };
  // the profile goes from the inner floor centre, over the rim, to the outer floor centre: [inset from the outer wall, height]
  for (const k of [H - .01, H * .72, H * .4, th + .5, th + .06]) prof.push([k, th]);
  for (const k of [.05, .5, .25 * h, .5 * h, .75 * h]) prof.push([th, th + k > h - .3 ? h - .3 : th + k]);
  prof.push([th, h - r - .06]); arc(th - r, h - r, Math.PI, Math.PI / 2, r); arc(r, h - r, Math.PI / 2, 0, r); prof.push([0, h - r - .06]);
  const rimEnd = prof.length;
  for (const k of [.75 * h, .5 * h, .25 * h, .5]) prof.push([0, k]);
  prof.push([0, r + .06]); arc(r, r, 0, -Math.PI / 2, r); for (const k of [r + .06, .5, H * .4, H * .72, H - .01]) prof.push([k, 0]);
  const nS = 22, nC = 4, ring = 4 * (nS + nC), dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const at = (i, j) => {
    const [ins, y] = prof[i], a = H - ins, c = Math.min(a, Math.max(rc - ins, .02)), side = Math.floor(j / (nS + nC)), k = j % (nS + nC), n = dirs[side], t = [n[1], -n[0]];
    let u, w;                                                    // along the side, and out of it
    if (k < nS) { const q = -Math.cos(Math.PI * k / (nS - 1)); u = (.55 * q + .45 * (-1 + 2 * k / (nS - 1))) * (a - c); w = a; }
    else { const f = (k - nS + 1) / (nC + 1) * Math.PI / 2; u = a - c + c * Math.sin(f); w = a - c + c * Math.cos(f); }
    const near = 1 - (u / H) ** 2, off = k < nS ? bow[side] * near * Math.sin(cl(y / h, 0, 1) * Math.PI / 2) * sm(H * .5, H, a) : 0;
    const q = [n[0] * (w + off) + t[0] * u, y + top * (1 - (a / H) ** 2) * (y < h * .5 ? 1 : 0) + .02 * Math.sin(u * .55 + side * 2) * sm(h * .8, h, y), n[1] * (w + off) + t[1] * u], p = place(q);
    if ((i < rimEnd && ins > th + .01) || (i > rimEnd && ins > r + .01)) return [...p, 200 + q[0], q[2]];      // a plate: the place on it
    return [...p, side * 20 + u, i < rimEnd - 6 ? 100 + (h - y) : h - y];      // a wall. u: side and place along it. v: depth under the rim, 100+ inside
  };
  const cols = ring; mk.grid(prof.length, cols, at, i => i < rimEnd - 9 ? M.IN : M.OUT, true);
}

// one sheet of tissue paper pushed into the box: flat in the middle, up along the walls, out over the rim
function tissue(mk, { hi, rim, H, L, psi, floor, seed, n, amp = 1, lean = [0, 0], spread = 5, keep }) {
  const cs = Math.cos(psi), sn = Math.sin(psi);
  mk.grid(n, n, (i, j) => {
    const a = (2 * i / (n - 1) - 1) * L, b = (2 * j / (n - 1) - 1) * L, free = sm(0, 1.6, L - Math.max(Math.abs(a), Math.abs(b)));      // free: 0 on the cut edge, which stays a clean line
    const x0 = cs * a + sn * b, z0 = -sn * a + cs * b, rho = Math.hypot(x0, z0) + 1e-6, dx = x0 / rho, dz = z0 / rho;
    const edge = (hi - .25) / (Math.abs(dx) ** 5 + Math.abs(dz) ** 5) ** .2, soft = edge * (.80 + .12 * h2(1, 2, seed));
    const e = Math.max(rho - soft, 0), inn = Math.min(rho, soft), run = soft + (edge - soft) * (1 - Math.exp(-e / 1.1));
    let r = rho < soft ? inn : run, y = floor + 1.1 * e * sm(0, 2.2, e) + .55 * Math.min(e, 1.2) + .9 * Math.sin(dx * 2.1 + seed) * sm(1, 5, rho);
    const over = Math.max(y - rim - .15, 0), R = spread * (.62 + .9 * h2(Math.round(Math.atan2(dz, dx) * 1.2 + 9), 3, seed)), g = Math.min(over / R, 2.35);
    if (over > 0) { y = rim + .15 + R * Math.sin(g) + (over / R > 2.35 ? -(over - 2.35 * R) * .7 : 0); r += R * (1 - Math.cos(g)); }
    // pleats: the paper gathers where it turns up along the walls
    const th0 = Math.atan2(dz, dx), ph = th0 * 2.9 + 1.5 * Math.sin(th0 * 2 + seed) + .9 * Math.sin(th0 * 5 + seed * 1.7) + .05 * crease(a, b, seed + 400, 2.4), fold = Math.abs(ph - Math.floor(ph) - .5) * 2;
    r += (fold - .55) * .75 * sm(0, 3.2, e); y += (.5 - fold) * .35 * sm(0, 3, e);
    const up = sm(rim - 1, rim + 2.5, y), k = amp * (1 - .35 * up);
    const wx = a + .5 * crease(a, b, seed + 300, 2.2), wz = b + .5 * crease(a, b, seed + 310, 2.2);
    const c1 = s => facet(wx, wz, seed + s, 2.3) * 1.5 + facet(wx, wz, seed + s + 7, 1.15) * .72 * (.4 + .6 * free) + crease(a, b, seed + s + 11, 1.4) * .14 + facet(wx, wz, seed + s + 23, .60) * .34 * (.3 + .7 * free);
    const nx = c1(100) * k, ny = c1(200) * k * 1.1, nz = c1(300) * k;
    let x = dx * r + nx + lean[0] * up, z = dz * r + nz + lean[1] * up; y += ny * (1 - .5 * up);
    // the box keeps the paper in; over the rim it may pass outwards
    const mx = Math.max(Math.abs(x), Math.abs(z));
    if (y < rim + .10) { if (mx < H + .35 || over <= 0) { const q = hi - .05; x = cl(x, -q, q); z = cl(z, -q, q); } else if (mx < H + .06) y = rim + .10; }
    y = Math.max(y, .5); if (y > rim - .1) x = Math.max(x, keep(y));      // the lid stops the paper on its side
    return [x, y, z, a, b];
  }, () => M.TISSUE);
}

// satin ribbon along knots [x, y, z, nx, ny, nz] in box space; n is the side that starts on top
function ribbon(mk, knots, { width, seed, min = .02 }) {
  const pts = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i + 1 < knots.length; i++) { const k = [knots[Math.max(i - 1, 0)], knots[i], knots[i + 1], knots[Math.min(i + 2, knots.length - 1)]], m = Math.max(4, Math.ceil(Math.hypot(k[2][0] - k[1][0], k[2][1] - k[1][1], k[2][2] - k[1][2]) / .11));
    for (let q = 0; q < m; q++) pts.push([0, 1, 2, 3, 4, 5].map(a => cr(k[0][a], k[1][a], k[2][a], k[3][a], q / m))); }
  pts.push(knots[knots.length - 1].slice());
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const len = S[S.length - 1], frame = pts.map((p, i) => { const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)], T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); let N = p.slice(3); N = unit(add(N, T, -dot(N, T))); return { p, T, N, B: cross(T, N) }; });
  const eval1 = s => { s = cl(s, 0, len); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = frame[i - 1], b = frame[i], mix = (p, q) => p.map((v, m) => v + (q[m] - v) * k); return { p: mix(a.p, b.p), N: unit(mix(a.N, b.N)), B: unit(mix(a.B, b.B)), T: unit(mix(a.T, b.T)) }; };
  const rows = Math.ceil(len / .10), cols = 9;
  mk.grid(rows, cols, (i, j) => {
    const w = 2 * j / (cols - 1) - 1, end = len - .75 * (1 - Math.abs(w)), s = end * i / (rows - 1), f = eval1(s);      // swallow-tail cut at the free end
    const cup = .05 * w * w * (1 + .8 * Math.sin(s * .7 + seed)) + .035 * crease(s, w * .6, seed, 1.7), tw = .10 * Math.sin(s * .42 + seed * 1.3) * w;
    const q = add(add(f.p, f.B, w * width / 2), f.N, cup + tw); q[1] = Math.max(q[1], min + .012 * (1 - w * w));
    return [...q, w, s];
  }, () => M.RIBBON);
}

// ---- bounding tree: surface-area splits, at most 4 triangles in a leaf, two child boxes in each node
function tree({ P, N, UV, F, Mt }) {
  const n = F.length, ord = new Uint32Array(n), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), mid = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { ord[i] = i; for (let a = 0; a < 3; a++) { const v = F[i].map(q => P[q][a]); lo[i * 3 + a] = Math.min(...v) - 1e-4; hi[i * 3 + a] = Math.max(...v) + 1e-4; mid[i * 3 + a] = (lo[i * 3 + a] + hi[i * 3 + a]) / 2; } }
  const nodes = [], area = b => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; }, none = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  const grow = (b, i) => { for (let a = 0; a < 3; a++) { if (lo[i * 3 + a] < b[a]) b[a] = lo[i * 3 + a]; if (hi[i * 3 + a] > b[a + 3]) b[a + 3] = hi[i * 3 + a]; } }, join = (a, b) => [0, 1, 2].map(k => Math.min(a[k], b[k])).concat([3, 4, 5].map(k => Math.max(a[k], b[k])));
  const bound = (s, e) => { const b = none(); for (let i = s; i < e; i++) grow(b, ord[i]); return b; }, BIN = 14;
  function split(s, e) {
    let best = 1e18, ax = -1, cut = 0; const c0 = [1e9, 1e9, 1e9], c1 = [-1e9, -1e9, -1e9];
    for (let i = s; i < e; i++) for (let a = 0; a < 3; a++) { const v = mid[ord[i] * 3 + a]; if (v < c0[a]) c0[a] = v; if (v > c1[a]) c1[a] = v; }
    for (let a = 0; a < 3; a++) { const w = c1[a] - c0[a]; if (w < 1e-6) continue; const B = Array.from({ length: BIN }, none), C = new Uint32Array(BIN);
      for (let i = s; i < e; i++) { const k = Math.min(BIN - 1, (mid[ord[i] * 3 + a] - c0[a]) / w * BIN | 0); C[k]++; grow(B[k], ord[i]); }
      const R = []; let b = none(), c = 0; for (let k = BIN - 1; k > 0; k--) { b = join(b, B[k]); c += C[k]; R[k] = area(b) * c; } b = none(); c = 0;
      for (let k = 0; k < BIN - 1; k++) { b = join(b, B[k]); c += C[k]; const cost = area(b) * c + R[k + 1]; if (c > 0 && c < e - s && cost < best) { best = cost; ax = a; cut = c0[a] + w * (k + 1) / BIN; } } }
    if (ax < 0) return s + e >> 1;
    let i = s, j = e - 1; while (i <= j) { if (mid[ord[i] * 3 + ax] < cut) i++; else { const t = ord[i]; ord[i] = ord[j]; ord[j] = t; j--; } }
    return i > s && i < e ? i : s + e >> 1;
  }
  const build = (s, e) => { if (e - s <= 4) return -(s * 8 + (e - s)) - 1; const id = nodes.length; nodes.push(null); const m = split(s, e), a = bound(s, m), b = bound(m, e); nodes[id] = [a, build(s, m), b, build(m, e)]; return id; };
  const all = bound(0, n); build(0, n);
  const tex = (count, fill) => { const w = 2048, h = Math.ceil(count / w), f = new Float32Array(w * h * 4); fill(f); const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  const oct = v => { const s = Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) || 1; let x = v[0] / s, y = v[1] / s; if (v[2] < 0) { const q = x; x = (1 - Math.abs(y)) * (q >= 0 ? 1 : -1); y = (1 - Math.abs(q)) * (y >= 0 ? 1 : -1); } return [x, y]; };
  return {
    all, tris: n,
    gbN: tex(nodes.length * 4, f => nodes.forEach(([a, ra, b, rb], i) => f.set([a[0], a[1], a[2], ra, a[3], a[4], a[5], 0, b[0], b[1], b[2], rb, b[3], b[4], b[5], 0], i * 16))),
    gbT: tex(n * 3, f => { for (let i = 0; i < n; i++) { const t = F[ord[i]], v = P[t[0]], e1 = add(P[t[1]], v, -1), e2 = add(P[t[2]], v, -1); f.set([...v, Mt[ord[i]], ...e1, 0, ...e2, 0], i * 12); } }),
    gbA: tex(n * 3, f => { for (let i = 0; i < n; i++) F[ord[i]].forEach((v, k) => f.set([...oct(N[v]), ...UV[v]], i * 12 + k * 4)); }),
  };
}

// pos: [x, z] of the centre of the box on the table, cm. turn: degrees; the lid leans on the -x side, the ribbon falls over the +z side.
// size: outer half width and height, cm. paper, inside, tissueColor, satin: linear colours. seed: another crumple.
export function giftbox({ name = 'giftbox', pos = [0, 0], turn = 30, half = 5.3, height = 7.6, seed = 3,
  paper = [.50, .335, .195], inside = [.60, .47, .33], tissueColor = [.80, .775, .72], satin = [.300, .020, .022], ribbonKnots = null } = {}) {
  const a0 = turn * Math.PI / 180, ca = Math.cos(a0), sa = Math.sin(a0), th = .2;
  const out = p => [pos[0] + ca * p[0] + sa * p[2], p[1], pos[1] - sa * p[0] + ca * p[2]];
  let T = null;
  function build() {
    const mk = maker(), H = half, hB = height;
    tray(mk, { H, rc: .13, h: hB, th, place: q => q, bow: [.07, -.05, .06, .04] });
    // lid: the closed face rests on the rim of the box, the open side looks away from it
    const HL = H + .24, hL = 2.5, al = 17 * Math.PI / 180, x0 = -H - hB * Math.tan(al) - .03, roll = 1.6 * Math.PI / 180, C = [x0 + HL * Math.sin(al), HL * Math.cos(al) + HL * Math.sin(roll) * .96, -.9];
    tray(mk, { H: HL, rc: .13, h: hL, th, bow: [.05, .06, -.05, .04], top: .05, place: q => { const u = q[0] * Math.cos(roll) - q[2] * Math.sin(roll), z = q[0] * Math.sin(roll) + q[2] * Math.cos(roll); return [C[0] + Math.sin(al) * u - Math.cos(al) * q[1], C[1] + Math.cos(al) * u + Math.sin(al) * q[1], C[2] + z]; } });
    const hi = H - th, base = { hi, rim: hB, H, keep: y => x0 + y * Math.tan(al) + .22 };
    tissue(mk, { ...base, L: hi + 2.7, psi: .70, floor: hB - 4.4, seed: seed + 10, n: 150, spread: 2.5 });
    tissue(mk, { ...base, L: hi + 2.4, psi: .14, floor: hB - 3.7, seed: seed + 40, n: 144, spread: 3.2, lean: [.3, -.3] });
    ribbon(mk, ribbonKnots || defaultRibbon(H, hB, th), { width: 1.5, seed });
    mk.P.forEach((p, i) => { const q = out(p); mk.P[i] = q; const v = mk.N[i]; mk.N[i] = [ca * v[0] + sa * v[2], v[1], -sa * v[0] + ca * v[2]]; });
    return tree(mk);
  }
  return {
    kind: 'giftbox', name,
    async init() {
      T = build();
      const paperN = await new THREE.TextureLoader().loadAsync('/assets/textures/t1/paper_normal.png'); paperN.wrapS = paperN.wrapT = THREE.RepeatWrapping; paperN.colorSpace = THREE.NoColorSpace; paperN.minFilter = THREE.LinearMipmapLinearFilter; paperN.generateMipmaps = true;
      return { gbN: T.gbN, gbT: T.gbT, gbA: T.gbA, gbP: paperN };
    },
    get triangles() { return T && T.tris; },
    glsl: () => ({
      kind: 'giftbox',
      decl: `uniform sampler2D gbN, gbT, gbA, gbP;
const vec3 GB0=${lin(T.all.slice(0, 3))}, GB1=${lin(T.all.slice(3))};
int gbI=0; vec2 gbB=vec2(0.);      // last triangle hit and the place in it
`,
      funcs: `
bool gbBox(vec3 o,vec3 k,vec3 a,vec3 b,float tm,out float tn){ vec3 p=(a-o)*k,q=(b-o)*k,mn=min(p,q),mx=max(p,q); tn=max(max(mn.x,mn.y),max(mn.z,0.)); return tn<=min(min(mx.x,mx.y),min(mx.z,tm)); }
// nearest hit; with shade: the light that is left (tissue lets a part through), 0 at the first solid hit
float gbWalk(vec3 o,vec3 d,float tmax,bool shade,out float t,out vec3 n,out int m){
  t=tmax; m=0; n=vec3(0.,1.,0.); float T=1., x; vec3 k=1./(d+vec3(equal(d,vec3(0.)))*1e-7); if(!gbBox(o,k,GB0,GB1,tmax,x)) return T;
  int st[26]; int sp=0, cur=0;
  for(int it=0;it<420;it++){
    if(cur>=0){
      int b=cur*4, r=b>>11, c=b&2047; vec4 a0=texelFetch(gbN,ivec2(c,r),0),a1=texelFetch(gbN,ivec2(c+1,r),0),b0=texelFetch(gbN,ivec2(c+2,r),0),b1=texelFetch(gbN,ivec2(c+3,r),0);
      float ta,tb; bool ha=gbBox(o,k,a0.xyz,a1.xyz,t,ta), hb=gbBox(o,k,b0.xyz,b1.xyz,t,tb);
      if(ha&&hb){ bool w=tb<ta; if(sp<26) st[sp++]=int(w?a0.w:b0.w); cur=int(w?b0.w:a0.w); continue; }
      if(ha){ cur=int(a0.w); continue; } if(hb){ cur=int(b0.w); continue; }
    } else {
      int c=-cur-1, f=c>>3, e=f+(c&7);
      for(int i=f;i<e;i++){
        int b=i*3; vec4 v0=texelFetch(gbT,ivec2(b&2047,b>>11),0); vec3 e1=texelFetch(gbT,ivec2((b+1)&2047,(b+1)>>11),0).xyz,e2=texelFetch(gbT,ivec2((b+2)&2047,(b+2)>>11),0).xyz;
        vec3 p=cross(d,e2); float de=dot(e1,p); if(abs(de)<1e-9) continue; de=1./de; vec3 s=o-v0.xyz; float u=dot(s,p)*de; if(u<0.||u>1.) continue;
        vec3 q=cross(s,e1); float v=dot(d,q)*de; if(v<0.||u+v>1.) continue; float h=dot(e2,q)*de; if(h<1e-3||h>=t) continue;
        int mm=int(v0.w+.5);
        if(shade){ if(mm==${M.TISSUE}){ T*=.60; if(T<.05) return 0.; continue; } return 0.; }
        t=h; m=mm; n=normalize(cross(e1,e2)); gbI=i; gbB=vec2(u,v);
      }
    }
    if(sp==0) break; cur=st[--sp];
  }
  return T;
}
vec3 gbOct(vec2 e){ vec3 v=vec3(e,1.-abs(e.x)-abs(e.y)); if(v.z<0.) v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.); return normalize(v); }
void gbAt(out vec3 n,out vec2 uv){ int b=gbI*3; vec4 a0=texelFetch(gbA,ivec2(b&2047,b>>11),0),a1=texelFetch(gbA,ivec2((b+1)&2047,(b+1)>>11),0),a2=texelFetch(gbA,ivec2((b+2)&2047,(b+2)>>11),0);
  vec3 w=vec3(1.-gbB.x-gbB.y,gbB); n=normalize(gbOct(a0.xy)*w.x+gbOct(a1.xy)*w.y+gbOct(a2.xy)*w.z); uv=a0.zw*w.x+a1.zw*w.y+a2.zw*w.z; }
float gbH(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*91.7); }
float gbNs(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gbH(i),gbH(i+vec2(1,0)),f.x),mix(gbH(i+vec2(0,1)),gbH(i+vec2(1,1)),f.x),f.y); }
vec3 gbPn(vec2 q){ return textureLod(gbP,q,0.).rgb*2.-1.; }
`,
      trace: { slab: '  gbWalk(ro,rd,h.t,false,t,n,m); if(m>0){h.t=t;h.n=n;h.m=m;h.uv=vec2(0.);}\n' },
      shadow: { slab: '  if(T>0.) T*=gbWalk(ro,rd,tm,true,t,n,m);\n' },
      shade: [
        { order: 1.20, code: `if(h.m==${M.OUT}||h.m==${M.IN}){ vec3 sn; vec2 q; gbAt(sn,q); if(dot(sn,gn)<0.) sn=-sn; n=sn; bool in0=h.m==${M.IN};
      bool pl=q.x>100.; float side=pl?9.:floor((q.x+10.)/20.), u=pl?q.x-200.:q.x-side*20., vv=!pl&&q.y>90.?q.y-100.:q.y; vec2 w=vec2(u+side*7.3,vv+(in0?31.:0.));
      alb=in0?${lin(inside)}:${lin(paper)};
      if(diff==0){
        float fl=gbNs(w*vec2(1.1,1.4)), fi=gbNs(w*vec2(5.,42.))*.55+gbNs(w*vec2(40.,6.))*.45, sp=gbNs(w*27.+5.);
        alb*=(.90+.16*fl)*(.84+.32*fi); alb=mix(alb,alb*vec3(.55,.48,.42),smoothstep(.86,.96,sp)*.55); alb=mix(alb,vec3(.78,.62,.44),smoothstep(.88,.97,gbNs(w*vec2(9.,33.)+71.))*.35);      // fibres of the pulp
        float ed=in0||pl?1.:min(vv,min(1.,abs(${fnum(half)}-abs(u))));
        alb=mix(alb,min(alb*1.28+.03,vec3(.8)),smoothstep(.10,.02,ed)*(.35+.65*gbNs(w*3.7)));      // worn paper on the edges
        float seam=0., ln=0.;
        if(!in0&&!pl&&(side==0.||side==2.)){ float x=${fnum(half - 1.55)}+.03*sin(vv*1.3)+u; seam=smoothstep(.045,.0,abs(x)); ln=x>0.&&x<.05?1.:0.; }      // the end of the wrap, glued over the corner
        if(in0&&!pl&&q.y>90.){ float x=vv-1.55-.05*sin(u*1.7+side); seam=smoothstep(.04,0.,abs(x)); if(x<0.) alb=${lin(paper)}*(.88+.26*fi)*(.9+.16*fl); }      // the paper turned in under the rim
        alb*=1.-.42*seam;
        vec3 t1=normalize(cross(abs(sn.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),sn)), t2=cross(sn,t1); vec3 pn=gbPn(w*.23), pm=gbPn(w*.061+.3); n=normalize(sn+(t1*(pn.x*.20+pm.x*.10)+t2*(pn.y*.20+pm.y*.10)));
        rough=.62+.1*fl; coat=.35;
      } else { rough=.7; coat=.2; } }` },
        { order: 1.21, code: `if(h.m==${M.TISSUE}){ vec3 sn; vec2 q; gbAt(sn,q); if(dot(sn,gn)<0.) sn=-sn; alb=${lin(tissueColor)}; trl=.38; n=sn;
      if(rnd().x<.17){ T*=vec3(1.,.97,.92); ro=p+rd*4e-3; continue; }      // thin paper: a part of what is behind shows through
      if(diff==0){ sn=normalize(mix(gn,sn,.62));vec3 t1=normalize(cross(vec3(0.,1.,.01),sn)), t2=cross(sn,t1); vec3 pn=gbPn(q*.11), pm=gbPn(q*.37+.4); n=normalize(sn+t1*(pn.x*.38+pm.x*.16)+t2*(pn.y*.38+pm.y*.16)); alb*=.93+.10*gbNs(q*14.); }
      rough=.5; coat=.4; }` },
        { order: 1.22, code: `if(h.m==${M.RIBBON}){ vec3 sn; vec2 q; gbAt(sn,q); if(dot(sn,gn)<0.) sn=-sn; n=sn; alb=${lin(satin)}; rough=.42; coat=.6;
      if(diff==0){ float e=1.-abs(q.x), th=gbNs(vec2(q.x*46.,q.y*5.)), rib=e<.10?.5+.5*sin(q.y*62.):0.; alb*=.80+.40*th; alb*=e<.10?.72+.35*rib:1.; alb*=1.-.35*smoothstep(.03,.0,abs(e-.10));
        n=normalize(sn+(vec3(gbNs(vec2(q.x*30.,q.y*2.)),gbNs(vec2(q.x*30.+9.,q.y*2.)),gbNs(vec2(q.x*30.+17.,q.y*2.)))-.5)*.20); rough=.38+.14*th;
        float nv=max(dot(n,v),0.); alb+=vec3(.10,.010,.010)*pow(1.-nv,2.); } }` },
      ],
    }),
  };
}

// inside the box, over the rim, down the +z side, a bend on the table, one curl, a wave and a free end
function defaultRibbon(H, h, th) {
  const k30 = Math.PI / 6, c = Math.cos(k30), s = Math.sin(k30), loc = (X, y, Z, n = [0, 1, 0]) => [X * c - Z * s, y, X * s + Z * c, n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c];      // drawn for turn = 30
  const K = [
    [1.5, h - 2.4, H - 1.5, 0, .2, -1], [1.6, h - .5, H - .65, 0, .45, -1], [1.65, h + .34, H - .12, 0, 1, .1], [1.7, h - .15, H + .30, 0, .5, 1], [1.8, h - 2.6, H + .34, 0, .05, 1], [2.0, h * .32, H + .42, .1, .1, 1], [2.2, .95, H + .75, .1, .45, 1], [2.4, .10, H + 1.75, 0, 1, .4],
  ];
  for (const p of [[5.75, .30, 7.3], [5.75, .10, 8.6]]) K.push(loc(...p));
  // one curl: the normal turns once while the ribbon drifts sideways
  const dir = [.10, 0, .995], side = [.995, 0, -.10], R = 1.05, c0 = [5.7, .05 + R, 9.8];
  for (let i = 0; i <= 10; i++) { const a = i / 10 * 2 * Math.PI, f = -.2 + i / 10 * .9, g = i / 10 * 1.35, N = [-Math.sin(a) * dir[0], Math.cos(a), -Math.sin(a) * dir[2]]; K.push(loc(c0[0] - R * N[0] + dir[0] * f + side[0] * g, c0[1] - R * N[1], c0[2] - R * N[2] + dir[2] * f + side[2] * g, N)); }
  for (const p of [[6.9, .10, 12.6], [6.5, .85, 14.6, [-.2, 1, .1]], [5.4, .08, 16.3], [4.1, .46, 17.5, [.1, 1, .2]], [2.9, .14, 18.1]]) K.push(loc(...p));
  return K;
}
