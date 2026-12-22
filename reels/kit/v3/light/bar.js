// The approved bar light: a far background picture, already out of focus, and two rectangle lights.
import * as THREE from 'three';
import { rng, sat, fnum, fvec3 } from '../core/timing.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function envTex() { // far background: 80 x 40 degrees in front of the camera
  const w = 2048, h = 1024, f = new Float32Array(w * h * 3), r = rng(4021), pd = w / 80.2;
  const X = az => (az / 80.2 + .5) * w, Y = el => (el / 40.1 + .5) * h;
  const soft = (az, el, wa, he, s, c) => { for (let y = 0; y < h; y++) { const ey = Math.abs((y - Y(el)) / pd) - he; const a = 1 / (1 + Math.exp(ey / s)); if (a < .003) continue; for (let x = 0; x < w; x++) { const ex = Math.abs((x - X(az)) / pd) - wa, k = a / (1 + Math.exp(ex / s)); if (k < .003) continue; const i = (y * w + x) * 3; f[i] += c[0] * k; f[i + 1] += c[1] * k; f[i + 2] += c[2] * k; } } };
  // room: lit back bar, wall, dark pillars, a cool window
  soft(6, 3, 24, 5.5, 1.3, [.050, .022, .009]); soft(-2, 1.2, 7, .35, .45, [.22, .10, .034]); soft(12, 1.2, 5, .35, .45, [.18, .08, .027]); soft(3, 6.2, 12, .3, .5, [.10, .046, .016]);
  soft(-15, 4, 2.6, 6, .8, [.030, .034, .038]); soft(-4.4, 2.4, .5, .9, .28, [-.05, -.026, -.012]); soft(-.6, 2.5, .42, 1.0, .28, [-.05, -.026, -.01]); soft(3.6, 2.4, .6, .9, .28, [-.05, -.026, -.01]); soft(8, 2.5, .4, 1.1, .28, [-.05, -.02, -.01]);
  soft(4, -5.5, 30, 2.6, 1.5, [.050, .022, .008]); soft(9, -3.2, 6, 1.2, .9, [.12, .055, .020]); soft(-9, -4.5, 3, 1.6, .8, [.07, .03, .012]);
  for (let i = 0; i < f.length; i++) f[i] = Math.max(f[i], -.012);
  const cols = [[1, .45, .12], [1, .52, .17], [1, .37, .085], [1, .50, .16], [.95, .29, .07]];
  const disc = (az, el, rad, I, c) => { const cx = X(az), cy = Y(el), R0 = rad * pd, e = 5; for (let y = Math.max(0, cy - R0 - 6 | 0); y < Math.min(h, cy + R0 + 6); y++) for (let x = Math.max(0, cx - R0 - 6 | 0); x < Math.min(w, cx + R0 + 6); x++) {
    const d = Math.hypot(x - cx, y - cy), k = sat((R0 - d) / e + .5); if (!k) continue; const q = d / R0, v = k * I * (  .80 + .32 * q * q * q * q + .012 * Math.sin(q * 21)); const i = (y * w + x) * 3; f[i] += c[0] * v; f[i + 1] += c[1] * v; f[i + 2] += c[2] * v; } };
  // string of lamps plus scattered lights
  for (let i = 0; i < 15; i++) disc(-30 + i * 4.3 + (r() - .5) * 1.4, 2.6 + Math.sin(i * 1.1) * .8 + (r() - .5), .62 + r() * .22, .85 + r() * 1.0, cols[i % 5]);
  for (let i = 0; i < 84; i++) disc((r() - .5) * 74, -8.5 + r() * 19, .34 + r() * .62, .08 + r() * r() * .70, cols[r() * 5 | 0]);
  for (let i = 0; i < 8; i++) disc((r() - .5) * 60, -2 + r() * 10, .4 + r() * .4, .2 + r() * .5, [1, .46, .13]);
  const hf = new Uint16Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, fd = sat(Math.min(x, w - 1 - x) / 160) * sat(Math.min(y, h - 1 - y) / 160); for (let c = 0; c < 3; c++) hf[i * 4 + c] = THREE.DataUtils.toHalfFloat(f[i * 3 + c] * fd); hf[i * 4 + 3] = 15360; }
  const t = new THREE.DataTexture(hf, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// pool: centre [x, z] in cm of the lit circle on the table
export function bar({ pool = [.5, 8] } = {}) {
  const KC = V(-27, 41, 34), KU = V(9.5, 2, 9.5).multiplyScalar(1.4), KN = V(2, 3, 5).sub(KC).normalize(); KU.addScaledVector(KN, -KU.dot(KN)); const KV = KU.clone().cross(KN).normalize().multiplyScalar(16);
  const RC = V(26, 27, -40), RU = V(9, 0, 6), RN = V(3, 3, 3).sub(RC).normalize(); RU.addScaledVector(RN, -RU.dot(RN)); const RV = RU.clone().cross(RN).normalize().multiplyScalar(12);
  const f3 = a => `vec3(${a.x.toFixed(5)},${a.y.toFixed(5)},${a.z.toFixed(5)})`;
  return {
    pool: `vec2(${pool.map(fnum).join(',')})`,
    decl: `const vec3 KC=${fvec3(KC.toArray())}, KU=${f3(KU)}, RC=${fvec3(RC.toArray())}, RU=${f3(RU)};
const vec3 KE=vec3(1.,.74,.50)*10.8, RE=vec3(.74,.86,1.)*3.6;
`,
    uniforms: () => ({ tEnv: envTex(), KV, RV, KN, RN, KA: 4 * KU.length() * KV.length(), RA: 4 * RU.length() * RV.length() }),
  };
}
