// Shaders. Each accumulation sample lights the scene with 3 directions drawn from an environment, each with its own shadow map.
import { EYE, LID, MOUTH, TMJ } from './model.js';
const f1 = x => x.toFixed(4);
const EYED = `#define EX ${f1(EYE.x)}\n#define EY ${f1(EYE.y)}\n#define EZ ${f1(EYE.z)}\n#define LXW ${f1(LID.xw)}\n#define LUP ${f1(LID.up)}\n#define LLO ${f1(LID.lo)}\n#define LCL ${f1(LID.close)}\n#define MY ${f1(MOUTH.y)}\n#define MK ${f1(MOUTH.k)}\n#define MG ${f1(MOUTH.gap)}\n#define MW ${f1(MOUTH.w)}\n#define TY ${f1(TMJ.y)}\n#define TZ ${f1(TMJ.z)}\nuniform vec4 uJaw;\nuniform vec2 uSm, uBi, uBo, uLidU, uLidL; uniform float uFu, uFr, uPu, uOp;\nfloat lidC(float x){ float u = min(1., abs(x) / LXW); return LCL * (1. - u * u); }      // where the closed lids meet: a flat arc that runs out at the corners\nfloat gapM(float x){ return MG * pow(max(0., 1. - x * x / (MW * MW)), .75); }\n`;
export const VERT = EYED + /* glsl */`
uniform mat4 uBodyM; uniform float uWid; uniform vec4 uEye; uniform float uOpen; uniform mat4 uEyeM;
varying vec3 vP, vW, vN; varying vec2 vUv; varying vec4 vH; varying vec3 vT;
#ifdef HAIR
attribute vec3 aTan; attribute vec4 aH;
#endif
#ifdef FACE
float g2(vec2 d, vec2 s){ d /= s; return exp(-dot(d, d)); }
// the muscles of the face as one displacement of the head space; skin and hair use the same one
vec3 face(vec3 p){
  float sd = p.x < 0. ? -1. : 1., ax = abs(p.x), L = smoothstep(-.16, .16, p.x), f = smoothstep(.1, .6, p.z); vec3 o = vec3(0.);
  float bi = mix(uBi.x, uBi.y, L), bo = mix(uBo.x, uBo.y, L), sm = mix(uSm.x, uSm.y, L), away = smoothstep(0., .2, ax);
  // frontalis: the inner and the outer half of the brow rise on their own
  float lo = f * smoothstep(2.46, 2.80, p.y), as = sqrt(ax * ax + .03), I = lo * g2(vec2(as - .32, p.y - 2.94), vec2(.33, .36)), O = lo * g2(vec2(ax - .90, p.y - 2.84), vec2(.34, .36));
  o.y += .185 * bi * I + .165 * bo * O; o.z += .012 * (bi * I + bo * O);
  // corrugator: together and down, with a pad between the brows
  float C = f * smoothstep(2.40, 2.72, p.y) * g2(vec2(ax - .34, p.y - 2.88), vec2(.27, .27)); o.x -= sd * .085 * uFu * C * away; o.y -= .150 * uFu * C; o.z += .028 * uFu * f * g2(vec2(ax - .16, p.y - 2.86), vec2(.13, .20));
  // zygomaticus: the corner goes out, up and back; the cheek rises; the ends of the moustache follow
  float cr = f * g2(vec2(ax - .39, p.y - 1.10), vec2(.23, .20)), ck = f * g2(vec2(ax - .80, p.y - 1.56), vec2(.36, .34)), mu = f * g2(vec2(ax - .66, p.y - 1.28), vec2(.23, .24));
  o.x += sd * sm * (.125 * cr + .030 * ck + .085 * mu) * away; o.y += sm * (.130 * cr + .110 * ck + .100 * mu - .020 * f * g2(vec2(ax, p.y - 1.00), vec2(.24, .18))); o.z += sm * (-.035 * cr + .050 * ck);
  // depressor and mentalis: corners down, chin up
  o.y += uFr * (-.080 * cr - .035 * mu + .045 * f * g2(vec2(ax, p.y - .78), vec2(.34, .20))); o.z += .018 * uFr * f * g2(vec2(ax, p.y - .92), vec2(.26, .12));
  // orbicularis: lips narrow and forward
  float lr = f * exp(-(p.y - 1.05) * (p.y - 1.05) / .045) * smoothstep(.78, .22, ax); o.x -= p.x * .36 * uPu * lr; o.z += .075 * uPu * lr * exp(-ax * ax / .06);
  #ifndef HAIR
  float yU = MY + MK * ax * ax, g = gapM(ax), q = yU - p.y;
  if (q > 0. && p.z > .3) { float t = g > .001 ? clamp(q / g, 0., 1.) : 1., w = smoothstep(.0, .28, q - g), gg = mix(g * 1.10, MG * .80 * exp(-ax * ax / .20), w);      // the lip follows its own edge, the chin moves as one soft mass
    o.y += gg * (1. - uOp) * t * (1. - smoothstep(.10, .60, q - g)) * smoothstep(.45, .7, p.z); }
  // the jaw: a stiff bone that turns about its joint in front of the ear and glides forward. The chin and the lower lip go with it in full,
  // the corner of the mouth by half, the cheek less and less; the skin under the chin stretches to the neck
  if (uJaw.x != 0. || uJaw.w != 0.) {
    float in_ = 1. - smoothstep(.22, .46, ax), lip = g > .001 ? smoothstep(0., g, q) : step(0., q), ck2 = smoothstep(-.50, .42, q);
    float w = mix(ck2, lip, in_ * smoothstep(.45, .75, p.z)) * smoothstep(-.20, .42, p.y + .30 * smoothstep(.2, .8, p.z)) * smoothstep(-.35, .25, p.z);
    vec3 P = p + o; float an = uJaw.x * w, c = cos(an), s = sin(an); vec2 k = vec2(P.y - TY, P.z - TZ);
    o.y += k.x * c - k.y * s - k.x + uJaw.y * w; o.z += k.x * s + k.y * c - k.y + uJaw.z * w; o.x += uJaw.w * w;
    o.x -= sd * .10 * uJaw.x * g2(vec2(ax - .88, p.y - 1.34), vec2(.26, .34)) * f;      // the stretched cheek goes in a little
    o.x -= sd * .055 * uOp * g2(vec2(ax - .36, p.y - MY + .06), vec2(.17, .17)) * f; }      // and the corners of the mouth come closer: an open mouth is an oval
  #endif
  return p + o; }
#endif
#ifdef HEAD
// lids: the skin over the eyeball turns about the x axis of the eye, most at the margin and not at all at the fold
void lids(inout vec3 p, inout vec3 n){
  float sd = p.x < 0. ? -1. : 1.; vec3 q = vec3(abs(p.x) - EX, p.y - EY, p.z - EZ); float r = length(q); if (r > .64 || q.z < -.12) return;
  float al = sqrt(max(0., 1. - pow(min(1., abs(q.x) / LXW), 3.0))), th = atan(q.y + .03 * q.x, q.z), tu = LUP * al, tl = -LLO * al, tc = lidC(q.x), lu = sd < 0. ? uLidU.x : uLidU.y, ll = sd < 0. ? uLidL.x : uLidL.y;
  float wr = smoothstep(.62, .47, r), d;
  if (th > tc) d = (tc - tu) * lu * smoothstep(1.02, tu, th); else d = (tc - tl) * ll * smoothstep(-.95, tl, th);
  d *= wr; float c = cos(d), s = sin(d); p.yz = vec2(EY, EZ) + vec2(q.y * c + q.z * s, q.z * c - q.y * s); n.yz = vec2(n.y * c + n.z * s, n.z * c - n.y * s); }
#endif
void main(){
  vec3 p = position, n = normal; vP = position; vUv = vec2(0.); vH = vec4(0.); vT = vec3(0.);
  #ifdef USEUV
  vUv = uv;
  #endif
  #ifdef HEAD
  lids(p, n);
  #endif
  #ifdef FACE
  #ifndef HAIR
  { vec3 a = normalize(abs(n.y) < .9 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), b = cross(n, a); const float e = .010; vec3 p0 = face(p); n = normalize(cross(face(p + a * e) - p0, face(p + b * e) - p0)); if (dot(n, normal) < 0.) n = -n; p = p0; }
  #else
  p = face(p);
  #endif
  #endif
  #ifdef EYE
  vH.xyz = mat3(uEyeM) * position;
  #endif
  #ifdef FUZZ
  p += n * uOpen;
  #endif
  vec4 w = modelMatrix * vec4(p, 1.);
  #ifdef NECK
  float k = smoothstep(-.35, .62, position.y); w = mix(uBodyM * vec4(p, 1.), w, k);
  #endif
  vec3 wn = normalize(mat3(modelMatrix) * n);
  #ifdef SCALEDN
  wn = normalize(transpose(inverse(mat3(modelMatrix))) * n);
  #endif
  #ifdef HAIR
  vec3 T = normalize(mat3(modelMatrix) * aTan), E = uEye.w > .5 ? normalize(uEye.xyz - w.xyz) : uEye.xyz;
  vec3 S = normalize(cross(T, E)); w.xyz += S * aH.x * uWid; vH = aH; vH.x = sign(aH.x); vT = T;
  #endif
  vW = w.xyz; vN = wn;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const DEPTHF = /* glsl */`
