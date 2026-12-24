// Seu Lino: parts, materials and the pose. apply(P, eye) puts the whole character in the pose P; it keeps no state.
import * as THREE from 'three';
import { mix, clamp } from './sdf.js';
import * as M from './model.js';

// Every value is a plain number. 0 is the rest state, 1 the full pose; angles are in radians.
export const POSE = {
  gazeX: 0, gazeY: 0,         // eyes, away from the lens: + is his left / up
  blink: 0,                   // 0 open, 1 closed
  brow: 0,                    // -0.3 frown .. 1 raised
  smile: 0,                   // 0 .. 1
  // the muscles, each side on its own (R = his right). They add to brow and smile.
  browInR: 0, browInL: 0,     // inner end up (kind, worried), - down
  browOutR: 0, browOutL: 0,   // outer end up (surprise, doubt), - down
  furrow: 0,                  // brows together and down (stern, focused)
  smileR: 0, smileL: 0,       // corner of the mouth up and out, with the cheek and the lower lid
  frown: 0,                   // corners down, chin up
  pucker: 0,                  // lips together and forward (o, u)
  open: 0,                    // jaw, 0 closed .. 1 a loud vowel: it turns 12 degrees about its joint and glides forward
  jawSide: 0,                 // chin to his left (+), a little, as in speech
  headTilt: 0, headTurn: 0, nod: 0,   // roll (+ to his left shoulder), yaw (+ to his left), pitch (+ down)
  armR: 0, armL: 0,           // 0 hand in the lap .. 1 raised with the index finger up
  pointR: 0, pointL: 0,       // finger shape: 0 relaxed .. 1 index up
  handRX: 0, handRY: 0, handRZ: 0, handLX: 0, handLY: 0, handLZ: 0,   // small offsets of each wrist
  wristR: 0, wristL: 0,       // bend of the wrist
  breath: 0,                  // -1 out .. 1 in
  lean: 0, bodyTurn: 0        // torso roll and yaw (+ to his left)
};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), U = v => ({ value: v });
const basis = (Y, Z) => { const y = V3(...Y).normalize(), z = V3(...Z); z.addScaledVector(y, -z.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, 0).crossVectors(y, z), y, z)); };
function ik(S, Wr, pole, L1, L2) { const d = Wr.clone().sub(S), D = Math.min(d.length(), (L1 + L2) * 0.995); d.normalize(); const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return S.clone().addScaledVector(d, a).addScaledVector(p, h); }
const LIFT = 0.15;            // the head sits free of the collar, so that the neck shows
const HS = 0.90, NAVY = [0.019, 0.027, 0.044];
const ARM = {
  R: { rest: { w: V3(-1.16, -3.52, 1.58), q: basis([0.79, -0.50, 0.30], [0.08, 0.62, 0.78]), p: V3(-0.98, -0.15, -0.30) }, up: { w: V3(-1.52, -2.08, 1.22), q: basis([0.12, 1, 0.24], [-0.20, 0.26, -0.94]), p: V3(-0.55, -1, 0.0) } },
  L: { rest: { w: V3(1.24, -3.62, 1.22), q: basis([-0.80, -0.52, 0.26], [-0.10, 0.60, 0.80]), p: V3(0.98, -0.15, -0.30) }, up: { w: V3(1.52, -2.08, 1.22), q: basis([-0.12, 1, 0.24], [0.20, 0.26, -0.94]), p: V3(0.55, -1, 0.0) } }
};

