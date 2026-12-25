// What stands far behind him, drawn by following the light: boxes, round things and lamp shades, real lamps with soft shadows, the light of the street through a window, and the light that the walls throw back.
// It is one picture, made once at load in a third of the size (it is out of focus) and then enlarged. Every random number comes from the place of the pixel and the number of the pass, so the same page gives the same bytes.
// Places are in cm: x to the right of him, y from the floor, z toward the lens; he stands at 0, 0. The lens is 162 cm high.
import * as THREE from 'three';
const UNIT = 6.1, EYE = 162, FZ = 1.10;
const quat = r => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...r.map(v => v * Math.PI / 180), 'YXZ')); return [-q.x, -q.y, -q.z, q.w]; };      // the turn from the room to the thing

export class Place {
  constructor() { Object.assign(this, { B: [], R: [], E: [], K: [], M: [], L: [], P: [], street: { d: [-0.70, 0.42, 0.58], c: [0, 0, 0], soft: 2.5, slope: 0 }, env: [[0.1, 0.1, 0.1], [0.1, 0.1, 0.1], [0, 0, 0]], wallZ: -400 }); }
  // a material: colour (linear), pat: 1 plaster, 2 tiles, 3 wood, 4 woven; s: the size of the pattern; coat and rough: a thin shine; em: its own light; tau: a lamp shade lets this part of the light through, at y0 (height in the shade) it glows most, over the length w
  mat(c, o = {}) { const { pat = 0, em = [0, 0, 0], tau = 0, coat = 0, rough = 0.2, s = 10, w = 8 } = o; this.M.push(...c, pat, ...em, tau, coat, rough, s, w); return this.M.length / 12 - 1; }
  box(x0, x1, y0, y1, z0, z1, m, turn) { const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]; if (turn) this.R.push(...c, m, ...h, Math.hypot(...h) + 0.01, ...quat(turn)); else this.B.push(...c, m, ...h, 0); }
  // R, E and K hold the radius of a ball around the thing; K also its middle
  ball(c, r, m, turn = [0, 0, 0]) { r = Array.isArray(r) ? r : [r, r, r]; this.E.push(...c, m, ...r, Math.max(...r) + 0.01, ...quat(turn)); }
  cone(c, h, r0, r1, m, { open = 0, turn = [0, 0, 0] } = {}) { this.piece(c, m, r0, r1, h, open, quat(turn)); }      // c: the middle of its lower end; r0 below, r1 above
  piece(c, m, r0, r1, h, open, q) { const a = new THREE.Vector3(0, h / 2, 0).applyQuaternion(new THREE.Quaternion(-q[0], -q[1], -q[2], q[3])); this.K.push(...c, m, r0, r1, h, open, ...q, c[0] + a.x, c[1] + a.y, c[2] + a.z, Math.hypot(h / 2, Math.max(r0, r1)) + 0.01); }
  rod(a, b, r, m) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); this.piece(a, m, r, r, l, 0, [-q.x, -q.y, -q.z, q.w]); }
  lamp(c, r, light, seen = 1) { this.L.push(...c, r, ...light, seen); }      // a bulb; seen 0: a light outside the frame
  pane(x0, x1, y0, y1) { this.P.push(x0, x1, y0, y1); }      // a piece of street light, on the back wall
}

