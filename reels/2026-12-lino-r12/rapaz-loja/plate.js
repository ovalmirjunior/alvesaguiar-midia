// The shop of R12 is a picture (a plate) behind him. This file holds the three parts of the shot, where he stands in each of them, and the way of a plate into the frame.
// q05: the plates come from plates/soften.py (the shop out of focus by its depth; monitor and counter sharp), so the blur here is small.
// A plate keeps its own colours: the tone of the page (FINALF) is undone here, point by point, before it is laid under him in linear light. The words of the monitor are a drawing of our own, laid over the glass of the plate in perspective.
import * as THREE from 'three';
import { WORD, DUR } from './timeline.js';
import CUES from './cues.js';
const W = 1080, H = 1920, F = 24;
const LINE2 = CUES.shots.R1.words.find(w => w[3] === 'r2')[1];      // where the second line of the voice begins (its file; its first word sounds a little later)
export const CUT = [Math.round((LINE2 - 0.08) * F), Math.round((WORD.ali[1] + 0.04) * F)];      // first frame of B, first frame of C: in the silence before "Soube", and right after "ali"
/* file: the plate; scale: 1 fills the width of the frame; shift: px of the frame, right and down; blur: px of the frame; push: the slow way in, from and to, around the point at (px); man: the middle of the frame and half its width, in his units (null: nobody in it); depth: how much of the way in the plate takes, because it stands farther away;
   glass: the corners of the glass of the monitor in points of the first plate (756 px wide): upper left, upper right, lower right, lower left */
export const SHOTS = [
  { name: 'A', file: 'plate/A.png', scr: 'plate/screen-A.png', scale: 1.07, shift: [15, 0], blur: 0.6, push: [1, 1.04], at: [600, 900], depth: 0.75, man: [-0.586, 0.760, 3.18], glass: [[50.0, 513.7], [249.3, 510.0], [259.0, 648.3], [61.3, 664.5]] },
  { name: 'B', file: 'plate/B.png', scr: 'plate/screen-B.png', scale: 1, shift: [0, 0], blur: 0, push: [1, 1.05], at: [540, 960], depth: 1, man: null, glass: [[98.5, 518.8], [656.6, 518.8], [656.6, 843.4], [98.5, 843.4]] },
  { name: 'C', file: 'plate/C.png', scale: 1.25, shift: [132, 0], blur: 0.6, push: [1, 1.02], at: [440, 800], depth: 0.75, man: [0.588, 0.512, 2.80], glass: null }];
const Q = new URLSearchParams(location.search); { const q = Q.get('num'); if (q) { const n = JSON.parse(q); for (const s of SHOTS) Object.assign(s, n[s.name] || {}); } }      // look test: other numbers, num={"A":{"man":[..]}}
const FORCE = Q.get('shot'), FIX = Q.get('fix')?.split(',').map(Number);      // fix=cx,cy,half width: one still frame around him for the whole shot, no parts, for the check of holes
export const shotAt = t => { if (FIX) return 0; if (FORCE) return SHOTS.findIndex(s => s.name === FORCE); const f = Math.floor(t * F + 0.5); return f < CUT[0] ? 0 : f < CUT[1] ? 1 : 2; };
const span = i => i === 0 ? [0, CUT[0] / F] : i === 1 ? [CUT[0] / F, CUT[1] / F] : [CUT[1] / F, DUR];
const way = (s, i, t) => { const [a, b] = span(i), x = Math.min(1, Math.max(0, (t - a) / (b - a))); return s.push[0] + (s.push[1] - s.push[0]) * x; };
// the sides of the frame at him, at the time t
export function frameAt(i, t) { if (FIX) return [FIX[0] - FIX[2], FIX[0] + FIX[2], FIX[1] - FIX[2] * H / W, FIX[1] + FIX[2] * H / W]; const s = SHOTS[i], [cx, cy, h] = s.man || [0, 0, 3], z = way(s, i, t), u = 2 * h / W, px = cx - h + s.at[0] * u, py = cy + h * H / W - s.at[1] * u, x = px + (cx - px) / z, y = py + (cy - py) / z, k = h / z; return [x - k, x + k, y - k * H / W, y + k * H / W]; }
/* from four points to the unit square: the 3 x 3 table of a view in perspective */
function solve(P) { const U = [[0, 0], [1, 0], [1, 1], [0, 1]], M = []; P.forEach(([x, y], i) => { const [u, v] = U[i]; M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j < 9; j++) M[r][j] -= k * M[c][j]; } }
  const h = M.map((r, i) => r[8] / r[i]); return new THREE.Matrix3().set(h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1); }