export const jawMove = o => ({ a: 0.21 * o, y: -0.050 * o, z: 0.125 * o });
// Expressions as sets of muscles: mix them with numbers in a timeline.
export const FACES = {
  neutral: { smile: 0.16, browInR: 0.12, browInL: 0.10 },
  warm: { smile: 0.85, smileL: 0.12, browInR: 0.20, browInL: 0.24, browOutR: -0.10, browOutL: -0.10 },
  stern: { furrow: 1, browInR: -0.35, browInL: -0.25, browOutR: 0.25, browOutL: 0.12, frown: 0.70 },
  doubt: { browInR: 0.70, browOutR: 1.25, furrow: 0.35, browOutL: -0.45, browInL: -0.55, smileL: 0.45, frown: 0.25 },
  worry: { browInR: 1.05, browInL: 1.0, browOutR: -0.35, browOutL: -0.35, furrow: 0.35, frown: 0.45 },
  surprise: { browInR: 0.95, browInL: 0.85, browOutR: 1.05, browOutL: 0.95, open: 0.70, pucker: 0.95 },
  vowel: { browInR: 0.35, browInL: 0.28, browOutR: 0.25, browOutL: 0.15, open: 1.0, smile: 0.15 },
  aside: { smile: 0.2, browInR: 0.12, browInL: 0.10, gazeX: 0.42, gazeY: 0 },
  down: { smile: 0.2, browInR: 0.05, browInL: 0.05, gazeX: -0.1, gazeY: -0.38 },
  up: { smile: 0.2, browInR: 0.35, browInL: 0.30, gazeX: 0.1, gazeY: 0.30 },
  talk: { browInR: 0.55, browInL: 0.40, browOutR: 0.30, browOutL: 0.10, open: 0.60, smile: 0.30, smileR: 0.10 }
};
export function createCharacter(add, G, opt = {}) {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body, head);
  for (const g of [body, head]) g.matrixAutoUpdate = false;
  add(head, M.headGeo(opt.headStep || 0.0165), 'SKIN HEAD FACE NECK');
  const hair = M.hairGeos(opt.hair || 1);
  add(head, hair.side, 'HAIR'); add(head, hair.brow, 'HAIR FACE'); add(head, hair.must, 'HAIR FACE');
  const jaw = new THREE.Group(); head.add(jaw); const yl = M.MOUTH.y - M.MOUTH.gap;
  add(jaw, M.mesh(M.teeth, [-0.5, -0.09, 0.7], [0.5, 0.09, 1.22], 0.014), 'INMOUTH', { c: [0.62, 0.55, 0.44], r: 0.32 }).position.y = yl;
  add(jaw, M.mesh(M.tongue, [-0.3, -0.12, 0.70], [0.3, 0.20, 1.20], 0.022), 'INMOUTH', { c: [0.50, 0.16, 0.135], r: 0.35 }).position.y = yl;
  { const up = add(head, M.mesh(M.teeth, [-0.5, -0.09, 0.7], [0.5, 0.09, 1.22], 0.014), 'INMOUTH', { c: [0.66, 0.59, 0.48], r: 0.32 }); up.position.set(0, M.MOUTH.y - 0.020, -0.015); up.scale.y = -1; }      // upper teeth: fixed to the skull
  const eyes = [], sph = new THREE.SphereGeometry(M.EYE.r, 96, 72);
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * M.EYE.x, M.EYE.y, M.EYE.z); head.add(e); const m = add(e, sph, 'EYE', { s }), em = new THREE.Matrix4(); m.userData.main.uniforms.uEyeM = U(em); eyes.push([e, em]); }
  glasses(add, head);
  /* clothes */
  const tg = M.mesh(M.cardigan, [-2.0, -4.5, -1.6], [2.0, 0.5, 1.7], 0.034);
  add(body, tg, 'KNIT TORSO', { c: NAVY });
  for (const k of [0.014, 0.030]) add(body, tg, 'KNIT TORSO FUZZ', { c: NAVY, k, nocast: 1 });
  add(body, M.mesh(M.shirt, [-1.1, -2.1, -1.3], [1.1, 0.3, 1.3], 0.034), 'CLOTH SHIRT', { c: [0.66, 0.575, 0.415], s: 330, k: 0.0006, r: 0.75 });
  add(body, M.mesh(M.collar, [-1.0, -0.8, -1.0], [1.0, 0.45, 1.0], 0.016), 'CLOTH', { c: [0.68, 0.595, 0.43], s: 330, k: 0.0006, r: 0.75 });
  add(body, M.mesh(M.tie, [-0.6, -0.65, 0.3], [0.6, 0.05, 1.0], 0.012), 'CLOTH', { c: [0.235, 0.155, 0.034], s: 260, k: 0.0010, r: 0.7 });
  add(body, M.mesh(M.legs, [-2.1, -8.4, -1.6], [2.1, -3.6, 4.0], 0.05), 'CLOTH', { c: [0.086, 0.057, 0.033], s: 230, k: 0.0014, r: 0.8 });
  const bg = M.buttonGeo(), zq = V3(0, 0, 1);
  for (const y of [-1.74, -2.28, -2.82, -3.36, -3.86]) { const [p, n] = M.onFront(M.cardigan, 0, y, 3, 0.012), b = add(body, bg, '', { c: [0.115, 0.110, 0.105], r: 0.42 }); b.position.set(...p); b.quaternion.setFromUnitVectors(zq, V3(...n)); }
  { const [p, n] = M.onFront(M.shirt, 0, -0.93, 3, 0.006), b = add(body, bg, '', { c: [0.60, 0.55, 0.46], r: 0.3 }); b.scale.setScalar(0.62); b.position.set(...p); b.quaternion.setFromUnitVectors(zq, V3(...n)); }
  /* arms and hands */
  const mk = side => { const s = new M.Sleeve(side); add(body, s.geo, 'KNIT USEUV', { c: NAVY }); for (const k of [0.014, 0.030]) add(body, s.geo, 'KNIT USEUV FUZZ', { c: NAVY, k, nocast: 1 }); return s; };
  const slR = mk(-1), slL = mk(1), nailG = M.nailGeo(), step = opt.handStep || 0.017, hR = makeHand(add, body, nailG, step), hL = makeHand(add, body, nailG, step);
  const arm = (K, sg, up, pt, off, wb, sl, hand, relaxed, full) => {
    const A = ARM[K], arc = Math.sin(Math.PI * clamp(up, 0, 1)), w = A.rest.w.clone().lerp(A.up.w, up).add(V3(sg * 0.26 * arc, 0.05 * arc, 0.30 * arc)).add(V3(...off));
    const q = A.rest.q.clone().slerp(A.up.q, clamp(up, 0, 1)); q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(wb, 0, 0)));
    const S = V3(sg * 1.13, -0.64 + 0.07 * up, -0.12), N = V3(sg * 0.40, -0.40, -0.15), E = ik(S, w, A.rest.p.clone().lerp(A.up.p, up), 2.12, 1.86);
    const Yd = V3(0, 1, 0).applyQuaternion(q); sl.update(N, S, E, w, w.clone().addScaledVector(Yd, 0.20), mix(0.7, 1.25, up));
    hand.g.matrix.compose(w.clone().addScaledVector(Yd, 0.30), q, V3(sg * HS, HS, HS)); hand.g.matrixWorldNeedsUpdate = true; if (full) hand.set(M.lerpPose(relaxed, M.POSES.point, clamp(pt, 0, 1)));
  };
  function apply(p0, lens, full = true) {
    const p = { ...POSE, ...p0 };
    // brow and lid work together: closing the eye lets the brow sink, raising the brow opens the eye
    const bi = [p.brow + p.browInR - 0.16 * p.blink, p.brow + p.browInL - 0.16 * p.blink], bo = [p.brow + p.browOutR - 0.22 * p.blink, p.brow + p.browOutL - 0.22 * p.blink], sm = [p.smile + p.smileR, p.smile + p.smileL];
    G.uBi.value.set(...bi); G.uBo.value.set(...bo); G.uSm.value.set(...sm); G.uFu.value = p.furrow; G.uFr.value = p.frown; G.uPu.value = p.pucker; G.uOp.value = p.open;
    const jw = jawMove(p.open); G.uJaw.value.set(jw.a, jw.y, jw.z, 0.06 * p.jawSide);
    { const c = Math.cos(jw.a), s = Math.sin(jw.a), T = M.TMJ, y0 = M.MOUTH.gap * 1.10 * (1 - p.open) - T.y, z0 = -T.z;      // the same turn as the skin of the chin
      jaw.rotation.x = jw.a; jaw.position.set(0.06 * p.jawSide, T.y + jw.y + y0 * c - z0 * s, T.z + jw.z + y0 * s + z0 * c); }
    const br = new THREE.Matrix4().makeTranslation(0, 0.016 * p.breath, 0.012 * p.breath).multiply(new THREE.Matrix4().makeRotationY(p.bodyTurn)).multiply(new THREE.Matrix4().makeRotationZ(p.lean));
    body.matrix.copy(br); body.matrixWorldNeedsUpdate = true; G.uBodyM.value.copy(br);
    const pv = V3(0, 0.45, -0.20), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.nod, p.headTurn - p.bodyTurn, -p.headTilt, 'YXZ'));
    head.matrix.copy(br).multiply(new THREE.Matrix4().makeTranslation(pv.x, pv.y + LIFT, pv.z)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-pv.x, -pv.y, -pv.z)); head.matrixWorldNeedsUpdate = true;
    const tgt = lens.clone().applyMatrix4(head.matrix.clone().invert()); let pit = 0;
    eyes.forEach(([e, em], i) => { const s = i ? 1 : -1, d = tgt.clone().sub(V3(s * M.EYE.x, M.EYE.y, M.EYE.z)); pit = Math.atan2(d.y, Math.hypot(d.x, d.z)) + p.gazeY; e.rotation.set(-pit, Math.atan2(d.x, d.z) + p.gazeX + s * 0.02, 0, 'YXZ'); em.makeRotationFromEuler(e.rotation); });
    // lids: 0 rest, 1 closed; they follow the gaze, the brow and the smile a little
    const up = k => mix(clamp(-0.055 - 0.20 * (0.5 * bi[k] + 0.5 * bo[k]) + 0.05 * sm[k] + 0.10 * p.furrow - (pit > 0 ? 0.72 : 1.05) * pit, -0.24, 0.92), 1, p.blink), lo = k => mix(clamp(0.05 + 0.62 * Math.max(0, sm[k] - 0.16) + 0.14 * p.furrow + 0.95 * pit, -0.35, 0.8), 1, p.blink);
    G.uLidU.value.set(up(0), up(1)); G.uLidL.value.set(lo(0), lo(1));
    arm('R', -1, p.armR, p.pointR, [p.handRX, p.handRY + 0.012 * p.breath, p.handRZ], p.wristR, slR, hR, M.POSES.rest, full);
    arm('L', 1, p.armL, p.pointL, [p.handLX, p.handLY + 0.010 * p.breath, p.handLZ], p.wristL, slL, hL, M.POSES.under, full);
  }
  return { root, apply };
}