varying vec2 vUv;
#ifdef LACE
uniform sampler2D uTex;
#endif
void main(){
  #ifdef LACE
  if (texture2D(uTex, vUv).a < .5) discard;
  #endif
  gl_FragColor = vec4(1.); }`;

export const NOISE = /* glsl */`
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
#ifdef N3
precision highp sampler3D; uniform sampler3D uN3;
float vn(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(uN3, (i + f + .5) / 64., 0.).r; }
#else
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
#endif
float fbm(vec3 p){ return .5 * vn(p) + .25 * vn(p * 2.03 + 7.) + .125 * vn(p * 4.1 + 3.) + .0625 * vn(p * 8.2); }
`;

export const FRAG = '#define N3\n' + EYED + /* glsl */`
precision highp float;
uniform vec3 uCam; uniform vec3 uLDir[3]; uniform vec3 uLCol[3]; uniform mat4 uLMat[3]; uniform sampler2D uS0, uS1, uS2; uniform float uRange, uTexel, uSeed;
uniform float uT; uniform vec3 uColor; uniform float uRough; uniform sampler2D uTex; uniform vec2 uGaze; uniform float uSide, uOpen;
varying vec3 vP, vW, vN; varying vec2 vUv; varying vec4 vH; varying vec3 vT;
${NOISE}
float gs(float x, float s){ return exp(-x * x / (s * s)); }
float shadowD(int k, vec3 wp, out vec2 suv){
  vec4 c = uLMat[k] * vec4(wp, 1.); vec3 q = c.xyz * .5 + .5; suv = q.xy; return q.z; }
float smp(int k, vec2 uv){ return k == 0 ? texture2D(uS0, uv).r : k == 1 ? texture2D(uS1, uv).r : texture2D(uS2, uv).r; }
vec3 vis(int k, vec3 wp, vec3 n, vec3 kd, float bias, float rad){
  float nl = dot(n, uLDir[k]); vec2 uv; float z = shadowD(k, wp + n * bias * (1.6 - abs(nl)), uv);
  if (uv.x < .002 || uv.y < .002 || uv.x > .998 || uv.y > .998 || z > 1.) return vec3(1.);
  float a = h12(gl_FragCoord.xy + uSeed * 17.3 + float(k) * 5.1) * 6.2831; vec3 r = vec3(0.);
  for (int i = 0; i < 2; i++) { float b = a + float(i) * 3.1416, l = rad * uTexel * (.55 + .4 * float(i));
    float d = max(0., (z - smp(k, uv + l * vec2(cos(b), sin(b)))) * uRange - bias * .8); r += exp(-d * kd); }
  return r * .5; }
vec3 bump(vec3 N, float h0, float hx, float hy){
  vec3 px = dFdx(vW), py = dFdy(vW), r1 = cross(py, N), r2 = cross(N, px); float d = dot(px, r1);
  return normalize(abs(d) * N - sign(d) * ((hx - h0) * r1 + (hy - h0) * r2)); }
