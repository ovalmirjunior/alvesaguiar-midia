// The set of R12, second round: nothing stands in it but him. The shop is a plate (plate.js). Here: the light on him, for a bright shop with white tubes in the ceiling.
import * as THREE from 'three';
const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
export function createSet() { return { live: new THREE.Group(), light: LIGHT }; }
// the lobes of light.js by their number: [direction, width, colour, strength]; more: lobes that R11 does not have
const LIGHT = { base: 1.1, lobes: {
  0: [n([0.42, 0.74, -0.52]), 0.42, [1.0, 0.985, 0.96], 4.6],      // the tubes behind him: a soft white edge on hair and shoulder
  1: [n([-0.32, 0.70, 0.64]), 0.62, [1.0, 0.985, 0.965], 3.90],      // the key: the ceiling in front of him, high and wide
  2: [n([0.60, 0.34, 0.72]), 0.75, [1.0, 0.99, 0.98], 0.52],
  3: [n([-0.70, 0.60, -0.40]), 0.36, [0.97, 0.99, 1.0], 4.5] },
  more: [[[0, 1, 0], 1.30, [1.0, 0.995, 0.985], 0.30], [n([0, -1, 0.35]), 1.10, [1.0, 0.97, 0.92], 0.035]] };      // the whole white ceiling, and what the pale floor throws back