const PLATE = /* glsl */`
uniform sampler2D uPl, uScr; uniform mat3 uHo; uniform vec4 uFit; uniform float uSc, uBase, uBlur, uExp, uGl; uniform vec2 uSize, uAt; varying vec2 vUv;
vec3 undo(vec3 d){      // from the colour of the picture back to the light that gives it: contrast, gamma, film curve, exposure of FINALF
  d = clamp(d, 0., .988); vec3 c = d; for (int i = 0; i < 4; i++) { vec3 f = mix(c, c * c * (3. - 2. * c), .16) - d, g = .84 + .16 * (6. * c - 6. * c * c); c -= f / g; } vec3 y = pow(max(c, 0.), vec3(2.2)), a = 2.51 - 2.43 * y, b = .03 - .59 * y; return (-b + sqrt(b * b + 4. * a * .14 * y)) / (2. * a) / uExp / vec3(1.02, 1., .99); }
vec2 spot(vec2 o){ return ((o - uAt) / uFit.w + uAt - vec2(540., 960.) - uFit.yz) / uFit.x / uBase + uSize * .5; }      // from a point of the frame (from the upper left) to a point of the plate
vec3 look(vec2 p){ vec2 u = p / uSize; return texture2D(uPl, vec2(u.x, 1. - u.y)).rgb; }
void main(){ vec2 o = vec2(vUv.x, 1. - vUv.y) * vec2(1080., 1920.); vec3 c = vec3(0.); float w = 0.;
  if (uBlur > .05) { for (int y = -9; y <= 9; y++) for (int x = -9; x <= 9; x++) { vec2 q = vec2(x, y) * uBlur * .34; float g = exp(-dot(q, q) / (2. * uBlur * uBlur)); c += g * undo(look(spot(o + q))); w += g; } c /= w; } else c = undo(look(spot(o)));
  if (uGl > .5) { vec3 s = vec3(0.); float m = 0.; for (int y = 0; y < 5; y++) for (int x = 0; x < 5; x++) { vec3 h = uHo * vec3(spot(o + (vec2(x, y) - 2.) * .24), 1.); vec2 u = h.xy / h.z; if (h.z > 0. && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) { s += undo(textureLod(uScr, vec2(u.x, 1. - u.y), uSc).rgb * (1. - .10 * smoothstep(.35, 1., u.y) * smoothstep(1., .2, u.x))); m += 1.; } } c = (s + c * (25. - m)) / 25.; }
  gl_FragColor = vec4(c, 1.); }`;
