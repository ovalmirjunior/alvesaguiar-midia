// The young man: the numbers of his likeness, parts, materials and the pose. apply(P, eye) puts the whole character in the pose P; it keeps no state.
import * as THREE from 'three';
import { mix, clamp } from './sdf.js';
import * as M from './model.js';
import * as SH from './shaders.js';
import { createBody } from './bodyman.js';

// The likeness. Lengths are in units (1 unit is about 61 mm of a real head); x is the distance from the middle line, y goes up from the neck base.
// "×" marks a factor: 1 is the size of this draft. Colours are linear RGB. To try a value without an edit: ?look={"noseWidth":1.1} (percent-encoded).
export const LOOK = {
  /* head */
  headScale: 0.87,        // x the whole head against the body
  headWidth: 1.0,        // x brain case, temples and cheekbones
  headLength: 1.00,       // x the skull above and the jaw below the eyes
  foreheadHeight: 0.97,   // x from the brow to the crown
  neckLength: -0.15,       // how far the head stands above the shoulders
  neckWidth: 1.49,        // x
  /* lower face */
  jawWidth: 0.895,         // half distance between the jaw angles, on the skin
  jawY: 1.165,            // height of the bone at the jaw angles: lower is squarer
  chinY: 0.450,            // height of the lower edge of the chin
  chinWidth: 1.0,        // x
  chinForward: 0.00,
  cheek: 1.0,            // x fullness of the young cheek
  cheekbone: 1.00,        // x
  cheekboneY: 1.90,
  cheekHollow: 1.0,
  cheekLine: 1.0,        // x a clear cheekbone with a slight hollow under it; it works with bones only
  /* the bones under the skin: 0 the round face of rounds 2 and 3 .. 1 the skin rests on the bones. The presets a and b of SKULLS set these values */
  bones: 0,
  asym: 0,               // 0 the same left and right .. 1: fixed small differences (UNEVEN in head.js): left jaw angle 2.5 mm lower, right cheekbone 1.5 mm fuller, right brow ridge 1.6 mm higher, bridge of the nose 1.8 mm to his left, one front tooth turned
  cheekPlane: 0, jawPlane: 0,       // units: + more flesh on the plane from cheekbone to chin corner, and on the body of the jaw
  jawCorner: 0.022, archOut: 0.022, chinCorner: 0.042, jawRim: 0.013, jawSide: 0.042,      // how much the jaw angle, the arch of the cheekbone, the two corners of the chin and the lower edge of the jaw stand out
  cheekShade: 0.08,
  chinForm: 0, chinPad: 0.028, chinTurn: 0.70,           // 0 .. 1: chin and jaw are one curve, seen from above; how far the pad of the chin stands out; how much rounder the turn to the underside is there
  /* soft layers */
  bodyFat: 1.0,           // 0 lean (about 10 percent) .. 1 average (15 to 20 percent): the depth of the soft layer on cheek, jaw and throat
  malarFat: 1, buccal: 1, masseter: 1, temporalis: 1, zygomaticus: 0.000, corrugator: 0.004, browFat: 0.006, eyeRing: 0.0, mouthMound: 1.00, mentalis: 0.004, chinSoft: 1, smileCheek: 1.15,
  /* neck and hands */
  neckMuscle: 0.40, larynx: 0.55, collarbone: 0.40, trapezius: 0.85, handTendon: 0.35, handVein: 0.12, temple: 1.0,
  /* hair */
  hairStyle: 'wavy',      // 'wavy', 'fringe' (straight, falls to one side) or 'crop' (short sides, brushed up on top)
  hairline: 3.37,         // height of the hairline in the middle of the forehead
  hairRecede: 0.05,       // how much higher the two corners of the hairline stand
  hairMess: 1.0,          // 0 combed .. 2 wild
  hairPeak: -0.02,        // the middle of the hairline: - a point, + a curve
  hairNape: 1.36,         // height of the lower edge at the nape
  hairVolume: 0.300,       // height of the hair on top
  templeRecess: 1.4,     // how far the hair goes back at the temples
  hairSideVolume: 0.048,  // thickness at the sides
  hairLength: 1.6,       // length on top
  hairSweep: 0.35,        // to one side: + his left
  hairPart: -0.46,        // x of the whorl on the crown
  hairCurl: 0.13, hairCurls: 8,     // size and number of the waves
  fringeY: 3.15,          // how low the hair falls on the forehead
  fringeSlope: 0.0,      // lower on one side: - lower on his left
  hairSideY: 2.96, hairBackY: 2.74,        // how low the long hair falls beside the head; under it the sides are short
  hairForward: 0.30, fringeDrop: 0.20, fringeOpen: 0.26, hairLift: 1.0,      // front hair: forward, down, and how open it stays at the part
  looseLocks: [[-0.06, 0.62, 1.05, -1.5]],      // single locks on the forehead: x, length, direction, bend
  hairColor: [0.0150, 0.0080, 0.0048],
  hairGloss: 1.15,         // x shine
  /* eyebrows */
  browY: 2.63, browThickness: 1.02, browAngle: -0.02, browArch: 0.045, browGap: 0.165, browLength: 0.675, browRidge: 0.5,
  browDrop: 0.128,        // how far the hair of the brow stands under the ridge of the bone (browY)
  browColor: [0.0220, 0.0114, 0.0068],
  /* eyes */
  eyeSize: 0.656,         // x the eyeball and the lids: 0.525 is life size (an eyeball of 24 mm)
  eyeSpacing: 0.520,      // from the middle line to the centre of each eye
  eyeInner: 0.255,        // from the middle line to the inner corner
  eyeY: 2.205, eyeZ: 0.674,
  eyeOpen: 1.0,           // x opening of the lids
  eyeTilt: 0.06,          // the outer corner higher (+) or lower (-)
  eyeLid: 0.04,           // how far the upper lid hangs
  eyeWidth: 1.0,         // x length of the opening
  irisSize: 1.27,         // x
  pupil: 0.40,            // part of the iris
  eyeLight: 1.0,
  eyeSocket: 0.9,        // x depth of the hollow around the eye
  lidPad: 1.0,           // x the soft pad between the brow and the fold
  lidCrease: 0.118,       // from the upper margin to the fold: the part of the lid plate that is seen, as an angle
  lashes: 0.75, lidCheek: 0.002,
  eyeColor: [0.104, 0.050, 0.024],
  /* nose */
  noseTipY: 1.675, noseForward: 1.460, noseWidth: 1.00, noseBridge: 1.0, noseTip: 1.00, foldNose: 0.001,
  /* mouth */
  mouthY: 1.160, mouthWidth: 0.408, lipUpper: 0.094, lipLower: 0.172, lipFull: 1.0,      // height of the line where the lips meet, half width, height of the red of each lip, fullness
  lipColor: [0.410, 0.196, 0.152],
  /* beard and moustache: beard 0 is a clean face, 1 a short full beard on chin and jaw with a thin moustache (the query beard=1 does the same). Lengths are in units: 0.0164 is 1 mm */
  beard: 0, beardLong: 1, beardFull: 1, beardSide: 1, beardTint: [0.0425, 0.0220, 0.0127],      // x length; x number of hairs; 0 fades out before the ear .. 1 goes up in front of the ear into the sideburn, with a fuller moustache over the edge of the lip
  beardLength: 0.10, beardDensity: 0, beardShade: 0.11, beardCheek: 1.42, beardTop: 2.34, sideburn: 0.70, beardSides: 0.8, beardNeck: 0.70, beardSoft: 3.2,
  mustache: 0, mustLength: 0.3, mustHeight: 0.8, mustWidth: 0.10, mustDroop: 0.03, mustShade: 0,
  beardColor: [0.0150, 0.0076, 0.0046],
  /* skin and ears */
  skin: [0.490, 0.262, 0.165],
  skinRed: [0.530, 0.150, 0.098],
  flush: 0.5, freckles: 0.0,
  mole: [0.52, 1.50, 0.016],     // x, y and radius; radius 0: none
  earSize: 0.92, earFlat: 0.95, earX: 1.12, earY: 2.02, earZ: -0.48,
  /* clothes */
  top: 'tee',             // 'tee' or 'hoodie' (open, over a T-shirt)
  teeColor: [0.215, 0.250, 0.185],
  hoodieColor: [0.480, 0.480, 0.475]
};
// Two strengths of the new skull: ?skull=a or ?skull=b
export const SKULLS = {
  a: { asym: 0.6, bones: 0.52, bodyFat: 0.65, temple: 1.5, cheekbone: 1.3, cheekHollow: 1.2, cheekShade: 0.11 },
  b: { asym: 0.6, bones: 1.00, bodyFat: 0.2, temple: 0.934, cheekbone: 0.834, cheekHollow: 0.4, buccal: 0.35, jawWidth: 0.880, cheekShade: 0.03, cheekPlane: -0.03, jawPlane: 0.03, archOut: 0.039, jawCorner: -0.011, jawSide: 0, chinForm: 1, chinCorner: 0.020, malarFat: 0.2, cheek: 0.55, masseter: 0.5 }
};
export const retune = () => { M.useLook(LOOK); SH.useLook(LOOK); };      // after a change of LOOK and before createCharacter
retune();