float ggx(vec3 N, vec3 V, vec3 L, float r, float f0){
  vec3 H = normalize(V + L); float a = r * r, nh = max(dot(N, H), 0.), nl = max(dot(N, L), 0.), nv = max(dot(N, V), .05), d = nh * nh * (a * a - 1.) + 1.;
  float D = a * a / (3.1416 * d * d), k = (r + 1.) * (r + 1.) / 8., G = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k)) * .25;
  float F = f0 + (1. - f0) * pow(1. - max(dot(V, H), 0.), 5.); return min(D * G * F, 8.) * nl; }
vec3 envRefl(vec3 d){     // the room as seen in glossy things: a window at the right, a softer one at the left
  vec3 c = mix(vec3(.10, .08, .06), vec3(.34, .30, .25), smoothstep(-.4, .7, d.y)) * (.5 + .5 * smoothstep(-.3, .6, d.z));
  vec2 q = vec2(d.x / max(d.z, .05), d.y / max(d.z, .05));
  if (d.z > .05) { float w = smoothstep(.03, -.03, max(abs(q.x - .62) - .24, abs(q.y - .62) - .32)); w *= 1. - .75 * smoothstep(.035, .015, abs(q.x - .62)) - .0; c += vec3(1., .93, .82) * 9. * w;
    c += vec3(.7, .8, 1.) * .9 * smoothstep(.12, -.12, max(abs(q.x + .75) - .25, abs(q.y - .4) - .4)); }
  c += vec3(1., .8, .55) * 3. * smoothstep(.75, .95, dot(d, normalize(vec3(.85, .3, .1)))); return c; }

#ifdef SKIN
const mat3 RT = mat3(.36, .48, -.80, -.80, .60, 0., .48, .64, .60);
vec3 bend(vec3 p){ p = RT * p; return p + .11 * sin(p.yzx * 3.7 + 1.) + .05 * sin(p.zxy * 8.3); }
float dots(vec3 p, float dens){ vec3 i = floor(p), f = p - i - .5; float a = h13(i + 3.1), b = h13(i + 17.7), c = h13(i + 31.3), e = h13(i + 47.9); if (e > dens) return 0.; float r = mix(.12, .27, fract(e * 91.7)); return smoothstep(r, r * .35, length(f - (vec3(a, b, c) - .5) * .44)) * (.45 + .55 * fract(e * 37.)); }
#endif
#ifdef HEAD
float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
float skinH(vec3 p){
  float ax = sqrt(p.x * p.x + .0012), h = 0., Ls = smoothstep(-.16, .16, p.x), sm = max(0., mix(uSm.x, uSm.y, Ls)), bi = mix(uBi.x, uBi.y, Ls), bo = mix(uBo.x, uBo.y, Ls), ra = max(0., bi) * gs(sqrt(ax * ax + .03) - .22, .42) + max(0., bo) * gs(ax - .86, .40);
  if (p.z > .2 && p.y > 2.6) { float c = .07 * (bi - bo) * gs(ax, .5) + .05 * cos(p.x * 4.6) + .02 * sin(p.x * 3.) + .012 * sin(p.x * 11. + p.y * 5.), A = .0022 + .0100 * ra;
    float br = .55 + .45 * smoothstep(.35, .6, vn(vec3(p.x * 3.2, p.y * 9., 2.))), w = smoothstep(.98, .3, ax + .10 * sin(p.y * 23.)) * br;
    h -= A * w * (gs(p.y - 3.13 - c, .024) + gs(p.y - 3.28 - c * .8, .024) + .5 * gs(p.y - 3.43 - c * .5, .024));
    h -= (.0012 + .0100 * uFu) * gs(ax - .120 - .9 * pow(max(0., p.y - 2.86), 2.) - .008 * sin(p.y * 14.), .022) * gs(p.y - 2.86, .17); h -= .004 * uFu * gs(p.y - 2.62 - .1 * ax, .022) * smoothstep(.22, .05, ax); }
  vec2 e = vec2(ax - .98, p.y - 2.16); float r = length(e), a = atan(e.y, e.x);     // crow's feet
  if (p.z > .1) h -= (.0007 + .0038 * sm) * smoothstep(.02, .10, r) * smoothstep(.34, .14, r) * pow(.5 + .5 * cos(a * 6.5 + .6 + 2. * r), 4.) * step(-.2, e.x);
  vec2 q = vec2(ax - EX, p.y - EY); float rr = length(q * vec2(1., 1.1));           // fine lines under and over the eyes
  if (p.z > .5) { float lo = smoothstep(-.13, -.30, q.y) * smoothstep(-.36, -.15, q.x) * smoothstep(.50, .30, q.x); h -= .0010 * lo * (gs(rr - .385 - .02 * sin(q.x * 6.), .016) + .7 * gs(rr - .47 + .015 * sin(q.x * 9.), .018));
    float hi = smoothstep(.20, .30, q.y) * smoothstep(.42, .2, abs(q.x)); h -= .0008 * hi * gs(q.y - .345 + .5 * q.x * q.x, .016); }
  if (p.z > .5 && p.y < 1.25) h -= .0012 * smoothstep(.28, .1, ax) * gs(p.y - (MY + MK * ax * ax - gapM(ax)) + .055, .05) * pow(.5 + .5 * sin(p.x * 95. + 6. * vn(p * 7.)), 4.);      // lip lines
  if (p.z > .4 && p.y < 1.8) h -= (.0008 + .0085 * sm) * gs(seg(vec2(ax, p.y), vec2(.45, 1.64), vec2(.74, 1.24)), .055) + .0030 * uFr * gs(p.y - .84 + .25 * ax * ax, .035) * smoothstep(.3, .1, ax);      // cheek fold, chin
  h -= smoothstep(.20, .05, p.y) * (.0035 * gs(p.y - .20 - .10 * ax + .02 * sin(p.x * 9.), .020) + .0025 * gs(p.y - .07 - .12 * ax, .018));
  float po = vn(RT * p * 42.); h -= .0009 * smoothstep(.60, .95, po) * (.5 + .9 * exp(-dot(p - vec3(0., 1.72, 1.6), p - vec3(0., 1.72, 1.6)) / .35));
  h += .0010 * (vn(RT * p * 24.) - .5) + .0009 * (vn(RT * p * 70.) - .5) + .005 * (vn(RT * p * 7.) - .5);
  return h; }
