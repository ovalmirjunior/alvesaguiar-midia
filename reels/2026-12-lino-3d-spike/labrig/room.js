// The room, shared by style A and style B: floor, three walls, and the pieces of labrig/room.json.
// shot.json "room" gives the size, wall height and colours. room.json "pieces" gives every piece:
//   {kind, file, pos: [x, y, z], rot_deg, scale, recolor, fallback_box: [w, h, d], color, extras}
//   - file: path relative to the spike folder of a .glb, .gltf or .obj, or null (then the fallback box is drawn in `color`; color null = no main box).
//   - pos: the base of the piece. y is the height of its bottom (0 on the floor); x and z are the footprint centre. A loaded model is moved so that the
//     centre of its bounding box in x and z sits at pos and its lowest point at pos.y, so a model needs no offset of its own.
//   - rot_deg: yaw about +y (0 faces +z; 90 faces +x). scale: a number, [sx, sy, sz] or null.
//   - recolor: {<material or mesh name>: "#hex"}: that material becomes a flat colour (its texture is dropped). Every material name of a loaded file should be listed.
//   - extras: primitives drawn with the piece, in the piece frame (not scaled): {shape: box|cyl|plane, size: [w,h,d] | [radius,h] | [w,h], pos: [x,y,z] (centre; y above pos.y),
//     rot_deg: [x,y,z], color, unlit: true for a flat unlit colour, fallback_only: true to draw only while `file` is null}.
// While `file` is null the piece is the fallback box (flat colour from the shot.json notes); the orchestrator fills `file` when a model exists.
import * as THREE from 'three';
import { loadGLTF } from './gltf.js';
import { loadOBJ } from './obj.js';

const RAD = Math.PI / 180;

function primitiveMesh(e) {
  let geo;
  if (e.shape === 'box') geo = new THREE.BoxGeometry(...e.size);
  else if (e.shape === 'cyl') geo = new THREE.CylinderGeometry(e.size[0], e.size[0], e.size[1], e.segments || 12);
  else if (e.shape === 'plane') geo = new THREE.PlaneGeometry(...e.size);
  else throw new Error('unknown extra shape ' + e.shape);
  const mat = e.unlit ? new THREE.MeshBasicMaterial({ color: e.color }) : new THREE.MeshStandardMaterial({ color: e.color, roughness: 1, metalness: 0, flatShading: true });
  const m = new THREE.Mesh(geo, mat);
  m.position.fromArray(e.pos); if (e.rot_deg) m.rotation.set(e.rot_deg[0] * RAD, e.rot_deg[1] * RAD, e.rot_deg[2] * RAD);
  if (!e.unlit) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}

async function loadModel(url) {
  const ext = url.split('.').pop().toLowerCase();
  if (ext === 'obj') return (await loadOBJ(url)).scene;
  if (ext === 'glb' || ext === 'gltf') return (await loadGLTF(url)).scene;
  throw new Error('unsupported furniture file type: ' + url);
}

export async function buildRoom(shot, roomJson, base) {
  const R = shot.room, [w, d] = R.size_m, H = R.wall_h_m;
  const g = new THREE.Group(); g.name = 'room';
  const lam = c => new THREE.MeshLambertMaterial({ color: c });
  const glow = R.side_wall_glow || 0;      // soft bounce on the side walls: the wall colour added as emissive (A2; the key and fill only graze them)
  const plane = (pw, ph, color, pos, ry, name, g0 = 0) => {
    const mat = g0 ? new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: g0 }) : lam(color);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat); m.position.set(...pos); m.rotation.y = ry; m.receiveShadow = true; m.name = name; g.add(m); return m;
  };
  // floor: a plane in XZ, room origin at the floor centre, +z toward the camera, back wall at z = -d/2
  const floor = plane(w, d, R.floor_color, [0, 0, 0], 0, 'floor'); floor.rotation.x = -Math.PI / 2;
  plane(w, H, R.wall_colors.back, [0, H / 2, -d / 2], 0, 'wall_back');
  plane(d, H, R.wall_colors.left, [-w / 2, H / 2, 0], Math.PI / 2, 'wall_left', glow);
  plane(d, H, R.wall_colors.right, [w / 2, H / 2, 0], -Math.PI / 2, 'wall_right', glow);

  const furniture = new THREE.Group(); furniture.name = 'furniture'; g.add(furniture);
  const info = { pieces: [], unmatched: [] };
  for (const p of roomJson.pieces) {
    const piece = new THREE.Group(); piece.name = p.kind;
    piece.position.fromArray(p.pos); piece.rotation.y = (p.rot_deg || 0) * RAD;
    const isModel = !!p.file;
    if (isModel) {
      const model = await loadModel(base + p.file);
      const s = p.scale == null ? [1, 1, 1] : Array.isArray(p.scale) ? p.scale : [p.scale, p.scale, p.scale];
      model.scale.set(...s); model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model), c = box.getCenter(new THREE.Vector3());
      model.position.set(-c.x, -box.min.y, -c.z);
      const size = box.getSize(new THREE.Vector3());
      model.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          const hex = p.recolor && (p.recolor[m.name] ?? p.recolor[o.name]);
          if (hex) { m.color.set(hex); m.map = null; m.vertexColors = false; m.needsUpdate = true; }
          else info.unmatched.push(p.kind + ':' + (m.name || o.name));
          m.roughness = 1; m.metalness = 0;
        }
      });
      piece.add(model);
      info.pieces.push({ kind: p.kind, file: p.file, size_m: size.toArray().map(v => +v.toFixed(3)) });
    } else if (p.color) {
      const [bw, bh, bd] = p.fallback_box;
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), new THREE.MeshStandardMaterial({ color: p.color, roughness: 1, metalness: 0, flatShading: true }));
      m.position.y = bh / 2; m.castShadow = true; m.receiveShadow = true; m.name = p.kind + '_fallback';
      piece.add(m);
      info.pieces.push({ kind: p.kind, file: null, size_m: p.fallback_box });
    } else info.pieces.push({ kind: p.kind, file: null, size_m: null });
    for (const e of p.extras || []) {
      if (e.fallback_only && isModel) continue;
      const m = primitiveMesh({ ...e, pos: [e.pos[0], e.pos[1], e.pos[2]] }); piece.add(m);
    }
    furniture.add(piece);
  }
  return { group: g, furniture, info };
}