// Every value is a plain number. 0 is the rest state, 1 the full pose; angles are in radians.
export const POSE = {
  gazeX: 0, gazeY: 0,         // eyes, away from the lens: + is his left / up
  blink: 0,                   // 0 open, 1 closed
  lidUp: 0,                   // the upper lids go up: at 1 the whole iris is free, with a hair of white over it (bright, excited)
  brow: 0,                    // -0.3 frown .. 1 raised
  smile: 0,                   // 0 .. 1
  // the muscles, each side on its own (R = his right). They add to brow and smile.
  browInR: 0, browInL: 0,     // inner end up (kind, worried), - down
  browOutR: 0, browOutL: 0,   // outer end up (surprise, doubt), - down
  furrow: 0,                  // brows together and down (stern, focused)
  smileR: 0, smileL: 0,       // corner of the mouth up and out, with the cheek and the lower lid
  frown: 0,                   // corners down, chin up
  pucker: 0,                  // lips together and forward (o, u)
  press: 0,                   // lips pressed softly together: less red to see (m, p, b)
  fv: 0,                      // the lower lip goes in under the edge of the upper teeth (f, v)
  wide: 0,                    // the corners go apart without a smile (e, i, s)
  teethClose: 0,              // the lips stay open but the jaw stays up: the two rows of teeth come near each other (s, t, ch, i)
  tongueUp: 0,                // the tip of the tongue goes up behind the upper teeth (l, n, t, d)
  open: 0,                    // jaw, 0 closed .. 1 a loud vowel: it turns 12 degrees about its joint and glides forward
  jawSide: 0,                 // chin to his left (+), a little, as in speech
  headTilt: 0, headTurn: 0, nod: 0,   // roll (+ to his left shoulder), yaw (+ to his left), pitch (+ down)
  armR: 0, armL: 0,           // 0 hand in the lap .. 1 raised with the index finger up
  pointR: 0, pointL: 0,       // finger shape: 0 relaxed .. 1 index up
  handRX: 0, handRY: 0, handRZ: 0, handLX: 0, handLY: 0, handLZ: 0,   // small offsets of each wrist
  wristR: 0, wristL: 0,       // bend of the wrist
  breath: 0,                  // -1 out .. 1 in
  pitch: 0, lean: 0, bodyTurn: 0        // torso roll and yaw (+ to his left)
};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), U = v => ({ value: v });
const basis = (Y, Z) => { const y = V3(...Y).normalize(), z = V3(...Z); z.addScaledVector(y, -z.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, 0).crossVectors(y, z), y, z)); };
function ik(S, Wr, pole, L1, L2) { const d = Wr.clone().sub(S), D = Math.min(d.length(), (L1 + L2) * 0.995); d.normalize(); const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return S.clone().addScaledVector(d, a).addScaledVector(p, h); }
const HS = 0.88;
const ARM = {
  R: { rest: { w: V3(-1.72, -4.62, 0.42), q: basis([0.06, -1, 0.16], [-0.94, 0, 0.34]), p: V3(-0.50, 0, -0.86) }, up: { w: V3(-1.46, -2.24, 1.34), q: basis([0.12, 1, 0.22], [-0.20, 0.26, -0.94]), p: V3(-0.62, -1, 0.0) } },
  L: { rest: { w: V3(1.72, -4.62, 0.42), q: basis([-0.06, -1, 0.16], [0.94, 0, 0.34]), p: V3(0.50, 0, -0.86) }, up: { w: V3(1.46, -2.24, 1.34), q: basis([-0.12, 1, 0.22], [0.20, 0.26, -0.94]), p: V3(0.62, -1, 0.0) } }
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
  // the mouth in speech and two smiles
  closed: { press: 1 }, f: { open: 0.10, fv: 1, teethClose: 0.4 }, teeth: { open: 0.17, teethClose: 0.85, wide: 0.45 }, ch: { open: 0.26, teethClose: 0.85, pucker: 0.45 }, a: { open: 0.55 }, e: { open: 0.34, wide: 0.55 }, i: { open: 0.20, wide: 1.0, teethClose: 0.6 }, o: { open: 0.44, pucker: 0.75 }, u: { open: 0.28, pucker: 1.0 }, smileSmall: { smile: 0.55 }, smileTeeth: { smile: 0.95, open: 0.14 },
  talk: { browInR: 0.55, browInL: 0.40, browOutR: 0.30, browOutL: 0.10, open: 0.60, smile: 0.30, smileR: 0.10 }
};
export function createCharacter(add, G, opt = {}) {
  retune();
  G.uRg = U(new THREE.Vector4());      // the ring of round lips, see shaders.js
  G.uTurn = U(0);      // turn of the head against the body: it tightens the muscle of the far side of the neck
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.add(body, head);
  for (const g of [body, head]) g.matrixAutoUpdate = false;
  const hg = M.headGeo(opt.headStep || 0.0180), beard = LOOK.beard ? M.beardGeo(hg, opt.hair || 1) : null;      // beardGeo also writes the tint of the skin under the hairs into hg
  add(head, hg, 'SKIN HEAD FACE NECK' + (beard ? ' BSKIN' : '')); if (beard) add(head, beard, 'HAIR FACE NECK BEARD', { c: LOOK.beardTint, r: LOOK.hairGloss });
  const hair = M.hairGeos(opt.hair || 1);
  add(head, hair.side, 'HAIR', { c: LOOK.hairColor, r: LOOK.hairGloss }); add(head, hair.brow, 'HAIR FACE', { c: LOOK.browColor, r: 0.5 * LOOK.hairGloss });
  add(head, hair.lash, 'HAIR FACE LASH', { c: [0.0110, 0.0062, 0.0044], r: 0.25 });
  const jaw = new THREE.Group(); head.add(jaw); const tb = [[-0.54, -0.20, 0.38], [0.54, 0.03, 1.13], 0.0095];
  const rowL = add(jaw, M.mesh(M.teethLow, ...tb), 'INMOUTH TEETH', { c: [0.92, 0.79, 0.61], r: 0.24 }); rowL.position.set(0, M.MOUTH.y - 0.095, 0); rowL.scale.set(0.94, 1, 0.965);
  add(jaw, M.mesh(M.tongue, [-0.44, -0.27, 0.0], [0.44, 0.14, 1.0], 0.020), 'INMOUTH TONGUE', { c: [0.62, 0.215, 0.170], r: 0.34 }).position.y = M.MOUTH.y - 0.092;
  add(head, M.bagGeo(), 'INMOUTH BAG', { c: [0.30, 0.070, 0.050], r: 0.5 });      // the warm dark inside of the mouth; its lower half goes with the jaw
  { const up = add(head, M.mesh(M.teethUp, ...tb), 'INMOUTH TEETH', { c: [0.98, 0.85, 0.67], r: 0.22 }); up.position.set(0, M.MOUTH.y - 0.038, 0); up.scale.y = -1; }      // upper teeth: fixed to the skull
  const eyes = [], sph = M.eyeGeo();
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * M.EYE.x, M.EYE.y, M.EYE.z); e.scale.setScalar(M.EYE.k); head.add(e); const m = add(e, sph, 'EYE', { s }), em = new THREE.Matrix4(); m.userData.main.uniforms.uEyeM = U(em); eyes.push([e, em]); }
  /* clothes: a T-shirt, or an open hoodie over a T-shirt */
  const hooded = LOOK.top === 'hoodie', tee = { c: LOOK.teeColor, s: 300, k: 0.00020, r: 0.85 }, fleece = { c: LOOK.hoodieColor, s: 240, k: 0.0010, r: 0.90 };
  const mesh = opt.body ? createBody(add, body, opt.body, { tee, bandStep: opt.bandStep }) : null;      // arms, hands, phone and shirt from the shared mesh
  if (!mesh) add(body, M.mesh(M.tee, [-2.0, -5.1, -1.5], [2.0, 0.6, 1.5], 0.0165), 'CLOTH SHIRT', tee);
  if (hooded) {
    add(body, M.mesh(M.hoodie, [-2.1, -5.1, -1.6], [2.1, 0.6, 1.6], 0.030), 'CLOTH SUIT TORSO', fleece);
    add(body, M.mesh(M.hood, [-1.4, -1.2, -1.6], [1.4, 0.6, 1.1], 0.022), 'CLOTH SUIT', fleece);
    add(body, M.mesh(M.cords, [-0.8, -1.7, 0.1], [0.8, -0.5, 1.4], 0.012), 'CLOTH', { c: [0.66, 0.65, 0.63], s: 420, k: 0.0005, r: 0.8 });
  }
  /* arms and hands */
  const mk = (side, kind) => { const s = new M.Sleeve(side, kind); add(body, s.geo, kind === 'arm' ? 'SKIN ARM USEUV' : hooded ? 'CLOTH SUIT USEUV' : 'CLOTH USEUV', hooded ? fleece : tee); return s; };
  const kinds = mesh ? [] : hooded ? ['long'] : ['arm', 'short'], slR = kinds.map(k => mk(-1, k)), slL = kinds.map(k => mk(1, k)), nailG = mesh ? null : M.nailGeo(), step = opt.handStep || 0.020, hR = mesh ? null : makeHand(add, body, nailG, step), hL = mesh ? null : makeHand(add, body, nailG, step);
  const arm = (K, sg, up, pt, off, wb, sl, hand, relaxed, full) => {
    const A = ARM[K], arc = Math.sin(Math.PI * clamp(up, 0, 1)), w = A.rest.w.clone().lerp(A.up.w, up).add(V3(sg * 0.26 * arc, 0.05 * arc, 0.30 * arc)).add(V3(...off));
    const q = A.rest.q.clone().slerp(A.up.q, clamp(up, 0, 1)); q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(wb, 0, 0)));
    const S = V3(sg * 1.33, -0.95 + 0.05 * up, -0.14), N = V3(sg * 0.50, -0.70, -0.16), E = ik(S, w, A.rest.p.clone().lerp(A.up.p, up), 2.12, 1.86);
    const Yd = V3(0, 1, 0).applyQuaternion(q); for (const q1 of sl) q1.update(N, S, E, w, w.clone().addScaledVector(Yd, 0.17), mix(0.7, 1.25, up));
    hand.g.matrix.compose(w.clone().addScaledVector(Yd, 0.30), q, V3(sg * HS, HS, HS)); hand.g.matrixWorldNeedsUpdate = true; if (full) hand.set(M.lerpPose(relaxed, M.POSES.point, clamp(pt, 0, 1)));
  };
  function apply(p0, lens, full = true) {
    const p = { ...POSE, ...p0 };
    // brow and lid work together: closing the eye lets the brow sink, raising the brow opens the eye
    const bi = [p.brow + p.browInR - 0.16 * p.blink, p.brow + p.browInL - 0.16 * p.blink], bo = [p.brow + p.browOutR - 0.22 * p.blink, p.brow + p.browOutL - 0.22 * p.blink], sm = [p.smile + p.smileR, p.smile + p.smileL];
    G.uBi.value.set(...bi); G.uBo.value.set(...bo); G.uSm.value.set(...sm); G.uFu.value = p.furrow; G.uFr.value = p.frown; G.uPu.value = p.pucker; G.uOp.value = p.open; G.uTurn.value = p.headTurn - p.bodyTurn;
    // the target loop of the mouth: how far the edges go up and down beside the turn of the jaw, how far the corners go, and how round it is
    { const op = Math.max(0, p.open), pu = clamp(p.pucker, 0, 1.2), gr = clamp(0.5 * (sm[0] + sm[1]), 0, 1) * (1 - clamp(p.pucker, 0, 1)), tc = clamp(p.teethClose, 0, 1) * (1 - 0.5 * gr), jo = op * (1 - 0.82 * tc), part = 0.12 * op + 0.30 * (op - jo), e = clamp((op - 0.04) / 0.46, 0, 1), rd = e * e * (3 - 2 * e);
      G.uMo.value.set(0.30 * part * (1 - 0.5 * gr), 0.70 * part, -0.060 * op * (1 - 0.7 * p.wide) + 0.050 * p.wide, mix(mix(-0.55, 0.38, rd), mix(-0.34, 0.12, rd), gr));
      const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rg = st(0.06, 0.62, pu), oo = st(0.12, 0.42, op), hu = st(0.80, 1, pu), hh = 0.028 * st(0, 0.08, op);      // hh: height of the opening beside the turn of the jaw
      G.uRg.value.set(rg * (1 - 0.55 * st(0.15, 0.75, 0.5 * (sm[0] + sm[1]))), mix(0.092, 0.132, oo) - 0.030 * hu, 0.5 * hh, mix(-0.022, -0.004, oo) - 0.5 * hh);
      G.uMx.value.set(p.press, p.fv, 0.080 + 0.034 * (1 - oo), tc); G.uTg.value = p.tongueUp; p.jo = jo;
      rowL.position.y = M.MOUTH.y - 0.095 + 0.040 * tc - 0.070 * gr - 0.080 * G.uRg.value.x; }      // a smile shows the upper row only
    const jw = jawMove(p.jo); G.uJaw.value.set(jw.a, jw.y, jw.z, 0.06 * p.jawSide);
    { const c = Math.cos(jw.a), s = Math.sin(jw.a), T = M.TMJ, y0 = -T.y, z0 = -T.z;      // the same turn as the skin of the chin
      jaw.rotation.x = jw.a; jaw.position.set(0.06 * p.jawSide, T.y + jw.y + y0 * c - z0 * s, T.z + jw.z + y0 * s + z0 * c); }
    const br = new THREE.Matrix4().makeTranslation(0, 0.016 * p.breath, 0.012 * p.breath).multiply(new THREE.Matrix4().makeRotationY(p.bodyTurn)).multiply(new THREE.Matrix4().makeTranslation(0, -7, -0.2)).multiply(new THREE.Matrix4().makeRotationX(p.pitch)).multiply(new THREE.Matrix4().makeTranslation(0, 7, 0.2)).multiply(new THREE.Matrix4().makeRotationZ(p.lean));      // pitch: he leans to the front from the hips (R12)
    body.matrix.copy(br); body.matrixWorldNeedsUpdate = true; G.uBodyM.value.copy(br);
    const pv = V3(0, 0.45, -0.20), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.nod, p.headTurn - p.bodyTurn, -p.headTilt, 'YXZ'));
    head.matrix.copy(br).multiply(new THREE.Matrix4().makeTranslation(pv.x, pv.y + LOOK.neckLength, pv.z)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeScale(LOOK.headScale, LOOK.headScale, LOOK.headScale)).multiply(new THREE.Matrix4().makeTranslation(-pv.x, -pv.y, -pv.z)); head.matrixWorldNeedsUpdate = true;
    const tgt = lens.clone().applyMatrix4(head.matrix.clone().invert()); let pit = 0;
    eyes.forEach(([e, em], i) => { const s = i ? 1 : -1, d = tgt.clone().sub(V3(s * M.EYE.x, M.EYE.y, M.EYE.z)); pit = Math.atan2(d.y, Math.hypot(d.x, d.z)) + p.gazeY; e.rotation.set(-pit, Math.atan2(d.x, d.z) + p.gazeX + s * 0.006, 0, 'YXZ'); em.makeRotationFromEuler(e.rotation); });
    // lids: 0 rest, 1 closed; they follow the gaze, the brow and the smile a little
    const up = k => mix(clamp(LOOK.eyeLid - 0.14 * (0.5 * bi[k] + 0.5 * bo[k]) - 0.16 * sm[k] + 0.10 * p.furrow - (pit > 0 ? 0.72 : 1.05) * pit - 0.30 * clamp(p.lidUp, 0, 1), -0.12 - 0.17 * clamp(p.lidUp, 0, 1), 0.92), 1, p.blink), lo = k => mix(clamp(-0.03 + 0.95 * sm[k] + 0.20 * p.furrow + 0.95 * pit, -0.45, 0.85), 1, p.blink);
    G.uLidU.value.set(up(0), up(1)); G.uLidL.value.set(lo(0), lo(1));
    if (mesh) return;
    arm('R', -1, p.armR, p.pointR, [p.handRX, p.handRY + 0.012 * p.breath, p.handRZ], p.wristR, slR, hR, M.POSES.rest, full);
    arm('L', 1, p.armL, p.pointL, [p.handLX, p.handLY + 0.010 * p.breath, p.handLZ], p.wristL, slL, hL, M.POSES.rest, full);
  }
  return { root, apply, mesh, setBody: t => { if (mesh) mesh.set(t); } };
}

