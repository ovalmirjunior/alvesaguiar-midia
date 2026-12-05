// Style B: low-poly toon meshes from Meshy (GLB) with an inverted-hull outline.
// - Look: MeshToonMaterial with a 3-step gradient map and the GLB base colour texture; a second mesh per mesh with a BackSide dark #0A0C10 material whose vertex
//   shader pushes each vertex along its normal (a SkinnedMesh outline shares the skeleton of its mesh, so it follows the bones).
//   The outline normals are welded by position, so a flat-shaded low-poly mesh gets no gaps at its hard edges.
// - Motion: the Idle clip is driven with AnimationMixer.setTime(t) (absolute time, no delta); then the beat layer rotates bones by name on top
//   (Neck, Head, Spine, the upstage arm), in the creature frame, so it does not depend on the local axes of the rig.
// - Mouth: a dark flattened box attached to the head bone (style-b.json: bone, offset, size, color), scaled on y by MOUTH(t).
import * as THREE from 'three';
import { loadGLTF } from './gltf.js';
import { NECK_SHARE } from './beats.js';

const RAD = Math.PI / 180;
export const OUTLINE_COLOR = 0x0A0C10;

let gradient = null;
function gradientMap() {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([105, 185, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter; gradient.generateMipmaps = false; gradient.needsUpdate = true;
  }
  return gradient;
}

// geometry copy whose normals are averaged over the vertices that share one position
function weldedNormals(geo) {
  const g = geo.clone(), P = g.attributes.position, N = g.attributes.normal, key = new Map();
  const k = i => Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4);
  const sum = new Float32Array(P.count * 3), ids = new Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const kk = k(i); let e = key.get(kk); if (!e) { e = [0, 0, 0]; key.set(kk, e); }
    e[0] += N.getX(i); e[1] += N.getY(i); e[2] += N.getZ(i); ids[i] = e;
  }
  const out = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const e = ids[i], l = Math.hypot(e[0], e[1], e[2]) || 1; out[i * 3] = e[0] / l; out[i * 3 + 1] = e[1] / l; out[i * 3 + 2] = e[2] / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}

function outlineMaterial(thickness) {
  const m = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
  m.userData.uOutline = { value: thickness };
  m.onBeforeCompile = sh => {
    sh.uniforms.uOutline = m.userData.uOutline;
    sh.vertexShader = 'uniform float uOutline;\n' + sh.vertexShader.replace('#include <skinning_vertex>',
      `#include <skinning_vertex>
       #ifdef USE_SKINNING
         transformed += normalize( objectNormal ) * uOutline;
       #else
         transformed += normalize( normal ) * uOutline;
       #endif`);
  };
  return m;
}