const FRAG = (n, spp) => /* glsl */`
precision highp float; precision highp int;
#define NB ${n.B}
#define NR ${n.R}
#define NE ${n.E}
#define NK ${n.K}
#define NL ${n.L}
#define NP ${n.P}
#define SPP ${spp}
uniform vec4 uB[NB * 2], uR[NR * 3], uE[NE * 3], uK[NK * 4], uM[${n.M} * 3], uL[NL * 2], uP[NP], uRC; uniform vec3 uEye, uE0, uE1, uE2, uSD, uSC; uniform vec2 uRes, uSo; uniform float uAp, uDist, uPass, uW, uWZ; varying vec2 vUv;
uint S; float rnd(){ S = S * 747796405u + 2891336453u; uint w = ((S >> ((S >> 28u) + 4u)) ^ S) * 277803737u; w = (w >> 22u) ^ w; return min(float(w) * 2.3283064e-10, .9999999); }
float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 qr(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 qi(vec4 q, vec3 v){ return qr(vec4(-q.xyz, q.w), v); }
vec3 sph(){ float z = 1. - 2. * rnd(), a = 6.2831853 * rnd(), r = sqrt(max(0., 1. - z * z)); return vec3(r * cos(a), r * sin(a), z); }
vec2 bx(vec3 o, vec3 d, vec3 h){ vec3 m = 1. / d, n = m * o, k = abs(m) * h, u = -n - k, w = -n + k; return vec2(max(max(u.x, u.y), u.z), min(min(w.x, w.y), w.z)); }
vec2 el(vec3 o, vec3 d, vec3 r){ o /= r; d /= r; float a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1., q = b * b - a * c; if (q < 0.) return vec2(1., 0.); q = sqrt(q); return vec2((-b - q) / a, (-b + q) / a); }
vec2 co(vec3 o, vec3 d, vec4 b){      // the two crossings with a cone piece, 1e9: none
  float k = (b.y - b.x) / b.z, R = b.x + k * o.y, a = d.x * d.x + d.z * d.z - k * k * d.y * d.y, B = o.x * d.x + o.z * d.z - k * d.y * R, c = o.x * o.x + o.z * o.z - R * R, q = B * B - a * c; vec2 r = vec2(1e9);
  if (q > 0.) { q = sqrt(q); vec2 t = vec2(-B - q, -B + q) / a, y = o.y + t * d.y; if (t.x > .001 && y.x >= 0. && y.x <= b.z) r.x = t.x; if (t.y > .001 && y.y >= 0. && y.y <= b.z) r.y = t.y; }
  if (b.w < .5) { float t = -o.y / d.y; vec2 p = o.xz + t * d.xz; if (t > .001 && dot(p, p) < b.x * b.x) { if (r.x > 1e8) r.x = t; else r.y = min(r.y, t); } t = (b.z - o.y) / d.y; p = o.xz + t * d.xz; if (t > .001 && dot(p, p) < b.y * b.y) { if (r.x > 1e8) r.x = t; else r.y = min(r.y, t); } }
  return r; }
bool far_(vec3 o, vec3 d, vec4 b){ vec3 c = b.xyz - o; float t = dot(c, d); return dot(c, c) - t * t > b.w * b.w; }      // the way misses the ball around a thing
float gT; int gK, gI;      // the nearest thing: how far, its kind, its number
void hit(vec3 o, vec3 d){ gT = 1e8; gK = -1; gI = 0;
  for (int i = 0; i < NB; i++) { vec2 t = bx(o - uB[2 * i].xyz, d, uB[2 * i + 1].xyz); if (t.x < t.y && t.y > .001) { float s = t.x > .001 ? t.x : t.y; if (s < gT) { gT = s; gK = 0; gI = i; } } }
  for (int i = 0; i < NR; i++) { if (far_(o, d, vec4(uR[3 * i].xyz, uR[3 * i + 1].w))) continue; vec4 q = uR[3 * i + 2]; vec2 t = bx(qr(q, o - uR[3 * i].xyz), qr(q, d), uR[3 * i + 1].xyz); if (t.x < t.y && t.y > .001) { float s = t.x > .001 ? t.x : t.y; if (s < gT) { gT = s; gK = 1; gI = i; } } }
  for (int i = 0; i < NE; i++) { if (far_(o, d, vec4(uE[3 * i].xyz, uE[3 * i + 1].w))) continue; vec4 q = uE[3 * i + 2]; vec2 t = el(qr(q, o - uE[3 * i].xyz), qr(q, d), uE[3 * i + 1].xyz); if (t.x < t.y && t.y > .001) { float s = t.x > .001 ? t.x : t.y; if (s < gT) { gT = s; gK = 2; gI = i; } } }
  for (int i = 0; i < NK; i++) { if (far_(o, d, uK[4 * i + 3])) continue; vec4 q = uK[4 * i + 2]; vec2 t = co(qr(q, o - uK[4 * i].xyz), qr(q, d), uK[4 * i + 1]); float s = min(t.x, t.y); if (s < gT) { gT = s; gK = 3; gI = i; } } }
float vis(vec3 o, vec3 d, float m){ float v = 1.;      // how much light comes through on this way
  for (int i = 0; i < NB; i++) { vec2 t = bx(o - uB[2 * i].xyz, d, uB[2 * i + 1].xyz); if (max(t.x, 0.) < min(t.y, m)) return 0.; }
  for (int i = 0; i < NR; i++) { if (far_(o, d, vec4(uR[3 * i].xyz, uR[3 * i + 1].w))) continue; vec4 q = uR[3 * i + 2]; vec2 t = bx(qr(q, o - uR[3 * i].xyz), qr(q, d), uR[3 * i + 1].xyz); if (max(t.x, 0.) < min(t.y, m)) return 0.; }
  for (int i = 0; i < NE; i++) { if (far_(o, d, vec4(uE[3 * i].xyz, uE[3 * i + 1].w))) continue; vec4 q = uE[3 * i + 2]; vec2 t = el(qr(q, o - uE[3 * i].xyz), qr(q, d), uE[3 * i + 1].xyz); if (max(t.x, 0.) < min(t.y, m)) return 0.; }
  for (int i = 0; i < NK; i++) { if (far_(o, d, uK[4 * i + 3])) continue; vec4 q = uK[4 * i + 2]; vec2 t = co(qr(q, o - uK[4 * i].xyz), qr(q, d), uK[4 * i + 1]); float a = uM[3 * int(uK[4 * i].w) + 1].w; if (t.x < m) { if (a <= 0.) return 0.; v *= a; } if (t.y < m) { if (a <= 0.) return 0.; v *= a; } }
  return v; }
void side(vec3 p, out vec3 q, out vec3 n, out int m, out vec3 l){      // the place on the thing, the normal in the room and on the thing, the material
  if (gK < 2) { vec3 h; if (gK == 0) { q = p - uB[2 * gI].xyz; h = uB[2 * gI + 1].xyz; m = int(uB[2 * gI].w); } else { q = qr(uR[3 * gI + 2], p - uR[3 * gI].xyz); h = uR[3 * gI + 1].xyz; m = int(uR[3 * gI].w); }
    vec3 a = abs(q) - h; l = a.x > a.y && a.x > a.z ? vec3(sign(q.x), 0., 0.) : a.y > a.z ? vec3(0., sign(q.y), 0.) : vec3(0., 0., sign(q.z)); n = gK == 0 ? l : qi(uR[3 * gI + 2], l); }
  else if (gK == 2) { vec4 t = uE[3 * gI + 2]; vec3 r = uE[3 * gI + 1].xyz; q = qr(t, p - uE[3 * gI].xyz); l = normalize(q / (r * r)); n = qi(t, l); m = int(uE[3 * gI].w); }
  else { vec4 t = uK[4 * gI + 2], b = uK[4 * gI + 1]; q = qr(t, p - uK[4 * gI].xyz); float k = (b.y - b.x) / b.z, R = b.x + k * q.y; l = b.w < .5 && q.y < .002 && length(q.xz) < R - .003 ? vec3(0., -1., 0.) : b.w < .5 && q.y > b.z - .002 && length(q.xz) < R - .003 ? vec3(0., 1., 0.) : normalize(vec3(q.x, -k * R, q.z)); n = qi(t, l); m = int(uK[4 * gI].w); } }
vec3 env(vec3 d){ return mix(uE0, uE1, .5 + .5 * d.y) + uE2 * pow(max(0., -d.x * .85 + d.z * .50), 2.); }      // the light of the rest of the room: from below, from above, and more from the left
vec3 ortho(vec3 w, float ct){ float st = sqrt(max(0., 1. - ct * ct)), a = 6.2831853 * rnd(), s = w.z >= 0. ? 1. : -1., A = -1. / (s + w.z), B = w.x * w.y * A; return normalize(vec3(1. + s * w.x * w.x * A, s * B, -s * w.x) * cos(a) * st + vec3(B, s + w.y * w.y * A, -w.y) * sin(a) * st + w * ct); }
vec3 path(vec3 o, vec3 d){ vec3 L = vec3(0.), T = vec3(1.); bool seen = true;
  for (int b = 0; b < 4; b++) {
    hit(o, d);
    for (int i = 0; i < NL; i++) if (uL[2 * i + 1].w > .5) { vec2 t = el(o - uL[2 * i].xyz, d, vec3(uL[2 * i].w)); if (t.x < t.y && t.x > .001 && t.x < gT) { if (seen) L += T * min(uL[2 * i + 1].rgb, vec3(5., 4.1, 2.9)); return L; } }
    if (gK < 0) return L + T * env(d);
    vec3 p = o + gT * d, q, n, l; int m; side(p, q, n, m, l); bool back = dot(n, d) > 0.; if (back) n = -n; vec4 m0 = uM[3 * m], m1 = uM[3 * m + 1], m2 = uM[3 * m + 2]; vec3 alb = m0.rgb; float coat = m2.x; int pat = int(m0.w + .5);
    if (pat == 1) alb *= .95 + .10 * vn(p * .045 + 3.) * vn(p * .11);
    else if (pat == 2) { vec2 u = (abs(l.z) > .5 ? q.xy : abs(l.x) > .5 ? q.zy : q.xz) / m2.z, g = floor(u), f = abs(u - g - .5); float r = h3(vec3(g, 5.)), e = smoothstep(.470, .455, max(f.x, f.y)); alb = mix(vec3(.62, .60, .56), alb * mix(.62, 1.38, r), e); coat *= e; }
    else if (pat == 3) alb *= .80 + .40 * vn(vec3(q.x * .06, q.y * 1.1, q.z * 1.1)) * (.6 + .8 * vn(vec3(q.x * .02, q.y * .25, q.z * .25) + 9.));
    else if (pat == 4) alb *= .84 + .32 * vn(q * vec3(.9, .9, .9));
    if (m1.r > 0. && seen) { float g = (q.y - m2.z) / m2.w; L += T * m1.rgb * (.55 + .60 * exp(-g * g)) * (pat == 5 ? .80 + .30 * sin(q.y * 4.2) * sin(q.y * 4.2) : 1.) * (back ? 1.7 : .72 + .28 * abs(dot(n, d))); }
    if (m1.w > 0. && m1.r > 0.) return L;
    float F = coat * (.04 + .96 * pow(1. - abs(dot(n, d)), 5.));
    if (rnd() < F) { d = normalize(reflect(d, n) + m2.y * sph()); if (dot(d, n) <= 0.) return L; o = p + n * .02; seen = true; continue; }
    T *= alb; o = p + n * .02;
    for (int i = 0; i < NL; i++) { vec3 c = uL[2 * i].xyz - o; float r = uL[2 * i].w, D = dot(c, c), x = r * r / D; if (x >= 1. || uL[2 * i + 1].r <= 0.) continue; float s = sqrt(1. - x), u = x / (1. + s); vec3 w = ortho(c / sqrt(D), 1. - u * rnd()); float nl = dot(n, w); if (nl <= 0.) continue; L += T * uL[2 * i + 1].rgb * (2. * u * nl * vis(o, w, sqrt(D) - r)); }
    if (uSC.b > 0.) { vec3 w = normalize(uSD + .012 * sph()); float nl = dot(n, w); if (nl > 0.) { vec2 k = (p - w * ((p.z - uWZ) / w.z)).xy + uSo.x * vec2(rnd() + rnd() - 1., rnd() + rnd() - 1.); k.y += uSo.y * k.x; bool in_ = false; for (int i = 0; i < NP; i++) if (k.x > uP[i].x && k.x < uP[i].y && k.y > uP[i].z && k.y < uP[i].w) in_ = true; if (in_) L += T * uSC * (nl * vis(o, w, 160.)); } }
    if (b > 0) { float P = clamp(max(T.r, max(T.g, T.b)), .05, .95); if (rnd() > P) return L; T /= P; }
    d = normalize(n + sph() * .999); seen = false; }
  return L; }
void main(){ vec3 c = vec3(0.); uvec2 P = uvec2(gl_FragCoord.xy);
  for (int s = 0; s < SPP; s++) { S = P.x * 1973u + P.y * 9277u + uint(uPass) * uint(SPP) * 26699u + uint(s) * 26699u + 77u; rnd(); rnd();
    vec2 u = (gl_FragCoord.xy - .5 + vec2(rnd(), rnd())) / uRes; float a = 6.2831853 * rnd(), r = uAp * sqrt(rnd()); vec3 e = uEye + vec3(r * cos(a), r * sin(a), 0.), f = vec3(mix(uRC.x, uRC.y, u.x), mix(uRC.z, uRC.w, u.y), 0.);
    vec3 x = path(e, normalize(f - e)); if (any(isnan(x)) || any(isinf(x))) x = vec3(0.); c += min(x, vec3(12.)); }
  gl_FragColor = vec4(c / float(SPP), 1.) * uW; }`;