function makeHand(add, body, nailG, h) {
  const g = new THREE.Group(); g.matrixAutoUpdate = false; body.add(g); const mesh = add(g, new THREE.BufferGeometry(), 'SKIN HAND'), nails = [], I = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], J = I.map(() => new THREE.Vector4()), Jd = I.map(() => V3(0, 0, 0)), Ju = I.map(() => V3(0, 0, 0)), Jk = I.map(() => 1);
  Object.assign(mesh.userData.main.uniforms, { uJ: U(J), uJd: U(Jd), uJu: U(Ju), uJk: U(Jk) });
  for (let i = 0; i < 5; i++) { const n = add(g, nailG, 'NAIL', { c: [0.560, 0.330, 0.250] }); n.matrixAutoUpdate = false; nails.push(n); }
  return { g, set(pose) { const { m, B } = M.handMesh(pose, h); mesh.geometry.dispose(); mesh.geometry = M.toGeo(m);
    B.J.forEach((j, i) => { J[i].set(...j.p, j.r); Jd[i].set(...j.d); Ju[i].set(...j.u); Jk[i] = j.k; });
    B.nails.forEach((n, i) => { const v = a => V3(...a).multiplyScalar(n.e); nails[i].matrix.makeBasis(v(n.s), v(n.d), v(n.u)).setPosition(V3(...n.c)); nails[i].matrixWorldNeedsUpdate = true; }); } };
}