vec3 skinC(vec3 p){
  float ax = abs(p.x); vec3 c = vec3(.615, .352, .258), red = vec3(.60, .185, .125);
  vec3 np = p - vec3(0., 1.71, 1.55); float nose = exp(-dot(np, np) / .17), ck = gs(length(vec2(ax - .84, (p.y - 1.64) * 1.15)), .33) * step(.2, p.z), ear = smoothstep(1.30, 1.46, ax) * smoothstep(1.3, 1.6, p.y) * smoothstep(2.6, 2.3, p.y);
  vec3 b = bend(p); float bl = fbm(b * 2.6 + 3.); c = mix(c, red, clamp(.70 * nose + (.36 + .44 * bl) * ck + .55 * ear, 0., .9));
  c = mix(c, vec3(.632, .378, .272), .6 * smoothstep(2.8, 3.6, p.y));
  float l = length(vec2(ax - EX, p.y - EY)); c = mix(c, vec3(.52, .235, .150), .22 * smoothstep(.56, .34, l) * step(.3, p.z));   // around the eyes
  { float yU = MY + MK * ax * ax, yL = yU - gapM(ax), lw = smoothstep(.36, .16, ax) * step(.5, p.z); c = mix(c, vec3(.46, .150, .110), .68 * lw * smoothstep(-.125, -.060, p.y - yL) * smoothstep(.16, .06, p.y - yU));       // lips
    float in_ = smoothstep(1.20, 1.12, p.z) * step(.8, p.z) * smoothstep(-.03, .0, p.y - yL) * smoothstep(.03, .0, p.y - yU) * step(ax, MW); c = mix(c, vec3(.36, .085, .065), in_); }      // inside of the mouth
  c *= .90 + .21 * fbm(b * 3.1); c = mix(c, c * vec3(1.02, .84, .78), smoothstep(.42, .70, fbm(b * 4.2 + 9.)) * .5);
  float sp = dots(b * 3.1 + 2., .38); c = mix(c, c * vec3(.76, .60, .50), .34 * sp * smoothstep(1.2, 1.9, p.y));     // age spots
  float f = dots(b * 10. + 5., .20 + .55 * ck) * (.45 + .55 * smoothstep(.05, .4, ck)); c = mix(c, c * vec3(.50, .30, .25), .85 * f);      // freckles
  if (p.y > 3. && p.z > .2) c = mix(c, c * vec3(.88, .66, .57), .22 * smoothstep(.55, .75, vn(vec3(p.x * 6., p.y * 13. + .8 * sin(p.x * 5.), 4.))) * gs(p.y - 3.30, .14) * smoothstep(.95, .4, ax));      // reddened skin on the forehead lines
  if (p.y > 2.9 && p.z > .2) { float q = .05 * cos(p.x * 4.6) + .02 * sin(p.x * 3.) + .012 * sin(p.x * 11. + p.y * 5.), w = smoothstep(.98, .3, ax + .10 * sin(p.y * 23.)) * (.35 + .65 * smoothstep(.35, .6, vn(vec3(p.x * 3.2, p.y * 9., 2.))));
    c *= 1. - vec3(.08, .14, .16) * w * (gs(p.y - 3.13 - q, .022) + .9 * gs(p.y - 3.28 - q * .8, .022) + .4 * gs(p.y - 3.43 - q * .5, .022)); }
  float hs = smoothstep(.45, .20, p.z) * smoothstep(3.25, 3.0, p.y) * smoothstep(2.1, 2.4, p.y) * smoothstep(1.1, 1.2, ax); c = mix(c, vec3(.36, .27, .20), .45 * hs);      // scalp under the side hair
  c *= 1. - .14 * smoothstep(.55, .10, p.y);
  return c; }
