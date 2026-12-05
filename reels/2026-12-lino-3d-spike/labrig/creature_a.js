// Style A creature: blocky parts built in code from labrig/style-a.json (conventions: scratch/lino-3d/fable/NOTES.md "Conventions the builder needs").
// - Right-handed, y up, the creature faces +z, its left side is +x (`_l`).
// - Part frame = translate(joint), then rotate(rot_deg, Euler XYZ). A child's `joint` is expressed in its parent's part frame, so a child inherits the parent's rotation.
// - The shape sits at `offset` inside the part frame. Joint angles ADD to rot_deg.
// - Cylinder and cone axes are local y (three.js default); a cylinder is CylinderGeometry(rTop, rBottom, height, segments); shell_* use rot_deg [90,0,0].
// - Positive x rotation opens a jaw downward and tips a head forward; negative x swings an arm forward.
// - Eyelids are drawn closed with the pivot on the top edge: open = scale_y 0.10 (capybara) or 0.30 (tortoise); a blink scales to 1.0 and back.
// - breath_amp = peak scale change of the `chest` shape on x and z (the shape only, children keep their size); sway_deg = peak roll of `hips` at half the breath rate.
import * as THREE from 'three';
import { NECK_SHARE, NECK_COUNTS_A } from './beats.js';

const RAD = Math.PI / 180;
const EYELID_OPEN = { capybara: 0.10, tortoise: 0.30 };
const BREATH_PHASE = { capybara: 0.0, tortoise: 0.37 };   // seconds; keeps the two idles out of step

function geometry(p) {
  const s = p.size;
  if (p.shape === 'box') return new THREE.BoxGeometry(s[0], s[1], s[2]);
  if (p.shape === 'cylinder') return new THREE.CylinderGeometry(s[0], s[1], s[2], s[3]);
  if (p.shape === 'cone') return new THREE.ConeGeometry(s[0], s[1], s[2]);
  throw new Error('unknown shape ' + p.shape);
}

export function buildStyleA(name, def, shot) {
  const root = new THREE.Group(); root.name = name;
  const cast = shot.cast[name];
  root.position.set(cast.mark[0], 0, cast.mark[1]);
  root.rotation.y = cast.facing_deg * RAD;
  const parts = {};
  for (const p of def.parts) {
    const group = new THREE.Group(); group.name = p.id;
    group.position.fromArray(p.joint);
    const mat = new THREE.MeshLambertMaterial({ color: p.color, flatShading: true });
    const mesh = new THREE.Mesh(geometry(p), mat); mesh.name = p.id + '_shape';
    mesh.position.fromArray(p.offset); mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    parts[p.id] = { def: p, group, mesh, base: p.rot_deg.slice() };
    group.rotation.set(p.rot_deg[0] * RAD, p.rot_deg[1] * RAD, p.rot_deg[2] * RAD, 'XYZ');
    (p.parent ? parts[p.parent].group : root).add(group);
  }
  const idle = def.idle, mouthDef = def.mouth, open = EYELID_OPEN[name];
  const hasNeck = !!parts.neck, neckShare = hasNeck && NECK_COUNTS_A[name] ? NECK_SHARE[name] : 0;
  const chestY0 = parts.chest.def.joint[1];
  const chestSize = parts.chest.def.size;

  // set the rotation of a part to base + delta (degrees, per Euler axis)
  const rot = (id, dx = 0, dy = 0, dz = 0) => { const q = parts[id]; if (!q) return; const b = q.base; q.group.rotation.set((b[0] + dx) * RAD, (b[1] + dy) * RAD, (b[2] + dz) * RAD, 'XYZ'); };

  // pose(t, B, mouth): B = beats.state(name, t), mouth = 0..1
  function pose(t, B, mouth) {
    // idle: breath on the chest shape, sway on the hips
    const ph = t + BREATH_PHASE[name];
    const breath = Math.sin(2 * Math.PI * idle.breath_hz * ph);
    parts.chest.mesh.scale.set(1 + idle.breath_amp * breath, 1, 1 + idle.breath_amp * breath);
    const sway = idle.sway_deg * Math.sin(Math.PI * idle.breath_hz * ph);
    rot('hips', 0, 0, sway);
    // body channel: shell_settle (chest pitches 3 deg forward and drops 0.015 m, the neck counter-rotates so the head stays level)
    rot('chest', 3 * B.settle, 0, 0);
    parts.chest.group.position.y = chestY0 - 0.015 * B.settle;
    // head offset and gaze
    const yawNeck = B.yaw * neckShare, yawHead = B.yaw - yawNeck, pitchNeck = B.pitch * neckShare, pitchHead = B.pitch - pitchNeck;
    if (hasNeck) rot('neck', pitchNeck - 3 * B.settle, yawNeck, 0);
    rot('head', pitchHead, yawHead, B.roll);
    // eyes
    const lid = open + (1 - open) * B.blink;
    for (const s of ['l', 'r']) parts['eyelid_' + s].group.scale.set(1, lid, 1);
    // arms: the upstage arm gesture
    const g = B.gesture, s = g.side;
    rot('arm_' + s, g.shoulder, 0, 0); rot('forearm_' + s, g.forearm, 0, 0);
    rot(parts['paw_' + s] ? 'paw_' + s : 'hand_' + s, g.hand, 0, 0);
    // mouth: the jaw part rotates about x
    rot(mouthDef.part, (mouthDef.closed + (mouthDef.open - mouthDef.closed) * mouth), 0, 0);
  }
  return { root, parts, pose };
}
