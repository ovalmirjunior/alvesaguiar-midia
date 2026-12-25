// Renderer: many light and lens samples per frame, added up in a float target. The shop is a picture (plate.js) that goes under each frame in linear light, before glow and tone. The shot has three parts, A, B and C; in B nobody stands in the frame.
import * as THREE from 'three';
import { rng } from './sdf.js';
import * as SH from './shaders.js';
import { lights } from './light.js';
import { loadPlates, shotAt, frameAt, SHOTS, EDGE, CUT, WRAPF, JOINF, letters } from './plate.js';
import { createCharacter, FACES, LOOK, SKULLS, retune } from './character.js';
import { poseAt, DUR, LIFT } from './timeline.js';
import { loadBody } from './bodyman.js';

const Q = new URLSearchParams(location.search), DRAFT = Q.get('q') === 'draft', NS = +(Q.get('n') || (DRAFT ? 16 : 44)), W = 1080, H = 1920, SC = DRAFT ? 0.5 : 1, RW = W * SC, RH = H * SC, HOLES = Q.get('holes');
if (SKULLS[Q.get('skull')]) { Object.assign(LOOK, SKULLS[Q.get('skull')]); retune(); }      // the strength of the bones
if (Q.get('look')) { Object.assign(LOOK, JSON.parse(Q.get('look'))); retune(); }
if (Q.get('beard')) { LOOK.beard = +Q.get('beard'); retune(); }      // look test: other numbers for the likeness
const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.setSize(W, H, false); R.autoClear = false; R.outputColorSpace = THREE.LinearSRGBColorSpace; document.body.appendChild(R.domElement);
const gl = R.getContext(); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');

/* a tiling block of random numbers: one trilinear read gives one octave of value noise */
const NZ = 64, nd = new Uint8Array(NZ * NZ * NZ), nr = rng(11); for (let i = 0; i < nd.length; i++) nd[i] = nr() * 256; const nT = new THREE.Data3DTexture(nd, NZ, NZ, NZ);
nT.format = THREE.RedFormat; nT.type = THREE.UnsignedByteType; nT.minFilter = nT.magFilter = THREE.LinearFilter; nT.wrapS = nT.wrapT = nT.wrapR = THREE.RepeatWrapping; nT.unpackAlignment = 1; nT.needsUpdate = true;
/* shared uniforms */
const WAIST = Q.get('view') !== 'film', U = v => ({ value: v }), SR = +(Q.get('sr') || (DRAFT ? 1100 : WAIST ? 1900 : 1280)), RAD = WAIST ? 6.4 : 4.5, SY = WAIST ? -0.9 : 0.8;
const G = { uCam: U(new THREE.Vector3()), uLDir: U([0, 1, 2].map(() => new THREE.Vector3())), uLCol: U([0, 1, 2].map(() => new THREE.Vector3())), uLMat: U([0, 1, 2].map(() => new THREE.Matrix4())), uS0: U(null), uS1: U(null), uS2: U(null), uRange: U(RAD * 2), uTexel: U(1 / SR), uSeed: U(0), uWid: U(1), uSm: U(new THREE.Vector2()), uBi: U(new THREE.Vector2()), uBo: U(new THREE.Vector2()), uFu: U(0), uFr: U(0), uPu: U(0), uOp: U(0), uJaw: U(new THREE.Vector4()), uT: U(0), uBodyM: U(new THREE.Matrix4()), uEye: U(new THREE.Vector4()), uN3: U(nT), uLidU: U(new THREE.Vector2()), uLidL: U(new THREE.Vector2()), uMo: U(new THREE.Vector4(0, 0, 0, 1)), uMx: U(new THREE.Vector4()), uTg: U(0), uDay: U(1), uPhone: U(1), uScC: U(new THREE.Vector3()), uScN: U(new THREE.Vector3(0, 0, 1)), uScU: U(new THREE.Vector3()), uScR: U(new THREE.Vector3()), uLPh: U(new THREE.Vector3()), uScr: U(0), uScF: U(0), uFill: U(0), uNear: U(0), uNoHand: U(0) };
const all = [];
function add(parent, geo, defs, o = {}) {
  const D = {}; defs.split(' ').filter(Boolean).forEach(d => D[d] = 1);
  const u = { ...G, uColor: U(new THREE.Vector3(...(o.c || [1, 1, 1]))), uRough: U(o.r ?? 0.6), uTex: U(o.tex || null), uGaze: U(new THREE.Vector2(...(o.g || [0, 1]))), uSide: U(o.s ?? 0), uOpen: U(o.k ?? 0), uEyeM: U(new THREE.Matrix4()) };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ defines: D, uniforms: u, vertexShader: SH.VERT, fragmentShader: SH.FRAG, side: THREE.DoubleSide, ...(o.m || {}) }));
  m.frustumCulled = false; m.userData.main = m.material; m.userData.cast = !o.nocast; if (D.HAIR) m.userData.hair = Math.floor(geo.index.count * (D.BEARD ? 0.42 : 0.24) / 180) * 180;
  m.userData.depth = new THREE.ShaderMaterial({ defines: { ...D, SHADOW: 1 }, uniforms: u, vertexShader: SH.VERT, fragmentShader: SH.DEPTHF, side: THREE.DoubleSide });
  // near things first: the depth test then saves the costly shading behind them
  m.renderOrder = D.FUZZ ? 8.5 : D.HAND || D.NAIL ? 0 : D.HAIR || D.EYE ? 2 : D.HEAD || (D.KNIT && !D.TORSO) ? 3 : D.TORSO ? 5 : D.SHIRT ? 6 : D.LACE ? 7 : D.CHAIR ? 8 : D.CURTAIN ? 9 : D.PIC ? 10 : D.WALL ? 11 : o.nocast ? 10 : 4;
  parent.add(m); all.push(m); return m;
}