#endif
#ifdef HAND
// skin lines of an old hand. handLines() in model.js draws the same lines on the CPU: change both together.
uniform vec4 uJ[10]; uniform vec3 uJd[10], uJu[10]; uniform float uJk[10];
float sg(vec2 p, vec4 s){ vec2 a = p - s.xy, d = s.zw - s.xy; return length(a - d * clamp(dot(a, d) / dot(d, d), 0., 1.)); }
float veinM(vec2 p){ float m = 9.; m = min(m, sg(p, vec4(0.255, 0.700, 0.215, 0.500))); m = min(m, sg(p, vec4(0.215, 0.500, 0.150, 0.300))); m = min(m, sg(p, vec4(0.005, 0.720, 0.030, 0.530))); m = min(m, sg(p, vec4(0.030, 0.530, 0.150, 0.300))); m = min(m, sg(p, vec4(0.150, 0.300, 0.185, 0.060))); m = min(m, sg(p, vec4(0.185, 0.060, 0.150, -0.300))); m = min(m, sg(p, vec4(-0.250, 0.660, -0.225, 0.470))); m = min(m, sg(p, vec4(-0.225, 0.470, -0.120, 0.240))); m = min(m, sg(p, vec4(0.030, 0.530, -0.120, 0.390))); m = min(m, sg(p, vec4(-0.120, 0.390, -0.120, 0.240))); m = min(m, sg(p, vec4(-0.120, 0.240, -0.135, -0.300))); return m; }
float palmM(vec2 p){ float m = 9.; m = min(m, sg(p, vec4(0.300, 0.620, 0.130, 0.460))); m = min(m, sg(p, vec4(0.130, 0.460, 0.045, 0.240))); m = min(m, sg(p, vec4(0.045, 0.240, 0.075, 0.000))); m = min(m, sg(p, vec4(0.290, 0.580, -0.020, 0.450))); m = min(m, sg(p, vec4(-0.020, 0.450, -0.260, 0.330))); m = min(m, sg(p, vec4(-0.400, 0.560, -0.120, 0.620))); m = min(m, sg(p, vec4(-0.120, 0.620, 0.120, 0.720))); return m; }
float vein(vec3 p){ if (p.z < .02 || p.y > .76) return 0.; vec2 q = p.xy + vec2(.012 * sin(p.y * 13. + 1.) + .004 * sin(p.y * 27.), .014 * sin(p.x * 19.)); return gs(veinM(q), .029) * smoothstep(.02, .09, p.z) * smoothstep(.74, .62, p.y); }
float crease(vec3 p){ float h = 0.; for (int i = 0; i < 10; i++) { vec3 q = p - uJ[i].xyz; float r = uJ[i].w, l = dot(q, q); if (l > r * r * 2.9) continue;
    float V = dot(q, uJd[i]) / r, w = dot(q, uJu[i]) / r, a = smoothstep(.40, .92, w), b = smoothstep(-.25, -.75, w), u2 = sqrt(max(0., l / (r * r) - V * V - w * w)), sd = smoothstep(.95, .35, u2), br = .45 + .9 * vn(p * 21. + float(i) * 5.);
    float v = V + .05 * sin(u2 * 5. + float(i) * 2.) + .10 * (vn(p * 15. + 3.) - .5), av = abs(v) + .30 * u2 * u2 * step(.10, abs(V));
    float bt = i < 9 ? 1. - smoothstep(0., .3, uJk[i]) : 0., s = dot(q, cross(uJd[i], uJu[i])) / r; h += bt * .0160 * a * (gs(s - .40, .27) + gs(s + .40, .27)) * gs(V, .60);
    h -= a * sd * br * (mix(.15, 1., uJk[i]) + 1.9 * bt) * (.0038 * gs(v, .060) + .0031 * gs(av - .27, .060) + .0018 * gs(av - .50, .060)); h += .0030 * a * gs(V, .55) * sd;
    h -= b * mix(.35, 1., uJk[i]) * br * (.0036 * gs(V - .10 + .16 * u2 * u2, .10) + .0012 * gs(V + .13 + .10 * u2 * u2, .08)); }
  if (p.z < -.04) h -= .0042 * gs(palmM(p.xy + vec2(.010 * sin(p.y * 11.), .010 * sin(p.x * 13.))), .018) * smoothstep(-.04, -.12, p.z) * smoothstep(-.31, -.27, p.z) * smoothstep(0., .22, p.y);
  return h; }
// thin dry skin: a net of very fine lines on the back, and a soft grain everywhere
float skinH(vec3 p){ float bk = smoothstep(-.02, .08, p.z); vec3 b = bend(p); float n1 = abs(vn(b * vec3(13., 30., 13.)) - .5), n2 = abs(vn(b * vec3(30., 12., 22.) + 9.) - .5);
  return crease(p) + .0054 * vein(p) - .0010 * bk * (gs(n1, .07) + .7 * gs(n2, .07)) + .002 * (vn(RT * p * 16.) - .5) + .0012 * (vn(RT * p * 52.) - .5) + .002 * (vn(p * vec3(12., 5., 8.)) - .5); }
vec3 skinC(vec3 p){ vec3 b = bend(p), c = vec3(.615, .360, .255); float m = fbm(b * 4.); c *= .88 + .26 * m; float kn = 0., cr = 0.; for (int i = 0; i < 9; i++) { vec3 q = p - uJ[i].xyz; float r = uJ[i].w; kn += exp(-dot(q, q) / (r * r * .95)); cr += exp(-dot(q, q) / (r * r)) * (gs(dot(q, uJd[i]) / r, .09) + .6 * gs(abs(dot(q, uJd[i])) / r - .29, .08)) * smoothstep(.2, .7, abs(dot(q, uJu[i]) / r)) * max(uJk[i], 1.0 * (1. - smoothstep(0., .3, uJk[i]))); }
  float bk = smoothstep(-.05, .05, p.z); kn += .8 * smoothstep(.16, .0, abs(p.y - .82)) * smoothstep(-.02, .10, p.z);
  c = mix(c, vec3(.62, .245, .175), clamp(.22 * smoothstep(.9, 1.7, p.y) + .28 * kn + .25 * smoothstep(.45, .62, fbm(b * 5. + 4.)), 0., .55));
  c *= 1. - vec3(.15, .24, .27) * min(cr, 1.);                                               // the folds are a little darker and redder
  for (int i = 0; i < 9; i++) { vec3 q = p - uJ[i].xyz; float r = uJ[i].w, bt = 1. - smoothstep(0., .3, uJk[i]); if (bt <= 0. || dot(q, q) > r * r * 2.) continue; float s = dot(q, cross(uJd[i], uJu[i])) / r, V = dot(q, uJd[i]) / r, w = smoothstep(.3, .9, dot(q, uJu[i]) / r); c *= 1. - bt * w * vec3(.06, .085, .09) * gs(V, .75) * (1. - .75 * (gs(s - .42, .24) + gs(s + .42, .24)) * gs(V, .40)); }
  c = mix(c, c * vec3(.72, .86, .98), .50 * vein(p));                                        // veins: cooler, seen through thin skin
  float s = dots(b * 4. + 3., .46); c = mix(c, c * vec3(.68, .50, .40), .46 * s * bk); float s2 = dots(b * 7.5 + 11., .22) * smoothstep(1.0, .55, p.y); c = mix(c, c * vec3(.66, .48, .38), .42 * s2 * bk);      // age spots
  float f = dots(b * 13., .3); return mix(c, c * vec3(.75, .55, .46), .35 * f * bk); }
#endif
#ifdef KNIT
// u in columns, v in rows: a rib of plaited stitches
float knit(vec2 q){ float c = floor(q.x), f = fract(q.x) - .5, rib = sqrt(max(0., 1. - 3.6 * f * f));
  float st = q.y + abs(f) * 1.1 + .13 * h12(vec2(c, 3.)); float s = fract(st) - .5; float y = 1. - 2.6 * s * s; return rib * (.62 + .38 * y); }
