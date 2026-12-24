// Renderer: many light and lens samples per frame, added up in a float target.
import * as THREE from 'three';
import { rng } from '/kit/lino-v2/sdf.js';
import * as SH from '/kit/lino-v2/shaders.js';
import { lights } from '/kit/lino-v2/light.js';
import { createRoom } from '/kit/lino-v2/room.js';
import { createCharacter, FACES } from '/kit/lino-v2/character.js';
import { poseAt, frameAt, DUR } from './timeline.js';

const Q = new URLSearchParams(location.search), DRAFT = Q.get('q') === 'draft', NS = +(Q.get('n') || (DRAFT ? 16 : 44)), W = 1080, H = 1920, SC = DRAFT ? 0.5 : 1, RW = W * SC, RH = H * SC, CLOSE = Q.get('zoom');
const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.setSize(W, H, false); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; document.body.appendChild(R.domElement);
const gl = R.getContext(); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');

/* a tiling block of random numbers: one trilinear read gives one octave of value noise */
const NZ = 64, nd = new Uint8Array(NZ * NZ * NZ), nr = rng(11); for (let i = 0; i < nd.length; i++) nd[i] = nr() * 256; const nT = new THREE.Data3DTexture(nd, NZ, NZ, NZ);
nT.format = THREE.RedFormat; nT.type = THREE.UnsignedByteType; nT.minFilter = nT.magFilter = THREE.LinearFilter; nT.wrapS = nT.wrapT = nT.wrapR = THREE.RepeatWrapping; nT.unpackAlignment = 1; nT.needsUpdate = true;
/* shared uniforms */
const U = v => ({ value: v }), SR = DRAFT ? 900 : 1280, RAD = 5.7;
const G = { uCam: U(new THREE.Vector3()), uLDir: U([0, 1, 2].map(() => new THREE.Vector3())), uLCol: U([0, 1, 2].map(() => new THREE.Vector3())), uLMat: U([0, 1, 2].map(() => new THREE.Matrix4())), uS0: U(null), uS1: U(null), uS2: U(null), uRange: U(RAD * 2), uTexel: U(1 / SR), uSeed: U(0), uWid: U(1), uSm: U(new THREE.Vector2()), uBi: U(new THREE.Vector2()), uBo: U(new THREE.Vector2()), uFu: U(0), uFr: U(0), uPu: U(0), uOp: U(0), uJaw: U(new THREE.Vector4()), uT: U(0), uBodyM: U(new THREE.Matrix4()), uEye: U(new THREE.Vector4()), uN3: U(nT), uLidU: U(new THREE.Vector2()), uLidL: U(new THREE.Vector2()) };
const all = [];
function add(parent, geo, defs, o = {}) {
  const D = {}; defs.split(' ').filter(Boolean).forEach(d => D[d] = 1);
  const u = { ...G, uColor: U(new THREE.Vector3(...(o.c || [1, 1, 1]))), uRough: U(o.r ?? 0.6), uTex: U(o.tex || null), uGaze: U(new THREE.Vector2(...(o.g || [0, 1]))), uSide: U(o.s ?? 0), uOpen: U(o.k ?? 0), uEyeM: U(new THREE.Matrix4()) };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ defines: D, uniforms: u, vertexShader: SH.VERT, fragmentShader: SH.FRAG, side: THREE.DoubleSide, ...(o.m || {}) }));
  m.frustumCulled = false; m.userData.main = m.material; m.userData.cast = !o.nocast; if (D.HAIR) m.userData.hair = Math.floor(geo.index.count * 0.24 / 180) * 180;
  m.userData.depth = new THREE.ShaderMaterial({ defines: D, uniforms: u, vertexShader: SH.VERT, fragmentShader: SH.DEPTHF, side: THREE.DoubleSide });
  // near things first: the depth test then saves the costly shading behind them
  m.renderOrder = D.FUZZ ? 8.5 : D.HAND || D.NAIL ? 0 : D.HAIR || D.EYE ? 2 : D.HEAD || (D.KNIT && !D.TORSO) ? 3 : D.TORSO ? 5 : D.SHIRT ? 6 : D.LACE ? 7 : D.CHAIR ? 8 : D.CURTAIN ? 9 : D.PIC ? 10 : D.WALL ? 11 : o.nocast ? 10 : 4;
  m.userData.defs = D; parent.add(m); all.push(m); return m;
}

