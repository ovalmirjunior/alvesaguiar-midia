// Renderer, render targets, sample loop, denoise, bloom, post and the setT contract.
import * as THREE from 'three';
import { D2R, sat, lerp, rng, nums } from './timing.js';
import { DEN, POST, BLUR, COPY } from './glsl.js';
import { compose } from './compose.js';

export const W = 1080, H = 1920;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// camera that looks at `target` from `dist` cm, pitch down and yaw in degrees
export function look(target, dist, pitch, yaw = 0) {
  const p = pitch * D2R, q = yaw * D2R;
  const f = V(-Math.sin(q) * Math.cos(p), -Math.sin(p), -Math.cos(q) * Math.cos(p)), P = target.clone().addScaledVector(f, -dist), r = V(Math.cos(q), 0, -Math.sin(q)), u = r.clone().cross(f);
  return { P, f, r, u };
}

function blueNoise(rng) { // greedy void fill, 64 x 64, seeded
  const n = 64, N = n * n, E = new Float32Array(N), out = new Float32Array(N), r = rng(77), K = new Float32Array(N), done = new Uint8Array(N);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.min(x, n - x), b = Math.min(y, n - y); K[y * n + x] = Math.exp(-(a * a + b * b) / (2 * 1.9 * 1.9)); }
  for (let i = 0; i < N; i++) E[i] = r() * 1e-3;
  for (let k = 0; k < N; k++) { let m = 1e9, j = 0; for (let i = 0; i < N; i++) if (!done[i] && E[i] < m) { m = E[i]; j = i; }
    done[j] = 1; out[j] = (k + .5) / N; const jx = j % n, jy = j / n | 0; for (let y = 0; y < n; y++) { const o = ((y - jy) & 63) * n; for (let x = 0; x < n; x++) E[y * n + x] += K[o + ((x - jx) & 63)]; } }
  const t = new THREE.DataTexture(out, n, n, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t;
}