vec2 knitUV(){
  #ifdef TORSO
  float th = atan(vP.x, vP.z * 1.35 + 1.2); float s = (abs(vP.x) - (vP.y + 1.62) * .60 / 1.76) * .9465;
  bool fr = vP.z > -.1; if (fr && vP.y > -1.83 && s < .225) return vec2(s / .054, (vP.y * .94 + abs(vP.x) * .34) / .046);
  if (fr && vP.y < -1.4 && abs(vP.x) < .172) return vec2(vP.x / .062 + .5, vP.y / .05);
  if (vP.y < -3.95) return vec2(th * 1.95 / .10, vP.y / .05);
  return vec2(th * 1.95 / .062, vP.y / .046);
  #else
  float cu = step(vUv.y, .40); return vec2(vUv.x * mix(47., 36., cu), vUv.y / .046);
  #endif
}
#endif
#ifdef CLOTH
float weave(vec2 p){ return sin(p.x) * sin(p.y); }
#endif

void main(){
  vec3 V = normalize(uCam - vW), N = normalize(vN), alb = uColor, kd = vec3(60.), wrap = vec3(0.), em = vec3(0.); float rough = uRough, f0 = .04, sheen = 0., ao = 1., alpha = 1., bias = .014, rad = 2.;
  #ifdef FLIP
  if (dot(N, V) < 0.) N = -N;
  #endif

  #ifdef SKIN
    vec3 dx = dFdx(vP), dy = dFdy(vP); float h0 = skinH(vP); vec3 Ng = N; N = bump(N, h0, skinH(vP + dx), skinH(vP + dy));
    alb = skinC(vP); kd = vec3(12., 19., 26.); wrap = vec3(.18, .11, .08); rough = .50;
    #ifdef HAND
    kd *= mix(7., 1.3, smoothstep(.15, .6, vP.y));
    #endif
    #ifdef HEAD
    kd *= mix(5., 1., smoothstep(.2, .6, vP.y));
    #endif
    f0 = .035; bias = .02; rad = 2.5;
    #ifdef HEAD
    rough = mix(.52, .42, exp(-dot(vP - vec3(0., 1.71, 1.55), vP - vec3(0., 1.71, 1.55)) / .2)); { float ax = abs(vP.x), yU = MY + MK * ax * ax, yL = yU - gapM(ax), cl = (1. - uOp) * smoothstep(.46, .30, ax) * step(.4, vP.z); ao *= 1. - .45 * cl * max(gs(vP.y - yU, .016), gs(vP.y - yL, .016)); ao *= 1. - .50 * smoothstep(yU - .01, yU + .02, vP.y) * smoothstep(yU + .24, yU + .12, vP.y) * smoothstep(.40, .20, ax) * step(.9, vP.z); if (vP.z > .8 && ax < MW && vP.y > yL - .02 && vP.y < yU + .02) { ao *= smoothstep(.70, 1.24, vP.z); em += vec3(.040, .0085, .0060) * smoothstep(.70, 1.20, vP.z) * smoothstep(1.22, 1.14, vP.z) * uOp; } }
    { vec3 q = vec3(abs(vP.x) - EX, vP.y - EY, vP.z - EZ); if (q.z > 0. && length(q) < .6) { float al = sqrt(max(0., 1. - pow(min(1., abs(q.x) / LXW), 3.0))), th = atan(q.y + .03 * q.x, q.z); float m = gs(th - LUP * al - .02, .05) * step(abs(q.x), .36) * smoothstep(.45, .41, length(q)); alb = mix(alb, vec3(.22, .10, .065), .34 * m * smoothstep(.31, .20, abs(q.x))); alb = mix(alb, vec3(.55, .25, .19), .35 * gs(th + LLO * al, .08) * step(abs(q.x), .36)); ao *= 1. - .22 * gs(th - .98 + .5 * q.x * q.x, .09) * smoothstep(.38, .15, abs(q.x)) * smoothstep(.55, .45, length(q)); } }
    #endif
  #endif
  #ifdef KNIT
    vec2 q = knitUV(), qx = dFdx(q), qy = dFdy(q); if (dot(qx, qx) + dot(qy, qy) > .8) { qx *= 0.; qy *= 0.; }
    float h = knit(q); N = bump(N, h * .013, knit(q + qx) * .013, knit(q + qy) * .013);
    ao = .56 + .44 * h;
    #ifdef USEUV
    vec3 fp = vec3(vUv.x * 3.1, vUv.y, 2.);
    #else
    vec3 fp = vP;
    #endif
    alb = uColor * (.86 + .28 * h12(floor(q + vec2(0., .5)))) * (.82 + .36 * vn(fp * 3.0)) * (.80 + .4 * vn(fp * vec3(75., 26., 75.)));
    #ifdef FUZZ
    float fr = 1. - abs(dot(normalize(vN), V)), fib = vn(fp * vec3(64., 38., 64.) + uOpen * 90.) * .6 + vn(fp * vec3(130., 60., 130.)) * .4;
    if (h12(gl_FragCoord.xy + uSeed * 31.7 + uOpen * 700.) > smoothstep(.50, .74, fib) * (.05 + .42 * fr * fr) * (1.10 - uOpen * 22.)) { discard; return; }
    N = normalize(vN); ao = .9; alb = uColor * 1.7;
    #endif
    rough = .85; f0 = .02; sheen = .55; kd = vec3(26.); wrap = vec3(.15); rad = 2.5; bias = .03;
  #endif
  #ifdef CLOTH
    vec3 pp = vP * uSide; float cw = weave(pp.xy + vec2(0., pp.z)); vec3 qx = dFdx(pp), qy = dFdy(pp);
    float hh = cw * .5 + (vn(pp * vec3(.12, .9, .12)) + vn(pp * vec3(.9, .12, .12))) * .7; vec3 a1 = pp + qx, a2 = pp + qy;
    float hx = weave(a1.xy + vec2(0., a1.z)) * .5 + (vn(a1 * vec3(.12, .9, .12)) + vn(a1 * vec3(.9, .12, .12))) * .7, hy = weave(a2.xy + vec2(0., a2.z)) * .5 + (vn(a2 * vec3(.12, .9, .12)) + vn(a2 * vec3(.9, .12, .12))) * .7;
    float fd = uOpen * smoothstep(2.6, 1.1, max(length(qx), length(qy))); N = bump(N, hh * fd, hx * fd, hy * fd); alb = uColor * (.86 + .14 * hh) * (.86 + .3 * fbm(vP * 2.2)); f0 = .025; sheen = .18; wrap = vec3(.08); bias = .02;
    #ifdef CHAIR
    float st = smoothstep(.50, .62, fbm(vP * 1.3 + 4.)); alb = mix(alb, alb * vec3(.84, .76, .66), .35 * st); bias = .03;
    float edge = gs(abs(vP.x) - 3.05, .32) * (gs(vP.y + 3.1, .35) + .7 * gs(vP.y - .5, .8)) * step(-1.3, vP.z), wr = smoothstep(.55, .60, fbm(vP * 3.2 + 1.) * .85 + .27 * edge); alb = mix(alb, vec3(.20, .135, .085) * (.7 + .6 * vn(vP * vec3(60., 30., 60.))), .55 * wr * smoothstep(.3, .7, edge));
    #endif
    #ifdef SHIRT
    alb *= 1. - .22 * gs(abs(vP.x) - .165, .008) * step(vP.y, -.1); kd = vec3(14., 18., 22.);
    #endif
  #endif
  #ifdef WALL
    alb = texture2D(uTex, vUv).rgb; f0 = .02; rough = .9;
  #endif
  #ifdef PIC
    alb = texture2D(uTex, vUv).rgb * vec3(.60, .58, .57); f0 = .04; rough = .5;
  #endif
  #ifdef LACE
    vec4 tx = texture2D(uTex, vUv); if (tx.a < .5) discard; vec2 tp = vec2(1. / 1560., 1. / 904.); float hx = texture2D(uTex, vUv + vec2(tp.x * 2., 0.)).r - texture2D(uTex, vUv - vec2(tp.x * 2., 0.)).r, hy = texture2D(uTex, vUv + vec2(0., tp.y * 2.)).r - texture2D(uTex, vUv - vec2(0., tp.y * 2.)).r; N = normalize(N + vec3(-hx, hy, 0.) * .9); alb = uColor * (.35 + .65 * tx.r); rough = .8; f0 = .02; bias = .02; kd = vec3(16.); wrap = vec3(.2);
  #endif
  #ifdef EYE
    // rest frame of the eye: +z looks out. The iris sits behind the cornea.
    vec3 d = normalize(vP); float r = length(d.xy) / .445, a = atan(d.y, d.x);
    vec3 scl = mix(vec3(.82, .76, .67), vec3(.62, .33, .25), .60 * smoothstep(1.35, 2.0, r)); float ve = smoothstep(.62, .75, vn(vec3(a * 9., r * 2.5, 1.))) * smoothstep(1.25, 2., r); scl = mix(scl, vec3(.6, .2, .15), .25 * ve);
    float fib = .60 + .5 * vn(vec3(cos(a) * 9., sin(a) * 9., r * 1.6)) + .4 * vn(vec3(cos(a) * 22., sin(a) * 22., r));
    vec3 ir = mix(vec3(.085, .030, .008), vec3(.37, .160, .036), smoothstep(.52, .84, r)) * fib;
    float glow = smoothstep(1.0, .35, length(d.xy / .445 - vec2(-.30, -.50))); ir *= .70 + 1.25 * glow; ir *= 1. - .90 * smoothstep(.82, 1.0, r);
    ir = mix(vec3(.004), ir, smoothstep(.54, .62, r)); alb = mix(ir, scl, smoothstep(.95, 1.07, r));
    vec3 hp = vH.xyz; hp.x *= uSide; float al = sqrt(max(0., 1. - pow(min(1., abs(hp.x) / LXW), 3.0))), th = atan(hp.y + .03 * hp.x, hp.z), tu = mix(LUP * al, lidC(hp.x), uSide < 0. ? uLidU.x : uLidU.y), tl = mix(-LLO * al, lidC(hp.x), uSide < 0. ? uLidL.x : uLidL.y);
    float up = smoothstep(-.02, .24, tu - th), dn = smoothstep(-.03, .13, th - tl); ao = mix(.38, 1., up) * mix(.60, 1., dn) * mix(.62, 1., smoothstep(1., .75, abs(hp.x) / LXW));
    alb = mix(alb, vec3(.50, .19, .14), .75 * smoothstep(-.31, -.345, hp.x + .02 * abs(hp.y)));      // tear corner
    kd = vec3(14., 22., 26.); wrap = vec3(.15, .1, .08); rough = .22; f0 = -1.; bias = .012;
    vec3 Rf = reflect(-V, N); float F = .03 + .5 * pow(1. - max(dot(N, V), 0.), 5.); em = envRefl(Rf) * F * 2.3 * mix(.25, 1., smoothstep(.02, .14, tu - th)); em += vec3(1., .9, .75) * .35 * gs(th - tl - .035, .022) * al;     // tear line
  #endif
  #ifdef NAIL
    kd = vec3(6., 14., 20.); wrap = vec3(.25, .12, .08); rough = .38; { float ny = vP.y / .078, nx = vP.x / .077; alb = mix(uColor, vec3(.60, .42, .31), .50 * smoothstep(-.50, -.72, ny - .30 * nx * nx)); alb = mix(alb, vec3(.62, .46, .33), smoothstep(.62, .80, ny + .10 * nx * nx)); alb *= .93 + .10 * vn(vec3(vP.x * 150., vP.y * 5., 2.)) + .05 * vn(vP * 40.); ao *= mix(.70, 1., smoothstep(1.02, .86, max(abs(nx), -ny))); }      // root, cut edge and the fine long ridges of an old nail
  #endif
  #ifdef INMOUTH
    ao = .75 * smoothstep(.80, 1.16, vP.z); em = uColor * .035; wrap = vec3(.2, .15, .12); kd = vec3(10., 14., 18.);
  #endif
  #ifdef LENS
    vec3 R = reflect(-V, N); float F = .035 + .9 * pow(1. - max(abs(dot(N, V)), 0.), 5.); vec3 e = envRefl(R) * F * .55; gl_FragColor = vec4(e, .03 + .08 * smoothstep(.40, .47, length(vP.xy))); return;
  #endif
  #ifdef CURTAIN
    float g = smoothstep(uGaze.x, uGaze.y, vW.x), fo = .55 + .45 * N.z; vec3 th = .5 + .5 * vec3(sin(vW.y * 90.) * .1 + .9);
    em = uColor * mix(vec3(.10, .080, .058), vec3(1.35, 1.08, .76), g * g) * mix(.55, 1.15, fo) * mix(.12, 1., smoothstep(-6., -1.5, vW.y)) * (1. - .35 * gs(vW.y - 1.2, .16)); alb = vec3(.35, .31, .25); rough = .9; f0 = .02;
  #endif

  vec3 col = em;
  #ifdef HAIR
    vec3 T = normalize(vT); float s = vH.y, rnd = vH.z; vec3 Nh = normalize(vN * .9 + V * .25); alb = mix(vec3(.35, .30, .255), vec3(.47, .42, .357), smoothstep(-.1, .5, s)) * mix(.30, 1.02, smoothstep(.10, .72, rnd));
    for (int k = 0; k < 3; k++) { vec3 L = uLDir[k]; float tl = dot(T, L), tv = dot(T, V), sl = sqrt(max(0., 1. - tl * tl)), sv = sqrt(max(0., 1. - tv * tv));
      vec3 v = vis(k, vW, L, vec3(6., 6.6, 7.4), .022, 2.); float df = .55 * clamp((dot(Nh, L) + .45) / 1.45, 0., 1.) + .45 * sl * (.35 + .65 * clamp(dot(Nh, L) + .5, 0., 1.));
      float sp = pow(max(0., sl * sv - tl * tv), 34.) * .22; col += uLCol[k] * v * (alb * .3183 * df * 1.15 + sp * .3183); }
    col += alb * vec3(.052, .046, .042);      // light from the room inside the shaded hair
    gl_FragColor = vec4(col, 1.); return;
  #endif
  for (int k = 0; k < 3; k++) {
    vec3 L = uLDir[k]; float nl = dot(N, L);
    #ifdef SKIN
      float ng = dot(Ng, L); vec3 df = clamp((mix(vec3(ng), vec3(nl), vec3(.35, .8, 1.)) + wrap) / (1. + wrap), 0., 1.);
      vec3 v = vis(k, vW, Ng, kd, bias, rad); 
      #ifdef HAND
      vec3 back = vec3(.45, .12, .07) * clamp(-ng, 0., 1.) * v * .35;
      #else
      vec3 back = vec3(.55, .11, .055) * clamp(-ng, 0., 1.) * v * mix(.30, .9, smoothstep(1.27, 1.45, abs(vP.x))) * smoothstep(.36, .62, length(vec3(abs(vP.x) - EX, vP.y - EY, vP.z - EZ)));
      #endif
      col += uLCol[k] * ao * (alb * .3183 * (df * v + back) + (.62 * ggx(N, V, L, rough, f0) + .10 * ggx(N, V, L, .30, f0)) * v.b);
    #else
      vec3 df = clamp((vec3(nl) + wrap) / (1. + wrap), 0., 1.);
      #if defined(WALL) || defined(CURTAIN) || defined(PIC)
      vec3 v = vec3(1.);
      #else
      vec3 v = vis(k, vW, normalize(vN), kd, bias, rad);
      #endif
      float sh = sheen * pow(1. - max(dot(N, V), 0.), 3.) * max(nl, 0.); col += uLCol[k] * v * (alb * .3183 * (df + sh * 2.5) * ao + (f0 < 0. ? 0. : ggx(N, V, L, rough, f0)) * ao);
    #endif
  }
  col += alb * ao * vec3(.030, .024, .020);
  gl_FragColor = vec4(col, 1.);
}`;

export const QUADV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const ADDF = `uniform sampler2D uTex; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(uTex, vUv).rgb, vec3(24.)) * uW, 1.); }`;
export const BLURF = `uniform sampler2D uTex; uniform vec2 uD; uniform float uTh; varying vec2 vUv; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -14; i <= 14; i++) { float f = float(i), g = exp(-f * f / 70.); vec3 s = texture2D(uTex, vUv + uD * f).rgb; c += g * max(s - uTh, vec3(0.)); w += g; } gl_FragColor = vec4(c / w, 1.); }`;
export const FINALF = /* glsl */`
uniform sampler2D uTex, uBl; uniform float uExp, uT; varying vec2 vUv; ${NOISE}
vec3 film(vec3 x){ x *= uExp; vec3 a = x * (x * 2.51 + .03), b = x * (x * 2.43 + .59) + .14; return clamp(a / b, 0., 1.); }
void main(){ vec3 c = texture2D(uTex, vUv).rgb + texture2D(uBl, vUv).rgb * .35;
  vec2 q = vUv - vec2(1.05, .80); c += vec3(1., .74, .46) * .040 * exp(-dot(q * vec2(1., 1.2), q * vec2(1., 1.2)) * 2.6);   // light haze from the window
  for (int i = 0; i < 16; i++) { float f = float(i), a = h12(vec2(f, 1.)), b = h12(vec2(f, 2.)), s = h12(vec2(f, 3.)); vec2 m = vec2(.45 + .55 * a + .012 * sin(uT * (.5 + s) + f), fract(b + .012 * uT * (s - .3))); 
    float d = length((vUv - m) * vec2(1080., 1920.)), r = 1.6 + 2.6 * s; c += vec3(1., .82, .56) * .26 * (.3 + .7 * a) * (.6 + .4 * sin(uT * 1.3 + f * 2.)) * smoothstep(r + 1.5, r - 1., d) * step(.42, m.y); }     // dust in the light
  vec2 v = (vUv - vec2(.52, .56)) * vec2(1.0, .82); c *= 1. - .46 * smoothstep(.28, .9, length(v) * 1.15);
  c *= vec3(1.02, 1., .99); c = film(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.0); c = pow(c, vec3(1. / 2.2));
  c += (h12(gl_FragCoord.xy) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`;