/* scene */
const BODY = Q.get('old') ? null : await loadBody();
const { createSet } = await import(`./sets/${(Q.get('set') || 'loja').replace(/\W/g, '')}.js`);
const scene = new THREE.Scene(), man = createCharacter(add, G, { body: BODY, ...(DRAFT ? { headStep: 0.024, hair: 0.6, handStep: 0.026 } : {}) }), SET = createSet(add, null, { grey: Q.get('grey') }); scene.add(SET.live, man.root);

/* targets */
const rt = (w, h, t, dep) => new THREE.WebGLRenderTarget(w, h, { type: t, depthBuffer: !!dep, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
const main = rt(RW, RH, THREE.HalfFloatType, 1), acc = rt(RW, RH, THREE.FloatType), far = rt(RW, RH, THREE.FloatType), join = rt(RW, RH, THREE.FloatType), w1 = rt(270, 480, THREE.HalfFloatType), w2 = rt(270, 480, THREE.HalfFloatType), b1 = rt(270, 480, THREE.HalfFloatType), b2 = rt(270, 480, THREE.HalfFloatType);
const sh = [0, 1, 2].map(i => { const t = rt(SR, SR, THREE.UnsignedByteType, 1); t.depthTexture = new THREE.DepthTexture(SR, SR, THREE.FloatType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; G['uS' + i].value = t.depthTexture; return t; });
const quadS = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qc = new THREE.Camera(); quad.frustumCulled = false; quadS.add(quad);
const qm = (f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: SH.QUADV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o });
const addM = qm(SH.ADDF, { uTex: U(main.texture), uW: U(1) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const wrM = qm(WRAPF, { uTex: U(null), uFar: U(far.texture), uD: U(new THREE.Vector2()), uFirst: U(1) }), joM = qm(JOINF, { uTex: U(acc.texture), uFar: U(far.texture), uWrap: U(w2.texture), uEd: U(HOLES ? new THREE.Vector3() : new THREE.Vector3(EDGE.shade, EDGE.light, EDGE.cast)) });      // the shop fills what he leaves free
const EXP = +(Q.get('exp') || 0.69), blM = qm(SH.BLURF, { uTex: U(null), uD: U(new THREE.Vector2()), uTh: U(0) }), finM = qm(SH.FINALF, { uTex: U(join.texture), uBl: U(b2.texture), uT: G.uT, uExp: U(EXP), uAir: U(new THREE.Vector2(0, 0)), uVig: U(+(Q.get('vig') || 0.10)) });
const pass = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(quadS, qc); };
const cam = new THREE.PerspectiveCamera(), lc = new THREE.OrthographicCamera(-RAD, RAD, RAD, -RAD, 0, RAD * 2); cam.matrixAutoUpdate = false;
const C0 = new THREE.Vector3(0, 2.0, 20), FZ = 1.10, AP = 0.20; let RC = [-1.5, 1.5, -1.43, 3.9033];      // upper chest to a little above the hair, the lens at the height of his eyes: 1 unit = 360 px
function setCam(jx, jy, lx, ly) {
  const near = 8, far = 40, k = near / (C0.z - FZ), pw = (RC[1] - RC[0]) / RW, ph = (RC[3] - RC[2]) / RH, ex = C0.x + lx, ey = C0.y + ly;
  cam.matrixWorld.makeTranslation(ex, ey, C0.z); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  cam.projectionMatrix.makePerspective((RC[0] + jx * pw - ex) * k, (RC[1] + jx * pw - ex) * k, (RC[3] + jy * ph - ey) * k, (RC[2] + jy * ph - ey) * k, near, far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  G.uCam.value.set(ex, ey, C0.z);
}
cam.matrixWorldAutoUpdate = false;

const PO = Q.get('face') ? { ...FACES[Q.get('face')], headTurn: 0.03, headTilt: -0.02 } : Q.get('pose') ? JSON.parse(Q.get('pose')) : null;      // a fixed pose, for look tests
const FL = Q.get('poses') ? JSON.parse(Q.get('poses')).map(k => typeof k === 'string' ? FACES[k] : k) : Q.get('mouths') ? ['closed', 'f', 'teeth', 'ch', 'a', 'e', 'i', 'o', 'u'].map(k => FACES[k]) : Q.get('faces') ? Object.values(FACES) : null;      // look test: second k shows expression k
const pose = (t, t0 = t, full = true) => { man.apply(FL ? { headTurn: +(Q.get('turn') || 0.03), headTilt: -0.02, ...FL[Math.min(FL.length - 1, Math.round(t0))] } : PO || (Q.get('still') ? { ...poseAt(t, t0), headTurn: +(Q.get('turn') || 0.2), headTilt: 0, nod: 0, lean: 0, bodyTurn: 0 } : poseAt(t, t0)), C0, full); man.setBody(Q.get('bt') ? +Q.get('bt') : t); scene.updateMatrixWorld(true); if (man.mesh) { const e = man.mesh.phone.matrixWorld.elements, [w, h, d] = man.mesh.phoneSize; G.uScN.value.set(e[8], e[9], e[10]); G.uScC.value.set(e[12], e[13], e[14]).addScaledVector(G.uScN.value, d / 2); G.uScU.value.set(e[4], e[5], e[6]).multiplyScalar(h / 2); G.uScR.value.set(e[0], e[1], e[2]).multiplyScalar(w / 2); const u = Math.min(1, Math.max(0, (man.mesh.rise() - 0.45) / 0.5)); G.uNear.value = u * u * (3 - 2 * u); } };

/* render */
const FAST = t => !WAIST || t <= LIFT[0] || t >= LIFT[1] ? 1 : t > LIFT[2] && t < LIFT[3] ? 4 : 2;      // while the hand flies up, a frame takes twice the samples, and four times in the few frames in which the bright edge of the phone is fastest: it depends on the time only
const LT = lights(NS * 3, SET.light, false);      // a fast frame goes two or four times through the same lights, so its light is the one of its neighbours
const frac = x => x - Math.floor(x), px = new Uint8Array(4);
function sample(i, NN, L3, wt, ph) {
  const j1 = frac(0.5 + (i + 1) * 0.7548776662), j2 = frac(0.5 + (i + 1) * 0.5698402910), a1 = frac((i + 0.5) * 0.6180339887) * 6.28318, r1 = Math.sqrt((i + 0.5) / NN) * AP;
  setCam(j1 - 0.5, j2 - 0.5, r1 * Math.cos(a1), r1 * Math.sin(a1)); G.uSeed.value = (i * 0.37) % 7.1;
  for (const m of all) { m.material = m.userData.depth; m.visible = m.userData.cast; if (m.userData.hair) m.geometry.setDrawRange(0, m.userData.hair); } G.uWid.value = 2.8;
  for (let k = 0; k < 3; k++) {
    const L = L3[(i % NS) * 3 + k], d = G.uLDir.value[k].set(...L.d), c = L.c.map((c, j) => c - (1 - ph) * L.p[j]), own = ph * (L.p[0] + L.p[1] + L.p[2]) / (c[0] + c[1] + c[2]); G.uLCol.value[k].set(...c); G.uLPh.value.setComponent(k, own); G.uNoHand.value = own > 0.5 ? 1 : 0;      // own: how much of this light is the screen of his phone
    lc.position.set(d.x * RAD, SY + d.y * RAD, d.z * RAD); lc.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); lc.lookAt(0, SY, 0); lc.updateMatrixWorld(); lc.updateProjectionMatrix();
    G.uLMat.value[k].multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse); G.uEye.value.set(d.x, d.y, d.z, 0);
    R.setRenderTarget(sh[k]); R.clear(); R.render(scene, lc);
  }
  for (const m of all) { m.material = m.userData.main; m.visible = true; if (m.userData.hair) m.geometry.setDrawRange(0, Infinity); } G.uWid.value = 1;
  G.uEye.value.set(G.uCam.value.x, G.uCam.value.y, G.uCam.value.z, 1);
  R.setRenderTarget(main); R.clear(); R.render(scene, cam);
  addM.uniforms.uW.value = wt / NN; pass(addM, acc);
}
R.setClearColor(0x000000, 0);      // nothing drawn: alpha 0
const rest = async i => { if (i % 6 === 5) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); await new Promise(r => setTimeout(r, 0)); } };
window.DUR = DUR;
const SUBS = n => WAIST ? Math.max(22, Math.min(128, n)) : 22;      // moments per frame: motion blur of a 180 degree shutter; from the waist up the hand is fast, so each light sample has its own moment
let queue = Promise.resolve();
window.setT = t => queue = queue.then(async () => {
  const NN = NS * FAST(t), SUB = SUBS(NN);
  const part = shotAt(t); RC = frameAt(part, t); if (!HOLES) pass(plates(part, t), far);
  R.setRenderTarget(acc); R.clear(); pose(t); let sub = -1;
  if (SHOTS[part].man) for (let i = 0; i < NN; i++) { const s = Math.floor(i * SUB / NN); if (s !== sub) { sub = s; pose(t + ((s + 0.5) / SUB - 0.5) * 0.5 / 24, t, false); } sample(i, NN, LT, 1, 1); await rest(i); }
  wrM.uniforms.uTex.value = acc.texture; wrM.uniforms.uFirst.value = 1; wrM.uniforms.uD.value.set(1 / 270, 0); pass(wrM, w1); wrM.uniforms.uTex.value = w1.texture; wrM.uniforms.uFirst.value = 0; wrM.uniforms.uD.value.set(0, 1 / 480); pass(wrM, w2); pass(joM, join);      // the glow comes from him only: the plate has its own
  blM.uniforms.uTex.value = acc.texture; blM.uniforms.uTh.value = 2.4; blM.uniforms.uD.value.set(1 / 360, 0); pass(blM, b1);
  blM.uniforms.uTex.value = b1.texture; blM.uniforms.uTh.value = 0; blM.uniforms.uD.value.set(0, 1 / 640); pass(blM, b2);
  pass(finM, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
});
window.CUT = CUT; window.TILL = (t = 0) => letters(shotAt(t), t);      // the boxes of the letters on the monitor in px of the frame, for the check
const plates = await loadPlates({ qm, exp: EXP });
if (HOLES) pass(qm('void main(){ gl_FragColor = vec4(2.2, 0., 2.2, 1.); }', {}), far);      // the test for holes: the shop is magenta
window.READY = true;