// the small picture goes over into the large one: a soft filter of 5 x 5 places takes the last grain away and leaves no steps
const UP = /* glsl */`uniform sampler2D uTex; uniform vec2 uPx; varying vec2 vUv; void main(){ vec3 c = vec3(0.); float w = 0.; for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { float g = exp(-float(x * x + y * y) / SG); c += g * texture2D(uTex, vUv + vec2(x, y) * uPx).rgb; w += g; } gl_FragColor = vec4(c / w, 1.); }`;

// draws the place into the picture far. eye: the lens in units, frame: the sides of the frame at his face, ap: the radius of the lens in units
export async function drawPlace({ place, far, eye, frame, ap, pass, qm, rest, clear, arrived, passes = 96, spp = 4, down = 4, soft = 6.0 }) {
  const n = {}, arr = {}, per = { B: 8, R: 12, E: 12, K: 16, M: 12, L: 8, P: 4 }, none = { B: [0, -9e3, 0, 0, 1, 1, 1, 0], R: [0, -9e3, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1], E: [0, -9e3, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1], K: [0, -9e3, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 0, -9e3, 0, 2], M: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], L: [0, -9e3, 0, 1, 0, 0, 0, 0], P: [1, 0, 1, 0] };
  for (const k in per) { const a = place[k].length ? place[k] : none[k]; arr[k] = new Float32Array(a); n[k] = a.length / per[k]; }
  const W = Math.round(far.width / down), H = Math.round(far.height / down), t = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const U = v => ({ value: v }), V = a => new THREE.Vector3(...a), X = x => x * UNIT, Y = y => (y - 2) * UNIT + EYE, s = place.street, u = { uRC: U(new THREE.Vector4(X(frame[0]), X(frame[1]), Y(frame[2]), Y(frame[3]))), uEye: U(V([X(eye.x), Y(eye.y), (eye.z - FZ) * UNIT])), uE0: U(V(place.env[0])), uE1: U(V(place.env[1])), uE2: U(V(place.env[2])), uSD: U(V(s.d).normalize()), uSC: U(V(s.c)), uSo: U(new THREE.Vector2(s.soft, s.slope)), uRes: U(new THREE.Vector2(W, H)), uAp: U(ap * UNIT), uDist: U(0), uPass: U(0), uW: U(1 / passes), uWZ: U(place.wallZ) };
  for (const k in per) u['u' + k] = U(arr[k]);
  // The browser builds this shader anew the first time and takes it from its store after that, and the two forms differ in the last digit of a number: enough to send a few ways of the light elsewhere. So it is built twice, and only the stored form draws: then every page load gives the same bytes
  const make = () => qm(FRAG(n, spp), u, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), first = make(); pass(first, t); await rest(11); first.dispose();
  // R12: a busy graphics unit can throw a group of passes away without an error, and the room stands darker (E-881). Each pass adds 1 / passes to alpha: when alpha is not 1, all is drawn again
  const m = make(), up = qm(UP.replace('SG', soft.toFixed(2)), { uTex: U(t.texture), uPx: U(new THREE.Vector2(1 / W, 1 / H)) }), lose = new URLSearchParams(location.search).get('lose'), log = window.BAKE = []; let whole = false;
  while (!whole && log.length < 5) { clear(t); for (let i = 0; i < passes; i++) { if (lose && !log.length && i > 5 && i < 12) continue; u.uPass.value = i; pass(m, t); await rest(i); }
    const a = arrived(t); pass(up, far); const b = arrived(far); log.push([+(a * passes).toFixed(2), b]); whole = Math.abs(a - 1) < .002 && Math.abs(b - 1) < .002; }
  if (!whole) throw new Error('the far room is not whole: ' + JSON.stringify(log));
  m.dispose(); t.dispose(); return n;
}