function glasses(add, head) {
  const C = [0.020, 0.025, 0.048], o = { c: C, r: 0.42 }, gz = 1.60, GX = 0.662, GY = 2.225, RR = 0.488;
  const bar = (h, p, rot) => { const m = add(head, h, 'SCALEDN', o); m.position.set(...p); if (rot) m.rotation.set(...rot); return m; };
  const box = M.mesh((x, y, z) => M.rboxf(x, y, z, 0.05, 0.045, 0.035, 0.02), [-0.1, -0.1, -0.1], [0.1, 0.1, 0.1], 0.008);
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * GX, GY, gz); g.rotation.set(-0.05, s * 0.10, 0); head.add(g);
    const prof = [], n = 20; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = 0.62; prof.push(new THREE.Vector2(RR + 0.037 * Math.sign(c) * Math.pow(Math.abs(c), k), 0.036 * Math.sign(q) * Math.pow(Math.abs(q), k))); }
    add(g, new THREE.LatheGeometry(prof, 160).rotateX(Math.PI / 2), '', o);
    const l = add(g, new THREE.SphereGeometry(1.9, 40, 24, 0, Math.PI * 2, 0, 0.294).rotateX(Math.PI / 2).translate(0, 0, -1.84), 'LENS', { nocast: 1, m: { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } }); l.renderOrder = 9;
    bar(box, [s * (GX + RR + 0.075), GY + 0.07, gz - 0.075], [0, s * 0.35, 0]);
    // the arm: a flat bar from the hinge to the top of the ear, under the hair at its end
    const pts = [[1.235, GY + 0.07, 1.51], [1.310, GY + 0.060, 1.02], [1.385, GY + 0.045, 0.54], [1.455, GY + 0.020, 0.02], [1.465, GY - 0.07, -0.22], [1.42, GY - 0.33, -0.38]].map(p => V3(s * p[0], p[1], p[2]));
    const cv = new THREE.CatmullRomCurve3(pts), tb = new THREE.TubeGeometry(cv, 60, 0.026, 16), P = tb.attributes.position, N = tb.attributes.normal, q = V3(0, 0, 0);
    for (let i = 0; i <= 60; i++) { cv.getPointAt(i / 60, q); for (let j = 0; j <= 16; j++) { const k = i * 17 + j; P.setY(k, q.y + (P.getY(k) - q.y) * 1.9); N.setY(k, N.getY(k) / 1.9); } }
    add(head, tb, '', { c: [0.050, 0.058, 0.085], r: 0.30 });
  }
  const x = GX - RR - 0.01, b = [[-x, GY + 0.03, gz - 0.02], [-x * 0.62, GY + 0.105, gz + 0.02], [0, GY + 0.13, gz + 0.035], [x * 0.62, GY + 0.105, gz + 0.02], [x, GY + 0.03, gz - 0.02]].map(p => V3(...p));
  add(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(b), 30, 0.038, 16), '', o);
}