// Convert every mesh under `root` to toon plus outline. thickness in metres (world units).
// palette = {edges: [e0..e5], colors: [7 hex]}: after the texture is sampled, its sRGB-encoded luma picks one flat ramp colour (a brand-guide ramp plus Noite and Claro),
// so the toon light works on brand colours only. colors[i] where luma < edges[i]; the last colour above the last edge.
function applyPalette(mat, palette) {
  const edges = palette.edges, cols = palette.colors.map(h => new THREE.Color(h));
  mat.onBeforeCompile = sh => {
    sh.uniforms.uEdges = { value: edges.slice() }; sh.uniforms.uPal = { value: cols };
    sh.fragmentShader = `uniform float uEdges[${edges.length}];\nuniform vec3 uPal[${cols.length}];\n` + sh.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
       {
         vec3 s = pow( max( diffuseColor.rgb, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
         float L = dot( s, vec3( 0.2126, 0.7152, 0.0722 ) );
         int k = 0;
         for ( int i = 0; i < ${edges.length}; i ++ ) if ( L >= uEdges[ i ] ) k = i + 1;
         diffuseColor.rgb = uPal[ k ];
       }`);
  };
  mat.customProgramCacheKey = () => 'pal' + edges.join(',') + palette.colors.join(',');
}

export function toonify(root, thickness, palette = null) {
  root.updateMatrixWorld(true);
  const meshes = []; root.traverse(o => { if (o.isMesh && !o.userData.isOutline) meshes.push(o); });
  for (const o of meshes) {
    const old = o.material;
    const toon = m => { const t = new THREE.MeshToonMaterial({ name: m.name, color: m.color.clone(), map: m.map || null, gradientMap: gradientMap(), side: m.side, vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest }); if (palette && m.map) applyPalette(t, palette); return t; };
    o.material = Array.isArray(old) ? old.map(toon) : toon(old);
    const ws = new THREE.Vector3().setFromMatrixScale(o.matrixWorld);
    const oMat = outlineMaterial(thickness / Math.max(1e-6, (ws.x + ws.y + ws.z) / 3));
    const geo = weldedNormals(o.geometry);
    const ol = o.isSkinnedMesh ? new THREE.SkinnedMesh(geo, Array.isArray(old) ? old.map(() => oMat) : oMat) : new THREE.Mesh(geo, Array.isArray(old) ? old.map(() => oMat) : oMat);
    ol.userData.isOutline = true; ol.name = o.name + '_outline';
    ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale);
    ol.frustumCulled = false; ol.castShadow = false; ol.receiveShadow = false;
    o.parent.add(ol);
    if (o.isSkinnedMesh) ol.bind(o.skeleton, o.bindMatrix);
  }
  return meshes.length;
}

// ---------- bone lookup: names with and without the "mixamorig:" prefix, any case
const normName = s => s.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, '');
function boneIndex(root) {
  const m = new Map(); root.traverse(o => { if (o.isBone) { const k = normName(o.userData.gltfName || o.name); if (!m.has(k)) m.set(k, o); } });
  return m;
}
const find = (idx, names) => { for (const n of names) { const b = idx.get(normName(n)); if (b) return b; } return null; };

const BONES = {
  neck: ['Neck', 'Neck1', 'Neck_01'], head: ['Head'], spine: ['Spine', 'Spine1', 'Spine01', 'Spine_01'],
  arm: s => [s + 'Arm', s + 'UpperArm', s + 'Shoulder'], forearm: s => [s + 'ForeArm', s + 'LowerArm', s + 'Elbow'], hand: s => [s + 'Hand', s + 'Wrist'],
};

// Mouth from the mesh: the vertices weighted (>= 0.5) to the head bone, in the head bone's local frame (forward = +z, up = +y, as the Mixamo rig and the `headfront` joint show).
// The front slice (the front `front_frac` of the head depth) gives the muzzle; the mouth line sits at y_frac of that slice's height, its width is the slice's half-width at that
// height (the dark ellipsoid pokes slightly out of both sides so the line reads in a three-quarter view), its length is len_frac of the head depth and its front end is flush with the muzzle front.
function findMouth(mesh, headBone, k) {
  // the head bone and every bone below it (Meshy adds a `headfront` joint for the muzzle) count as the head
  const sk = mesh.skeleton, j = sk.bones.indexOf(headBone), under = new Set(); headBone.traverse(o => { const i = sk.bones.indexOf(o); if (i >= 0) under.add(i); });
  const P = mesh.geometry.attributes.position, SI = mesh.geometry.attributes.skinIndex, SW = mesh.geometry.attributes.skinWeight;
  const inv = sk.boneInverses[j], v = new THREE.Vector3(), pts = [];
  for (let i = 0; i < P.count; i++) {
    let w = 0; for (let c = 0; c < 4; c++) if (under.has(SI.getComponent(i, c))) w += SW.getComponent(i, c);
    if (w < 0.5) continue;
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(inv); pts.push(v.toArray());
  }
  if (pts.length < 10) throw new Error('no vertices weighted to the head bone');
  let zmin = 1e9, zmax = -1e9; for (const p of pts) { zmin = Math.min(zmin, p[2]); zmax = Math.max(zmax, p[2]); }
  const depth = zmax - zmin, front = pts.filter(p => p[2] >= zmax - k.front_frac * depth);
  let ymin = 1e9, ymax = -1e9; for (const p of front) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
  const ym = ymin + k.y_frac * (ymax - ymin), band = 0.12 * (ymax - ymin);
  let half = 0, zfront = -1e9; for (const p of pts) if (Math.abs(p[1] - ym) <= band) { half = Math.max(half, Math.abs(p[0])); }
  for (const p of front) if (Math.abs(p[1] - ym) <= band) zfront = Math.max(zfront, p[2]);
  if (zfront < -1e8) zfront = zmax;
  // slope of the mouth line: along the front 45% of the head depth, 8 slices in z; in each, the line sits y_frac of the way from the lowest to the highest vertex; least squares of y on z
  const N = 8, z0 = zmax - 0.45 * depth, mid = [];
  for (let b = 0; b < N; b++) {
    const lo = z0 + (zmax - z0) * b / N, hi = z0 + (zmax - z0) * (b + 1) / N, sl = pts.filter(p => p[2] >= lo && p[2] < hi + (b === N - 1 ? 1e-6 : 0));
    if (sl.length < 3) continue; let a0 = 1e9, a1 = -1e9; for (const p of sl) { a0 = Math.min(a0, p[1]); a1 = Math.max(a1, p[1]); }
    mid.push([(lo + hi) / 2, a0 + k.y_frac * (a1 - a0)]);
  }
  let slope = 0, icpt = ym;
  if (mid.length >= 3) { const n = mid.length, sz = mid.reduce((q, m) => q + m[0], 0), sy = mid.reduce((q, m) => q + m[1], 0), szz = mid.reduce((q, m) => q + m[0] * m[0], 0), szy = mid.reduce((q, m) => q + m[0] * m[1], 0);
    slope = (n * szy - sz * sy) / (n * szz - sz * sz); icpt = (sy - slope * sz) / n; }
  return { y: ym, zfront, half: half * (k.half_scale || 1), len: k.len_frac * depth, depth, slope, icpt, tilt_deg: Math.atan(-slope) * 180 / Math.PI, nverts: pts.length, front_n: front.length, box: { zmin, zmax, ymin, ymax } };
}

export async function buildStyleB(name, spec, shot, base) {
  const cast = shot.cast[name];
  const fetchGLB = async f => { try { return await loadGLTF(f.startsWith('/') ? f : base + f); } catch (e) { throw new Error(name + ': ' + e.message); } };
  const rigged = await fetchGLB(spec.rigged_glb);
  const idle = spec.idle_glb === spec.rigged_glb ? rigged : await fetchGLB(spec.idle_glb);
  if (!idle.animations.length) throw new Error(name + ': no animation clip in ' + spec.idle_glb);
  const clip = idle.animations[0];

  const root = new THREE.Group(); root.name = name;      // placed at the mark after the fit, so the fit boxes are in the creature frame
  const holder = new THREE.Group(); holder.add(rigged.scene); root.add(holder);

  const mixer = new THREE.AnimationMixer(rigged.scene);
  mixer.clipAction(clip).play();
  mixer.setTime(0); root.updateMatrixWorld(true);
  // fit: scale so the height equals height_m (style-a.json) and stand on the floor (computed once at t = 0, the rest of the Idle clip)
  const box = new THREE.Box3().setFromObject(rigged.scene), size = box.getSize(new THREE.Vector3());
  const k = size.y > 0 ? (spec.height_m || cast.height_m) / size.y : 1;
  holder.scale.setScalar(k); root.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(rigged.scene), c2 = box2.getCenter(new THREE.Vector3());
  holder.position.set(-c2.x, -box2.min.y, -c2.z); root.updateMatrixWorld(true);
  rigged.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.position.set(cast.mark[0], 0, cast.mark[1]); root.rotation.y = cast.facing_deg * RAD; root.updateMatrixWorld(true);
  toonify(root, 0.012, spec.palette || null);

  const idx = boneIndex(rigged.scene);
  const arms = {};
  for (const [k2, side] of [['l', 'Left'], ['r', 'Right']]) arms[k2] = { arm: find(idx, BONES.arm(side)), forearm: find(idx, BONES.forearm(side)), hand: find(idx, BONES.hand(side)) };
  const bones = { neck: find(idx, BONES.neck), head: find(idx, BONES.head), spine: find(idx, BONES.spine), ...Object.fromEntries(['l', 'r'].flatMap(k2 => Object.entries(arms[k2]).map(([n, b]) => [n + '_' + k2, b]))) };
  if (!bones.head) throw new Error(name + ': no head bone in ' + spec.rigged_glb + ' (bones: ' + [...idx.keys()].join(', ') + ')');
  const rest = new Map(); for (const b of Object.values(bones)) if (b) rest.set(b, b.quaternion.clone());
  // Meshy's Idle is a big stretch and look-around (torso twist of +-50 degrees, head swinging +-100 degrees), which would fight the staged gaze beats. Every bone is damped toward
  // its pose at Idle t = 0: pose = slerp(pose at t=0, Idle(t), w); w = idle_weight.body (0.3 default), .head for the neck and head bones, so the beats own the gaze.
  const IW = Object.assign({ body: 0.3, head: 0.08 }, spec.idle_weight || {});
  const allBones = skinned0().skeleton.bones;
  function skinned0() { let m = null; rigged.scene.traverse(o => { if (o.isSkinnedMesh && !o.userData.isOutline && !m) m = o; }); return m; }
  const damped = allBones.map(b => ({ b, q: b.quaternion.clone(), p: b.position.clone(), w: /^(head|neck|headtopend|headfront)$/.test(normName(b.userData.gltfName || b.name)) ? IW.head : IW.body }));
  // AnimationMixer writes a bone only when the clip value changed since its last write, so a bone that the beats moved would keep that move on a repeated or unchanged value.
  // To make the frame a pure function of t: every bone is put back to what the mixer last wrote (mixSnap) before setTime, and the new mixer output is snapshotted after it.
  const mixSnap = allBones.map(b => ({ b, q: b.quaternion.clone(), p: b.position.clone() }));
  const restoreMix = () => { for (const e of mixSnap) { e.b.quaternion.copy(e.q); e.b.position.copy(e.p); } };
  const takeMix = () => { for (const e of mixSnap) { e.q.copy(e.b.quaternion); e.p.copy(e.b.position); } };
  const tq = new THREE.Quaternion(), tp = new THREE.Vector3();
  const damp = () => { for (const e of damped) { tq.copy(e.b.quaternion); tp.copy(e.b.position); e.b.quaternion.copy(e.q).slerp(tq, e.w); e.b.position.copy(e.p).lerp(tp, e.w); } };

  // mouth: dark flattened ellipsoid on the head bone, placed from the mesh
  const skinned = []; rigged.scene.traverse(o => { if (o.isSkinnedMesh && !o.userData.isOutline) skinned.push(o); });
  const M = findMouth(skinned[0], bones.head, spec.mouth);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: spec.mouth.color }));
  mouth.name = 'mouth'; mouth.renderOrder = 2;
  const az = M.len / 2, ax = M.half * 1.04 + 0.004;
  const zc = M.zfront - az * (spec.mouth.back || 1.3);
  mouth.position.set(0, M.icpt + M.slope * zc, zc);
  mouth.rotation.x = Math.atan(-M.slope);                                         // the line follows the slope of the muzzle
  bones.head.add(mouth);
  const lineH = spec.mouth.line_h, openH = spec.mouth.open_h;

  const qRoot = new THREE.Quaternion(), qPar = new THREE.Quaternion(), dq = new THREE.Quaternion(), tmp = new THREE.Quaternion(), e = new THREE.Euler();
  // rotate a bone by (pitch, yaw, roll) degrees expressed in the creature frame, on top of its current pose
  function turn(bone, pitch, yaw, roll) {
    if (!bone || (!pitch && !yaw && !roll)) return;
    root.getWorldQuaternion(qRoot); bone.parent.getWorldQuaternion(qPar);
    dq.setFromEuler(e.set(pitch * RAD, yaw * RAD, roll * RAD, 'XYZ'));
    tmp.copy(qRoot).multiply(dq).multiply(qRoot.clone().invert());              // delta in world axes
    bone.quaternion.premultiply(qPar.clone().invert().multiply(tmp).multiply(qPar));
    bone.updateWorldMatrix(false, true);
  }
  // No-contact limiter (shot.json notes: a 0.60 m cylinder around the mark). Meshy's Idle holds the arms wide of the body and swings them, so after the beats are applied
  // each arm chain (arm, forearm, hand and the fingers) is measured on its skinned vertices; when the farthest passes `reach_limit_m`, the arm bone is turned about the creature's
  // roll or pitch axis by the smallest step (4 degrees apart, up to 40) in whichever of the four directions brings it inside. A pure function of the pose, so of t.
  const limit = (spec.reach_limit_m || 0.58);
  const chain = {};
  for (const k2 of ['l', 'r']) {
    const ab = arms[k2].arm, ids = new Set(); ab.traverse(o => { const i = skinned[0].skeleton.bones.indexOf(o); if (i >= 0) ids.add(i); });
    const P = skinned[0].geometry.attributes.position, SI = skinned[0].geometry.attributes.skinIndex, SW = skinned[0].geometry.attributes.skinWeight, list = [];
    for (let i = 0; i < P.count; i++) { let w = 0; for (let c = 0; c < 4; c++) if (ids.has(SI.getComponent(i, c))) w += SW.getComponent(i, c); if (w >= 0.5) list.push(i); }
    chain[k2] = list;
  }
  const vv = new THREE.Vector3(), saveQ = new THREE.Quaternion();
  const armReach = k2 => { let m = 0; const sm = skinned[0]; sm.updateMatrixWorld(true);
    for (const i of chain[k2]) { sm.getVertexPosition(i, vv).applyMatrix4(sm.matrixWorld); m = Math.max(m, Math.hypot(vv.x - root.position.x, vv.z - root.position.z)); } return m; };
  const DIRS = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];                    // (pitch, yaw, roll) unit steps in the creature frame
  function limitArm(A) {
    const k2 = A === arms.l ? 'l' : 'r';
    if (armReach(k2) <= limit) return;
    saveQ.copy(A.arm.quaternion);
    let best = null;
    for (let mag = 4; mag <= 40 && !best; mag += 4) {
      let bd = null, br = 1e9;
      for (const d of DIRS) { A.arm.quaternion.copy(saveQ); A.arm.updateWorldMatrix(false, true); turn(A.arm, d[0] * mag, 0, d[2] * mag); const r = armReach(k2); if (r < br) { br = r; bd = d; } }
      if (br <= limit) best = { d: bd, mag };
    }
    A.arm.quaternion.copy(saveQ); A.arm.updateWorldMatrix(false, true);
    if (!best) best = { d: DIRS[0], mag: 40 };
    turn(A.arm, best.d[0] * best.mag, 0, best.d[2] * best.mag);
    limited[k2] = best;
  }
  const limited = {};
  const neckShare = bones.neck ? NECK_SHARE[name] : 0;
  function pose(t, B, mouthV) {
    restoreMix(); mixer.setTime(t); takeMix(); damp(); root.updateMatrixWorld(true);   // the Idle clip, absolute time, damped
    turn(bones.spine, 3 * B.settle, 0, 0);
    turn(bones.neck, B.pitch * neckShare - 3 * B.settle, B.yaw * neckShare, 0);
    turn(bones.head, B.pitch * (1 - neckShare), B.yaw * (1 - neckShare), B.roll);
    const g = B.gesture;
    const A = arms[g.side];                                                      // the upstage arm of this creature (capybara left, tortoise right)
    turn(A.arm, g.shoulder, 0, 0); turn(A.forearm, g.forearm, 0, 0); turn(A.hand, g.hand, 0, 0);
    limitArm(arms.l); limitArm(arms.r);
    // closed: a short, narrow thin line inside the muzzle outline; open: full width and length, the opening grows on y
    const k = Math.min(1, mouthV * 2);
    mouth.scale.set(ax * (0.78 + 0.22 * k), (lineH + openH * mouthV) / 2, az * (0.65 + 0.35 * k));
    pose.limited = { ...limited }; for (const k2 in limited) delete limited[k2];
  }
  const idlePose = t => { restoreMix(); mixer.setTime(t); takeMix(); damp(); root.updateMatrixWorld(true); };      // the Idle clip alone (debug)
  return { root, pose, idlePose, boneObjects: bones, bones: Object.fromEntries(Object.entries(bones).map(([n, v]) => [n, v ? v.userData.gltfName || v.name : null])), fitScale: k, clip: clip.name, clipDuration: clip.duration,
    mouthInfo: { ...M, ax, az, lineH, openH, local_units_per_m: 1 / k } };
}