// { light, parts, camera: t => ({P,f,r,u,focus,ap}), samples, denoise: t => 0..1 (1 keeps the most detail), exposure }
// returns { setT(t), boxes(t), run({dur, hero}), shader, samples }
export async function createScene({ light, parts, camera, samples = 36, denoise = () => 1, exposure = 1.5 }) {
  const qs = new URLSearchParams(location.search);
  const NS = +(qs.get('n') || (qs.get('q') === 'draft' ? 9 : samples));
  const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.setSize(W, H); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; document.body.appendChild(R.domElement);
  const gl = R.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
  const cam0 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
  const VS = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';
  const mat = (fs, uniforms, extra = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position;' + VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });
  const draw = (m, rt) => { quad.material = m; R.setRenderTarget(rt || null); R.render(stage, cam0); };
  const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });

  await Promise.all(['700 40px HG', '400 40px HG', '500 40px NR'].map(f => document.fonts.load(f, 'ÇÃÍáR$0')));

  const U = { res: new THREE.Vector2(W, H), jit: new THREE.Vector2(), S: 0, camP: V(), camR: V(), camU: V(), camF: V(), tanH: Math.tan(12 * D2R), focus: 60, aperture: 1, tBN: blueNoise(rng), ...light.uniforms() };
  const ctx = { R, mat, draw };
  let sheets = 0;
  const names = parts.map(p => p.name).filter(n => n !== undefined).map(String), twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) throw new Error(`two parts are named "${twice}": give each sheet and stand its own name`);
  for (const p of parts) { if (p.setSlot) p.setSlot(sheets++); Object.assign(U, await p.init(ctx)); }
  const texts = parts.flatMap(p => p.layout ? p.layout.map(b => b.name) : p.rows ? Object.keys(p.rows).map(k => `${p.name}.${k}`) : []), same = texts.find((n, i) => texts.indexOf(n) !== i);
  if (same) throw new Error(`two texts are named "${same}": change the name of a sheet, a stand, a row or a line`);
  const u = {}; for (const k in U) u[k] = { value: U[k] };
  const src = compose(parts, light);
  const mT = mat(src, u, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const acc = RT(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), b0 = RT(270, 480), b1 = RT(270, 480), b2 = RT(270, 480), b3 = RT(270, 480);
  const sm = RT(540, 960), den = RT(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const mD = mat(DEN, { tA: { value: acc.texture }, inv: { value: 1 / NS }, lim: { value: new THREE.Vector2(W - 1, H - 1) }, str: { value: 1 }, stp: { value: 1 }, mode: { value: 0 } });
  const denB = RT(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const mCopy = mat(COPY, { tA: { value: acc.texture }, inv: { value: 1 / NS } });
  const mB = mat(BLUR, { tA: { value: null }, dir: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(270, 480) }, inv: { value: 1 }, sig: { value: 1 } });
  const blur = (from, tmp, to, sig) => { mB.uniforms.sig.value = sig; mB.uniforms.tA.value = from.texture; mB.uniforms.dir.value.set(16 / 9, 0); draw(mB, tmp); mB.uniforms.tA.value = tmp.texture; mB.uniforms.dir.value.set(0, 1); draw(mB, to); };
  const mP = mat(POST, { tA: { value: den.texture }, tB: { value: b1.texture }, tB2: { value: b3.texture }, res: { value: new THREE.Vector2(W, H) }, inv: { value: 1 / NS }, expo: { value: +(qs.get('e') || exposure) } });
  const one = new Uint8Array(4), onef = new Float32Array(4);

  async function setT(t) {
    for (const p of parts) if (p.frame) p.frame(t);
    R.setRenderTarget(acc); R.setClearColor(0, 0); R.clear();
    for (let s = 0; s < NS; s++) {
      const tt = Math.max(0, t + ((s + .5) / NS - .5) * .5 / 24), c = camera(tt);   // motion blur: half a frame at 24 fps
      if (!(nums(c.focus, c.ap) && c.focus > 0 && c.ap >= 0)) throw new Error('camera(t) needs focus above 0 and ap from 0, in cm');
      u.S.value = s; u.jit.value.set((s * .7548776662 + .5) % 1, (s * .5698402910 + .5) % 1); u.camP.value.copy(c.P); u.camR.value.copy(c.r); u.camU.value.copy(c.u); u.camF.value.copy(c.f); u.focus.value = c.focus; u.aperture.value = c.ap;
      for (const p of parts) if (p.sample) p.sample(tt, u);
      draw(mT, acc); if (s % 4 === 3) R.readRenderTargetPixels(acc, 0, 0, 1, 1, onef);
    }
    const kk = sat(denoise(t)), Q = mD.uniforms; Q.tA.value = acc.texture; Q.mode.value = 0; Q.stp.value = 1; Q.str.value = lerp(2.6, .8, kk); draw(mD, denB);
    Q.tA.value = denB.texture; Q.mode.value = 1; Q.stp.value = 3; Q.str.value = lerp(2.4, .3, kk); draw(mD, den); draw(mCopy, sm); blur(sm, b0, b1, .010); blur(sm, b2, b3, .045); draw(mP, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
  }

  // screen box of each printed text at time t, pinhole view of the camera (no motion blur)
  function boxes(t) {
    const c = camera(t), th = U.tanH;
    const project = X => { const v = X.clone().sub(c.P), z = v.dot(c.f); return [W / 2 + v.dot(c.r) / z / th * H / 2, H / 2 - v.dot(c.u) / z / th * H / 2]; };
    return parts.flatMap(p => p.boxes ? p.boxes(t, project) : []);
  }

  const scene = { setT, boxes, shader: src, samples: NS };
  // publishes the page contract: window.DUR, window.HERO, window.setT, window.boxes, then window.READY
  scene.run = async ({ dur, hero = [] }) => { window.DUR = dur; window.HERO = hero; window.setT = setT; window.boxes = boxes; await setT(0); window.READY = true; };
  return scene;
}