/* scene */
const scene = new THREE.Scene(), lino = createCharacter(add, G, DRAFT ? { headStep: 0.024, hair: 0.6, handStep: 0.026 } : {}); scene.add(createRoom(add), lino.root);

/* targets */
const rt = (w, h, t, dep) => new THREE.WebGLRenderTarget(w, h, { type: t, depthBuffer: !!dep, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
const main = rt(RW, RH, THREE.HalfFloatType, 1), acc = rt(RW, RH, THREE.FloatType), b1 = rt(270, 480, THREE.HalfFloatType), b2 = rt(270, 480, THREE.HalfFloatType);
const sh = [0, 1, 2].map(i => { const t = rt(SR, SR, THREE.UnsignedByteType, 1); t.depthTexture = new THREE.DepthTexture(SR, SR, THREE.FloatType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; G['uS' + i].value = t.depthTexture; return t; });
const quadS = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qc = new THREE.Camera(); quad.frustumCulled = false; quadS.add(quad);
const qm = (f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: SH.QUADV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o });
const addM = qm(SH.ADDF, { uTex: U(main.texture), uW: U(1) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const blM = qm(SH.BLURF, { uTex: U(null), uD: U(new THREE.Vector2()), uTh: U(0) }), finM = qm(SH.FINALF, { uTex: U(acc.texture), uBl: U(b2.texture), uT: G.uT, uExp: U(+(Q.get('exp') || 0.60)) });
const pass = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(quadS, qc); };
const cam = new THREE.PerspectiveCamera(), lc = new THREE.OrthographicCamera(-RAD, RAD, RAD, -RAD, 0, RAD * 2); cam.matrixAutoUpdate = false;
const C0 = new THREE.Vector3(0, 1.3, 20), FZ = 1.10, AP = 0.19; let RC = [-3.5, 3.7, -7.18, 5.62];      // the framing of the approved look: 1 unit = 150 px
if (CLOSE) { const [cx, cy, s] = CLOSE.split(',').map(Number); RC = [cx - s, cx + s, cy - s * 16 / 9, cy + s * 16 / 9]; }
function setCam(jx, jy, lx, ly) {
  const near = 8, far = 40, k = near / (C0.z - FZ), pw = (RC[1] - RC[0]) / RW, ph = (RC[3] - RC[2]) / RH, ex = C0.x + lx, ey = C0.y + ly;
  cam.matrixWorld.makeTranslation(ex, ey, C0.z); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  cam.projectionMatrix.makePerspective((RC[0] + jx * pw - ex) * k, (RC[1] + jx * pw - ex) * k, (RC[3] + jy * ph - ey) * k, (RC[2] + jy * ph - ey) * k, near, far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  G.uCam.value.set(ex, ey, C0.z);
}
cam.matrixWorldAutoUpdate = false;

const PO = Q.get('face') ? { ...FACES[Q.get('face')], headTurn: 0.03, headTilt: -0.02 } : Q.get('pose') ? JSON.parse(Q.get('pose')) : null;      // a fixed pose, for look tests
const FL = Q.get('faces') ? Object.values(FACES) : null;      // look test: second k shows expression k
let built = '';      // the finger shape that the hands have now: it depends only on pointR and pointL, so a frame still depends only on its time
const pose = (t, t0 = t, full = true) => { const p = FL ? { headTurn: 0.03, headTilt: -0.02, ...FL[Math.min(FL.length - 1, Math.round(t0))] } : PO || poseAt(t, t0), key = [p.pointR, p.pointL].map(v => Math.min(1, Math.max(0, v || 0))).join(), need = full && key !== built; if (need) built = key; lino.apply(p, C0, need); scene.updateMatrixWorld(true); };

/* render */
const LT = lights(NS * 3), frac = x => x - Math.floor(x), px = new Uint8Array(4), white = new THREE.Vector3();
function sample(i) {
  const j1 = frac(0.5 + (i + 1) * 0.7548776662), j2 = frac(0.5 + (i + 1) * 0.5698402910), a1 = frac((i + 0.5) * 0.6180339887) * 6.28318, r1 = Math.sqrt((i + 0.5) / NS) * AP;
  setCam(j1 - 0.5, j2 - 0.5, r1 * Math.cos(a1), r1 * Math.sin(a1)); G.uSeed.value = (i * 0.37) % 7.1;
  for (const m of all) { m.material = m.userData.depth; m.visible = m.userData.cast; if (m.userData.hair) m.geometry.setDrawRange(0, m.userData.hair); } G.uWid.value = 2.8;
  for (let k = 0; k < 3; k++) {
    const L = LT[i * 3 + k], d = G.uLDir.value[k].set(...L.d); G.uLCol.value[k].set(...L.c);
    lc.position.set(d.x * RAD, -0.6 + d.y * RAD, d.z * RAD); lc.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); lc.lookAt(0, -0.6, 0); lc.updateMatrixWorld(); lc.updateProjectionMatrix();
    G.uLMat.value[k].multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse); G.uEye.value.set(d.x, d.y, d.z, 0);
    R.setRenderTarget(sh[k]); R.clear(); R.render(scene, lc);
  }
  for (const m of all) { m.material = m.userData.main; m.visible = true; if (m.userData.hair) m.geometry.setDrawRange(0, Infinity); } G.uWid.value = 1;
  G.uEye.value.set(G.uCam.value.x, G.uCam.value.y, G.uCam.value.z, 1);
  R.setRenderTarget(main); R.clear(); R.render(scene, cam);
  addM.uniforms.uW.value = 1 / NS; pass(addM, acc);
}
R.setClearColor(0x000000, 1);
window.DUR = DUR;
const SUB = 22;      // moments per frame: motion blur of a 180 degree shutter
let queue = Promise.resolve();
window.setT = t => queue = queue.then(async () => {
  const aim = u => { if (!CLOSE) RC = frameAt(u); };      // R9: each shot has its own framing, and it can move
  aim(t); pose(t); R.setRenderTarget(acc); R.setClearColor(0, 0); R.clear(); R.setClearColor(0, 1);
  let sub = -1;
  for (let i = 0; i < NS; i++) { const s = Math.floor(i * SUB / NS); if (s !== sub) { sub = s; const tt = t + ((s + 0.5) / SUB - 0.5) * 0.5 / 24; aim(tt); pose(tt, t, false); } sample(i); if (i % 6 === 5) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); await new Promise(r => setTimeout(r, 0)); } }
  blM.uniforms.uTex.value = acc.texture; blM.uniforms.uTh.value = 2.4; blM.uniforms.uD.value.set(1 / 360, 0); pass(blM, b1);
  blM.uniforms.uTex.value = b1.texture; blM.uniforms.uTh.value = 0; blM.uniforms.uD.value.set(0, 1 / 640); pass(blM, b2);
  pass(finM, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
});
// check only: the boxes of face, mouth and hands on the screen at time t (px of 1080 x 1920); dx moves them, for the control
window.BOXES = (t, dx = 0) => {
  RC = frameAt(t); pose(t); const P = poseAt(t), v = new THREE.Vector3(), o = { arm: P.armR || 0, right: 0, rightOf: '' }, hands = all.filter(m => m.userData.defs.HAND), head = all.find(m => m.userData.defs.HEAD);
  const scan = (m, keep, name, low = 0) => { const q = m.geometry.attributes.position, b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); if (!keep(v)) continue; if (low && v.y < 1.1 && v.z > 0) v.y -= low * Math.min(1, (1.1 - v.y) / .3); v.applyMatrix4(m.matrixWorld); const k = (C0.z - FZ) / (C0.z - v.z), X = (C0.x + (v.x - C0.x) * k - RC[0]) / (RC[1] - RC[0]) * W + dx, Y = (RC[3] - C0.y - (v.y - C0.y) * k) / (RC[3] - RC[2]) * H; b[0] = Math.min(b[0], X); b[1] = Math.min(b[1], Y); b[2] = Math.max(b[2], X); b[3] = Math.max(b[3], Y); if (Y >= 940 && Y <= 1846 && X > o.right) { o.right = X; o.rightOf = name; } } return b; };
  o.face = scan(head, p => p.y > .30, 'face', .22 * (P.open || 0)); o.mouth = scan(head, p => Math.abs(p.x) < .42 && p.y > .76 && p.y < 1.16 && p.z > .7, 'mouth', .22 * (P.open || 0)); o.handR = scan(hands[0], p => p.y > -.11, 'right hand'); o.handL = scan(hands[1], p => p.y > -.11, 'left hand'); return o; };
window.READY = true;