/* the edge of him: a soft shade inward and a little of the light of the shop around it, so that he stands in the place and is not cut out; cast: his soft warm shade on the front of the counter and on the floor. The wrap picture holds the mean of the shop and of his outline around each point */
export const EDGE = { shade: 0.20, light: 0.05, cast: 0.36 }; { const q = Q.get('edge'); if (q) [EDGE.shade, EDGE.light, EDGE.cast] = q.split(',').map(Number); }
export const WRAPF = /* glsl */`uniform sampler2D uTex, uFar; uniform vec2 uD; uniform float uFirst; varying vec2 vUv; void main(){ vec4 c = vec4(0.); float w = 0.; for (int i = -9; i <= 9; i++) { float g = exp(-float(i * i) / 24.); vec2 u = vUv + float(i) * uD; c += g * (uFirst > .5 ? vec4(min(texture2D(uFar, u).rgb, vec3(2.)), texture2D(uTex, u).a) : texture2D(uTex, u)); w += g; } gl_FragColor = c / w; }`;
export const JOINF = /* glsl */`uniform sampler2D uTex, uFar, uWrap; uniform vec3 uEd; varying vec2 vUv; void main(){ vec4 f = texture2D(uTex, vUv), q = texture2D(uWrap, vUv); vec3 b = min(texture2D(uFar, vUv).rgb, vec3(24.)); b = mix(b, min(b, vec3(1.15)), smoothstep(0., .12, f.a)); float e = clamp((1. - q.a) * 2., 0., 1.); e *= e;      // b: a ceiling tube behind the hair would come through between two hairs as white dots
 
  float s = 0., y = (1. - vUv.y) * 1920.; if (y > 1000.) { for (int i = 0; i < 40; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + .5) / 40.) * 105.; s += texture2D(uWrap, vUv + vec2(cos(a) * r + 14., sin(a) * r + 46.) / vec2(1080., 1920.)).a; } s *= smoothstep(1010., 1180., y) / 40.; }
  gl_FragColor = vec4(f.rgb * (1. - uEd.x * e) + q.rgb * uEd.y * e * f.a + b * (1. - f.a) * (1. - uEd.z * s * vec3(.84, 1., 1.16)), 1.); }`;
export async function loadPlates({ qm, exp }) {
  const L = new THREE.TextureLoader(), get = async f => { const t = await L.loadAsync(new URL(f, import.meta.url).href); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
  const scr = [], tex = []; for (const s of SHOTS) scr.push(s.scr ? await get(s.scr) : null); for (const s of SHOTS) tex.push(!FORCE || FORCE === s.name ? await get(s.file).catch(() => null) : null);
  const M = SHOTS.map((s, i) => { if (!tex[i]) return null; const w = tex[i].image.width, h = tex[i].image.height, k = w / 756, U = v => ({ value: v }); return qm(PLATE, { uPl: U(tex[i]), uScr: U(scr[i]), uHo: U(s.glass ? solve(s.glass.map(p => p.map(v => v * k))) : new THREE.Matrix3()), uFit: U(new THREE.Vector4(s.scale, ...s.shift, 1)), uAt: U(new THREE.Vector2(...s.at)), uBase: U(W / w), uSize: U(new THREE.Vector2(w, h)), uBlur: U(s.blur), uExp: U(exp), uGl: U(s.glass ? 1 : 0), uSc: U(0) }); });
  return (i, t) => { const s = SHOTS[i], m = M[i]; if (!m) throw new Error('no plate ' + s.name); m.uniforms.uFit.value.w = 1 + (way(s, i, t) - 1) * s.depth; if (s.glass) { const g = s.glass, wide = Math.hypot(g[1][0] - g[0][0], g[1][1] - g[0][1]) * W / 756 * s.scale; m.uniforms.uSc.value = Math.max(0, Math.log2(scr[i].image.width / wide) - 0.6); } return m; };
}
// where the letters of the monitor and its glass stand in the frame (px); GLYPH: each letter as a part of the glass from its upper left corner (boxes.js, written by signs.py)
import { GLYPH } from './boxes.js';
export function letters(i, t) { const s = SHOTS[i]; if (!s.glass) return null; const G = GLYPH[s.name], z = 1 + (way(s, i, t) - 1) * s.depth, h = solve(s.glass).invert(), k = W / 756, at = (u, v) => { const p = new THREE.Vector3(u, v, 1).applyMatrix3(h), x = (p.x / p.z - 378) * k * s.scale + s.shift[0] + 540, y = (p.y / p.z - 672) * k * s.scale + s.shift[1] + 960; return [(x - s.at[0]) * z + s.at[0], (y - s.at[1]) * z + s.at[1]]; };
  const box = P => [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))], q = (a, b, c, d) => box([[a, b], [c, b], [a, d], [c, d]].map(p => at(...p)));
  return { shot: s.name, screen: q(0, 0, 1, 1), cap: Math.abs(at(0.5, 0.5 + G.cap / 2)[1] - at(0.5, 0.5 - G.cap / 2)[1]), letters: ['CRÉDITO', 'NEGADO'].flatMap(w => G.letters[w].map(([c, ...b]) => [c, q(...b)])) }; }