function makeHand(add, body, nailG, h) {
  const g = new THREE.Group(); g.matrixAutoUpdate = false; body.add(g); const mesh = add(g, new THREE.BufferGeometry(), 'SKIN HAND'), nails = [], I = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], J = I.map(() => new THREE.Vector4()), Jd = I.map(() => V3(0, 0, 0)), Ju = I.map(() => V3(0, 0, 0)), Jk = I.map(() => 1);
  Object.assign(mesh.userData.main.uniforms, { uJ: U(J), uJd: U(Jd), uJu: U(Ju), uJk: U(Jk) });
  for (let i = 0; i < 5; i++) { const n = add(g, nailG, 'NAIL', { c: [0.505, 0.285, 0.205] }); n.matrixAutoUpdate = false; nails.push(n); }
  return { g, set(pose) { const { m, B } = M.handMesh(pose, h); mesh.geometry.dispose(); mesh.geometry = M.toGeo(m);
    B.J.forEach((j, i) => { J[i].set(...j.p, j.r); Jd[i].set(...j.d); Ju[i].set(...j.u); Jk[i] = j.k; });
    B.nails.forEach((n, i) => { const v = a => V3(...a).multiplyScalar(n.e); nails[i].matrix.makeBasis(v(n.s), v(n.d), v(n.u)).setPosition(V3(...n.c)); nails[i].matrixWorldNeedsUpdate = true; }); } };
}
