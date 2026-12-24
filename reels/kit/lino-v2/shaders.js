// Shaders. Each accumulation sample lights the scene with 3 directions drawn from an environment, each with its own shadow map.
import { EYE, LID, MOUTH, TMJ } from './model.js';
const f1 = x => x.toFixed(4);
const EYED = `#define EX ${f1(EYE.x)}\n#define EY ${f1(EYE.y)}\n#define EZ ${f1(EYE.z)}\n#define ER ${f1(EYE.r)}\n#define LXI ${f1(LID.xi)}\n#define LXO ${f1(LID.xo)}\n#define LUP ${f1(LID.up)}\n#define LLO ${f1(LID.lo)}\n#define LCL ${f1(LID.close)}\n#define LRI ${f1(LID.ri)}\n#define LSK ${f1(LID.skin)}\n#define MY ${f1(MOUTH.y)}\n#define MK ${f1(MOUTH.k)}\n#define MG ${f1(MOUTH.gap)}\n#define MW ${f1(MOUTH.w)}\n#define TY ${f1(TMJ.y)}\n#define TZ ${f1(TMJ.z)}\nuniform vec4 uJaw;\nuniform vec2 uSm, uBi, uBo, uLidU, uLidL; uniform float uFu, uFr, uPu, uOp;
// the margins of the lids, the crease and the folds under the eye, as in model.js (eye space, + to the ear)
float larc(float u, float c, float pi, float qi, float po, float qo){ float s = u < c ? (c - u) / (1. + c) : (u - c) / (1. - c); return pow(max(0., 1. - pow(max(s, 0.), u < c ? pi : po)), u < c ? qi : qo); }
float lidX(float x){ return clamp(x < 0. ? x / LXI : x / LXO, -1., 1.); }
float thE(vec3 q){ return atan(q.y + ${f1(LID.tilt)} * q.x + ${f1(LID.mid)}, q.z); }
float lidU(float x){ return LUP * larc(lidX(x), ${f1(LID.pu)}, 2.2, .50, 2.2, .56); }
float lidL(float x){ return -LLO * larc(lidX(x), ${f1(LID.pl)}, 2.2, .55, 2.2, .58); }
float lidC(float x){ float u = lidX(x); return LCL * (1. - u * u); }      // where the closed lids meet: a flat arc that runs out at the corners
float lidV(float x){ return .075 + .070 * smoothstep(.55, 1., abs(lidX(x))); }      // how far the closed upper lid laps over the lower one
float lidE(float x){ return smoothstep(.022, -.015, x < 0. ? -x - LXI : x - LXO); }      // 1 on the lid, 0 beyond the corners
float bow(float x, float w, float p, float q){ return pow(max(0., 1. - pow(min(1., abs(x) / w), p)), q); }
float creaseY(float x){ return -.037 + .276 * bow(x, .46, 2.4, .72) - .045 * smoothstep(.05, .40, x); }
float foldY(float x, int k){ return k == 0 ? .02 - .302 * bow(x + .02, .41, 2.2, .60) : k == 1 ? .03 + .040 * x - .410 * bow(x - .02, .52, 2., .62) : .02 - .035 * x - .480 * bow(x - .06, .62, 2., .66); }
float foldW(float x, int k){ return k == 0 ? smoothstep(-.38, -.20, x) * smoothstep(.24, -.12, x) : k == 1 ? .92 * smoothstep(-.32, .04, x) * smoothstep(.46, .16, x) : .75 * smoothstep(-.04, .16, x) * smoothstep(.50, .27, x); }
float gapM(float x){ return MG * pow(max(0., 1. - x * x / (MW * MW)), .75); }\n`;
export const VERT = EYED + /* glsl */`
uniform mat4 uBodyM; uniform float uWid; uniform vec4 uEye; uniform float uOpen; uniform mat4 uEyeM;
varying vec3 vP, vW, vN; varying vec2 vUv; varying vec4 vH; varying vec3 vT;
#ifdef HAIR
attribute vec3 aTan; attribute vec4 aH;
#endif
#ifdef HAND
attribute float aO;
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
attribute vec2 aC; attribute vec3 aCN;
void lids(inout vec3 p, inout vec3 n){
  float sd = p.x < 0. ? -1. : 1.; vec3 q = vec3(abs(p.x) - EX, p.y - EY, p.z - EZ); float r = length(q); if (r > .64 || q.z < -.12) return;
  float th = thE(q), tu = lidU(q.x), tl = lidL(q.x), tc = lidC(q.x), lu = sd < 0. ? uLidU.x : uLidU.y, ll = sd < 0. ? uLidL.x : uLidL.y;
  float wr = smoothstep(.64, .50, r) * smoothstep(-.12, .10, q.z), d;
  if (th > tc) {      // the more the lid closes, the more it unrolls from under its fold: the strip between margin and crease becomes a smooth cap on the eyeball
    float cy = q.y + ${f1(LID.tilt)} * q.x - creaseY(q.x), cm = min(sqrt(max(.02, LSK * LSK - q.x * q.x)) * sin(tu) - ${f1(LID.mid)} + ${f1(LID.tilt)} * q.x - creaseY(q.x), -.03), shut = smoothstep(.12, .75, lu) * smoothstep(.42, .31, abs(q.x));
    float f = clamp((cy - .045) / (cm - .045), 0., 1.); f = mix(f, f * f * (3. - 2. * f), .5);
    d = (tc - lidV(q.x) * lidE(q.x) * max(lu, 0.) - tu) * lu * mix(smoothstep(1.00, tu + .02, th), f, shut);
  } else d = (tc + .015 * lidE(q.x) * max(ll, 0.) - tl) * ll * smoothstep(-1.00, tl, th);
  { float e = q.x < 0. ? -q.x - LXI : q.x - LXO, k = clamp(max(lu, 0.), 0., 1.) * smoothstep(-.030, -.004, e) * smoothstep(.060, .034, e) * smoothstep(.31, .16, abs(th - tc)); d = mix(d, tc - th, k); }      // the round end of the opening closes on the same line
  d *= wr; float c = cos(d), s = sin(d); p.yz = vec2(EY, EZ) + vec2(q.y * c + q.z * s, q.z * c - q.y * s); n.yz = vec2(n.y * c + n.z * s, n.z * c - n.y * s);
  // on the way to the closed eye the skin takes the shape that model.js found for it: one smooth cap
  float cl = aC.x * (th > tc ? smoothstep(.12, .80, lu) : smoothstep(.25, 1., ll)); if (cl > 0.) { vec2 h = p.yz - vec2(EY, EZ); p.yz = vec2(EY, EZ) + h * mix(1., aC.y / max(length(h), .05), cl); n = normalize(mix(n, aCN, cl)); } }
#endif
void main(){
  vec3 p = position, n = normal; vP = position; vUv = vec2(0.); vH = vec4(0.); vT = vec3(0.);
  #ifdef USEUV
  vUv = uv;
  #endif
  #ifdef HAND
  vH.x = aO;
  #endif
  #ifdef HEAD
  lids(p, n); vT = vec3(thE(vec3(abs(p.x) - EX, p.y - EY, p.z - EZ)), p.yz);      // the angle of this skin after the lids have moved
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
  if (p.z > .3) { vec2 q = vec2(ax - EX, p.y - EY);
    { vec2 e = q - vec2(.22, -.03); float r = length(e), a = atan(e.y, e.x) + .35 * (r - .2) * sign(e.y); float w = smoothstep(.11, .19, r) * step(0., e.x); vec4 le = vec4(smoothstep(.38, .20, r), .75 * smoothstep(.32, .18, r), smoothstep(.43, .22, r), .55 * smoothstep(.34, .20, r));      // fine lines that fan out at the outer corner
      h -= w * (.0031 + .0040 * sm) * dot(le, vec4(gs((a - .50) * r, .018), gs((a - .13) * r, .020), gs((a + .22) * r, .019), gs((a + .60) * r, .021))); h += w * (.0011 + .0021 * sm) * le.x * (gs((a - .32) * r, .028) + gs((a + .05) * r, .028) + gs((a + .41) * r, .028)); }
    float b = smoothstep(.46, .24, abs(q.x)), f0 = foldW(q.x, 0), f1 = foldW(q.x, 1), f2 = foldW(q.x, 2);      // the folds under the eye get deeper in a smile
    h -= sm * .54 * (.0060 * f0 * gs(q.y - foldY(q.x, 0), .029) + .0065 * f1 * gs(q.y - foldY(q.x, 1), .032) + .0055 * f2 * gs(q.y - foldY(q.x, 2), .034));
    h -= .0004 * b * (gs(q.y - .5 * (foldY(q.x, 0) + foldY(q.x, 1)) - .01 * sin(q.x * 9.), .008) + .8 * gs(q.y - .5 * (foldY(q.x, 1) + foldY(q.x, 2)) + .01 * sin(q.x * 11.), .009));
    h -= .0007 * b * gs(q.y - creaseY(q.x) - .10 - .02 * q.x, .014); }
  if (p.z > .5 && p.y < 1.25) h -= .0012 * smoothstep(.28, .1, ax) * gs(p.y - (MY + MK * ax * ax - gapM(ax)) + .055, .05) * pow(.5 + .5 * sin(p.x * 95. + 6. * vn(p * 7.)), 4.);      // lip lines
  if (p.z > .4 && p.y < 1.8) h -= (.0008 + .0085 * sm) * gs(seg(vec2(ax, p.y), vec2(.45, 1.64), vec2(.74, 1.24)), .055) + .0030 * uFr * gs(p.y - .84 + .25 * ax * ax, .035) * smoothstep(.3, .1, ax);      // cheek fold, chin
  h -= smoothstep(.20, .05, p.y) * (.0035 * gs(p.y - .20 - .10 * ax + .02 * sin(p.x * 9.), .020) + .0025 * gs(p.y - .07 - .12 * ax, .018));
  float po = vn(RT * p * 42.); h -= .0009 * smoothstep(.60, .95, po) * (.5 + .9 * exp(-dot(p - vec3(0., 1.72, 1.6), p - vec3(0., 1.72, 1.6)) / .35));
  h += .0010 * (vn(RT * p * 24.) - .5) + .0009 * (vn(RT * p * 70.) - .5) + .005 * (vn(RT * p * 7.) - .5);
  return h; }
vec3 skinC(vec3 p){
  float ax = abs(p.x); vec3 c = vec3(.632, .380, .289), red = vec3(.655, .205, .160);
  vec3 np = p - vec3(0., 1.71, 1.55); float nose = exp(-dot(np * vec3(1.25, 1., 1.), np * vec3(1.25, 1., 1.)) / .105), ck = gs(length(vec2(ax - .84, (p.y - 1.60) * 1.10)), .29) * step(.2, p.z), ear = smoothstep(1.30, 1.46, ax) * smoothstep(1.3, 1.6, p.y) * smoothstep(2.6, 2.3, p.y);
  vec3 b = bend(p); float bl = fbm(b * 2.6 + 3.); c = mix(c, red, clamp(.80 * nose + (.42 + .34 * bl) * ck + .30 * ear, 0., .9));
  c = mix(c, vec3(.632, .378, .272), .6 * smoothstep(2.8, 3.6, p.y));
  float l = length(vec2(ax - EX, p.y - EY)); c = mix(c, vec3(.625, .315, .225), .45 * smoothstep(.60, .34, l) * step(.3, p.z));   // around the eyes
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
    float bt = i < 9 ? 1. - smoothstep(0., .3, uJk[i]) : 0., s = dot(q, cross(uJd[i], uJu[i])) / r; h += bt * .0060 * a * (gs(s - .46, .26) + gs(s + .46, .26)) * gs(V, .45);
    bool end = i < 8 && (i & 1) == 1; float str = i == 8 ? 0. : (1. - bt) * uJk[i]; h += str * a * (end ? .0018 * smoothstep(.34, .20, abs(V)) : .0042 * smoothstep(.58, .40, abs(V))) * smoothstep(.84, .60, u2);      // the flat top of a straight joint
    h -= a * sd * br * ((i == 9 ? 2.6 : i < 8 && !end ? 2.2 : 1.) * mix(.15, 1., uJk[i]) + 1.9 * bt) * (end ? .0042 * gs(abs(v) - .17 + .2 * u2 * u2, .065) : .0038 * gs(v, .060) + .0031 * gs(av - .27, .060) + .0018 * gs(av - .50, .060)); h += .0030 * a * gs(V, .55) * sd;
    h -= b * mix(.35, 1., uJk[i]) * br * (.0036 * gs(V - .10 + .16 * u2 * u2, .10) + .0012 * gs(V + .13 + .10 * u2 * u2, .08)); }
  if (p.z < -.04) h -= .0042 * gs(palmM(p.xy + vec2(.010 * sin(p.y * 11.), .010 * sin(p.x * 13.))), .018) * smoothstep(-.04, -.12, p.z) * smoothstep(-.31, -.27, p.z) * smoothstep(0., .22, p.y);
  return h; }
// the middle joints, where thin skin lies over bone. x: the edge that catches the light (bent: the corner; straight: both ends of the flat top); y: the top of a bent knuckle; z: the flat top of a straight one; w: its folds
vec4 edgeK(vec3 p){ vec4 k = vec4(0.); for (int j = 0; j < 5; j++) { int i = j < 4 ? j * 2 : 9; vec3 q = p - uJ[i].xyz; float r = uJ[i].w; if (dot(q, q) > r * r * 2.6) continue; float bt = 1. - smoothstep(0., .3, uJk[i]), st = (1. - bt) * uJk[i], s = dot(q, cross(uJd[i], uJu[i])) / r, V = dot(q, uJd[i]) / r, w = smoothstep(.40, .78, dot(q, uJu[i]) / r), v = V + .05 * sin(abs(s) * 5. + float(i) * 2.) + .10 * (vn(p * 15. + 3.) - .5), av = abs(v) + .30 * s * s * step(.10, abs(V));
    k = max(k, w * vec4(max(bt * gs(V + .06, .26) * smoothstep(.95, .55, abs(s)) * (1. - .45 * gs(s, .20)), .75 * st * gs(abs(V) - .50, .10) * smoothstep(.85, .45, abs(s))), bt * gs(V, .80) * smoothstep(1.1, .5, abs(s)), st * smoothstep(.70, .38, abs(V)) * smoothstep(.95, .55, abs(s)), st * smoothstep(.95, .45, abs(s)) * (gs(v, .075) + .9 * gs(av - .27, .075) + .6 * gs(av - .50, .075)))); } return k; }
// thin dry skin: a net of very fine lines on the back, and a soft grain everywhere
float skinH(vec3 p){ float bk = smoothstep(-.02, .08, p.z); vec3 b = bend(p); float n1 = abs(vn(b * vec3(13., 30., 13.)) - .5), n2 = abs(vn(b * vec3(30., 12., 22.) + 9.) - .5);
  return crease(p) + .0070 * vein(p) - .0010 * bk * (gs(n1, .07) + .7 * gs(n2, .07)) + .002 * (vn(RT * p * 16.) - .5) + .0012 * (vn(RT * p * 52.) - .5) + .002 * (vn(p * vec3(12., 5., 8.)) - .5); }
vec3 skinC(vec3 p){ vec3 b = bend(p), c = vec3(.615, .360, .255); float m = fbm(b * 4.); c *= .88 + .26 * m; float kn = 0., cr = 0.; for (int i = 0; i < 10; i++) { vec3 q = p - uJ[i].xyz; float r = uJ[i].w; kn += exp(-dot(q, q) / (r * r * .95)); cr += exp(-dot(q, q) / (r * r)) * (gs(dot(q, uJd[i]) / r, .09) + .6 * gs(abs(dot(q, uJd[i])) / r - .29, .08)) * smoothstep(.2, .7, abs(dot(q, uJu[i]) / r)) * max(uJk[i], 1.0 * (1. - smoothstep(0., .3, uJk[i]))); }
  float bk = smoothstep(-.05, .05, p.z); kn += .8 * smoothstep(.16, .0, abs(p.y - .82)) * smoothstep(-.02, .10, p.z);
  c = mix(c, vec3(.62, .245, .175), clamp(.22 * smoothstep(.9, 1.7, p.y) + .28 * kn + .25 * smoothstep(.45, .62, fbm(b * 5. + 4.)), 0., .55));
  c *= 1. - vec3(.15, .24, .27) * min(cr, 1.);                                               // the folds are a little darker and redder
  for (int i = 0; i < 9; i++) { vec3 q = p - uJ[i].xyz; float r = uJ[i].w, bt = 1. - smoothstep(0., .3, uJk[i]); if (bt <= 0. || dot(q, q) > r * r * 2.) continue; float s = dot(q, cross(uJd[i], uJu[i])) / r, V = dot(q, uJd[i]) / r, w = smoothstep(.3, .9, dot(q, uJu[i]) / r); c *= 1. - bt * w * vec3(.06, .085, .09) * gs(V, .75) * (1. - .75 * (gs(s - .42, .24) + gs(s + .42, .24)) * gs(V, .40)); }
  { vec4 k = edgeK(p); float n = .6 + .8 * vn(p * 13.); c = mix(c, vec3(.62, .225, .155), .42 * k.y * n); c = mix(c, vec3(.60, .250, .180), .34 * k.z * n); c *= 1. - vec3(.20, .33, .38) * min(k.w, 1.) * (.55 + .5 * vn(p * 21.)); c = mix(c, c * vec3(1.16, 1.20, 1.18), k.x); }
  { float mo = fbm(b * 6. + 2.); c = mix(c, c * vec3(1.06, .88, .84), .55 * smoothstep(.46, .68, mo)); c = mix(c, c * vec3(1.05, 1.06, .98), .55 * smoothstep(.52, .32, mo)); }      // the uneven tone of old skin
  { vec2 q = p.xy + .030 * (vec2(vn(p * 17.), vn(p * 17. + 5.)) - .5); float ag = max(smoothstep(.058, .030, length((q - vec2(-.165, .335)) * vec2(1., .78))), max(.85 * smoothstep(.044, .022, length((q - vec2(.115, .170)) * vec2(.85, 1.))), .75 * smoothstep(.040, .018, length(q - vec2(-.045, .075))))); c = mix(c, c * vec3(.61, .49, .42), .72 * ag * smoothstep(-.02, .06, p.z)); }      // three age spots on the back of the hand
  c = mix(c, c * vec3(.72, .86, .98), .62 * vein(p));                                        // veins: cooler, seen through thin skin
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
  vec3 V = normalize(uCam - vW), N = normalize(vN), alb = uColor, kd = vec3(60.), wrap = vec3(0.), em = vec3(0.); float edgeL = 0., rough = uRough, f0 = .04, sheen = 0., ao = 1., alpha = 1., bias = .014, rad = 2.;
  #ifdef FLIP
  if (dot(N, V) < 0.) N = -N;
  #endif

  #ifdef SKIN
    vec3 cp = vP, cc = vP; float st = 0.;      // cp: place for the relief, cc: place for the colour
    #ifdef HEAD
    { vec3 q = vec3(abs(vP.x) - EX, vP.y - EY, vP.z - EZ); if (q.z > -.05 && abs(q.x) < .42 && length(q) < .64) { st = smoothstep(.10, .70, vP.x < 0. ? uLidU.x : uLidU.y) * smoothstep(.090, .010, q.y + .05 * q.x - creaseY(q.x)) * smoothstep(.0, .06, thE(q) - lidC(q.x)) * smoothstep(.42, .33, abs(q.x)); cc = mix(vP, vec3(vP.x, vT.yz), st); st = max(st, smoothstep(.20, .90, vP.x < 0. ? uLidL.x : uLidL.y) * smoothstep(.06, .0, thE(q) - lidC(q.x)) * smoothstep(.42, .33, abs(q.x))); cp = mix(vP, vec3(vP.x, vT.yz), st); } }
    #endif
    vec3 dx = dFdx(cp), dy = dFdy(cp); float h0 = skinH(cp); vec3 Ng = N; N = bump(N, h0, skinH(cp + dx), skinH(cp + dy));
    alb = skinC(cc); kd = vec3(12., 19., 26.); wrap = vec3(.18, .11, .08); rough = .50;
    #ifdef HEAD
    kd = vec3(13., 17.5, 21.); wrap = vec3(.20, .155, .125);
    #endif
    #ifdef HAND
    kd *= mix(7., 1.3, smoothstep(.15, .6, vP.y));
    float tk = edgeK(vP).x, cl = vH.x; ao *= 1. - .62 * cl; alb *= mix(vec3(1.), vec3(.74, .50, .44), cl);      // skin on skin: a darker, redder line
    #endif
    #ifdef HEAD
    kd *= mix(5., 1., smoothstep(.2, .6, vP.y));
    #endif
    f0 = .035; bias = .02; rad = 2.5;
    #ifdef HAND
    rough = mix(.56, .33, .8 * tk); f0 = mix(f0, .050, tk);
    #endif
    #ifdef HEAD
    rough = mix(.52, .42, exp(-dot(vP - vec3(0., 1.71, 1.55), vP - vec3(0., 1.71, 1.55)) / .2)); { float ax = abs(vP.x), yU = MY + MK * ax * ax, yL = yU - gapM(ax), cl = (1. - uOp) * smoothstep(.46, .30, ax) * step(.4, vP.z); ao *= 1. - .45 * cl * max(gs(vP.y - yU, .016), gs(vP.y - yL, .016)); ao *= 1. - .50 * smoothstep(yU - .01, yU + .02, vP.y) * smoothstep(yU + .24, yU + .12, vP.y) * smoothstep(.40, .20, ax) * step(.9, vP.z); if (vP.z > .8 && ax < MW && vP.y > yL - .02 && vP.y < yU + .02) { ao *= smoothstep(.70, 1.24, vP.z); em += vec3(.040, .0085, .0060) * smoothstep(.70, 1.20, vP.z) * smoothstep(1.22, 1.14, vP.z) * uOp; } }
    { vec3 q = vec3(abs(vP.x) - EX, vP.y - EY, vP.z - EZ); float r = length(q); if (q.z > 0. && r < .64) { float th = thE(q), tu = lidU(q.x), tl = lidL(q.x), in_ = smoothstep(.31, .255, abs(q.x)), cy = q.y + .05 * q.x - creaseY(q.x), sm = max(0., mix(uSm.x, uSm.y, step(0., vP.x)));
      float shu = smoothstep(.45, .95, vP.x < 0. ? uLidU.x : uLidU.y), mg = (1. - shu) * in_ * smoothstep(LSK + .004, LSK - .030, r) * smoothstep(.10, .02, max(th - tu, tl - th)); float hi = smoothstep(-.06, .06, th); alb = mix(alb, mix(vec3(.50, .255, .195), vec3(.60, .31, .235), hi), .70 * mg); edgeL = .75 * mg * hi; ao *= 1. - .28 * mg * (1. - hi); { float e = max(-q.x - LXI, q.x - LXO); ao *= 1. - .50 * (1. - shu) * smoothstep(-.10, -.01, e) * smoothstep(.035, .012, e) * gs(th, .20); } rough = mix(rough, .46, mg);      // the thick edge of both lids: skin, a little pink and wet
      alb = mix(alb, vec3(.60, .26, .19), .30 * in_ * gs(th - tl + .05, .07)); alb = mix(alb, vec3(.62, .27, .21), .5 * smoothstep(-.22, -.28, q.x) * gs(th, .16) * smoothstep(.44, .38, r));      // under the lower lashes, inner corner
      float fo = (.22 + .36 * sm) * (foldW(q.x, 0) * gs(q.y - foldY(q.x, 0), .029) + foldW(q.x, 1) * gs(q.y - foldY(q.x, 1), .032) + foldW(q.x, 2) * gs(q.y - foldY(q.x, 2), .034)), cr = .60 * gs(cy, .034) * smoothstep(.44, .20, abs(q.x)) * (1. - smoothstep(.15, .75, vP.x < 0. ? uLidU.x : uLidU.y)); alb *= 1. - vec3(.04, .12, .14) * max(fo, cr); ao *= 1. - .10 * fo - .16 * cr;
      N = normalize(mix(N, Ng, .35 * st));      // a closed lid is smooth, with one soft line where the lids meet
      float ll_ = shu * smoothstep(.300, .19, abs(q.x)), sm_ = lidC(q.x) - lidV(q.x) + .012; alb = mix(alb, vec3(.21, .088, .058), ll_ * .78 * gs(vT.x - sm_, vT.x > sm_ ? .040 : .034)); ao *= 1. - .30 * ll_ * gs(vT.x - sm_, .09); } }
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
    vec3 d = normalize(vP); float r = length(d.xy) * ER / LRI, a = atan(d.y, d.x);
    vec3 scl = mix(vec3(.94, .880, .820), vec3(.80, .56, .47), .40 * smoothstep(1.45, 2., r)); float ve = smoothstep(.62, .75, vn(vec3(a * 9., r * 2.5, 1.))) * smoothstep(1.2, 1.9, r); scl = mix(scl, vec3(.6, .2, .15), .05 * ve);
    float fib = .74 + .26 * vn(vec3(cos(a) * 11., sin(a) * 11., r * 1.4)) + .26 * vn(vec3(cos(a) * 30., sin(a) * 30., r));
    vec3 ir = mix(vec3(.060, .0220, .0052), vec3(.222, .0880, .0155), smoothstep(.50, .84, r)) * fib;      // a deep warm amber, darker toward the pupil
    float glow = smoothstep(1.15, .20, length(d.xy * ER / LRI - vec2(-.16, -.62))); ir *= .60 + 1.75 * glow; ir *= 1. - .88 * smoothstep(.80, .99, r);      // light gathers in the lower part; a dark ring at the edge
    ir = mix(vec3(.0030), ir, smoothstep(.485, .56, r)); alb = mix(ir, scl, smoothstep(.95, 1.06, r));
    vec3 hp = vH.xyz; hp.x *= uSide; float th = thE(hp), lu = uSide < 0. ? uLidU.x : uLidU.y, tc = lidC(hp.x), tu = mix(lidU(hp.x), tc - lidV(hp.x) * max(lu, 0.), lu), tl = mix(lidL(hp.x), tc + .015, uSide < 0. ? uLidL.x : uLidL.y);
    float up = smoothstep(-.05, .30, tu - th), dn = smoothstep(-.03, .12, th - tl); ao = mix(.52, 1., up) * mix(.94, 1., dn) * mix(.88, 1., smoothstep(1., .70, abs(lidX(hp.x))));
    float cr = smoothstep(-.206, -.244, hp.x + .30 * abs(th - .5 * (tu + tl)) * ER); alb = mix(alb, vec3(.80, .45, .37), .80 * cr);      // the small pink wedge at the inner corner
    kd = vec3(14., 22., 26.); wrap = vec3(.18, .12, .09); rough = .22; f0 = -1.; bias = .012;
    // the wet eye: one soft highlight high on the iris on the side of the window, a faint second one low on the other side, and the room at a low angle
    float open_ = smoothstep(.0, .10, tu - th); vec2 h1 = (N - normalize(V + normalize(vec3(.40, .66, 1.)))).xy, h2 = (N - normalize(V + normalize(vec3(-.42, -.40, 1.)))).xy; h1 = mat2(.96, -.26, .26, .96) * h1;
    float s1 = smoothstep(1.55, .20, length(h1 / vec2(.078, .092))), s2 = smoothstep(1.6, .2, length(h2 / vec2(.085, .060)));
    vec3 Rf = reflect(-V, N); float F = .02 + .45 * pow(1. - max(dot(N, V), 0.), 5.); em = min(envRefl(Rf), vec3(.8)) * F * 1.3 * mix(.25, 1., open_) + (vec3(1., .94, .85) * 1.45 * s1 * s1 + vec3(1., .88, .74) * .09 * s2) * mix(.15, 1., open_);
    em += vec3(1., .90, .78) * .18 * gs(th - tl - .022, .014) * smoothstep(1., .72, abs(lidX(hp.x))) * (.5 + .5 * vn(vec3(hp.x * 22., 1., 3.)));     // tear line
  #endif
  #ifdef NAIL
    kd = vec3(6., 14., 20.); wrap = vec3(.25, .12, .08); rough = .38; { float ny = vP.y / .078, nx = vP.x / .077; alb = mix(uColor, vec3(.60, .42, .31), .50 * smoothstep(-.50, -.72, ny - .30 * nx * nx)); alb = mix(alb, vec3(.62, .46, .33), smoothstep(.62, .80, ny + .10 * nx * nx)); alb *= .93 + .10 * vn(vec3(vP.x * 150., vP.y * 5., 2.)) + .05 * vn(vP * 40.); ao *= mix(.70, 1., smoothstep(1.02, .86, max(abs(nx), -ny))); }      // root, cut edge and the fine long ridges of an old nail
  #endif
  #ifdef INMOUTH
    ao = .75 * smoothstep(.80, 1.16, vP.z); em = uColor * .035; wrap = vec3(.2, .15, .12); kd = vec3(10., 14., 18.);
  #endif
  #ifdef LENS
    vec3 R = reflect(-V, N); float F = .035 + .9 * pow(1. - max(abs(dot(N, V)), 0.), 5.); vec3 e = envRefl(R) * F * .55; gl_FragColor = vec4(e * .6, .02 + .06 * smoothstep(.40, .47, length(vP.xy))); return;
  #endif
  #ifdef CURTAIN
    float g = smoothstep(uGaze.x, uGaze.y, vW.x), fo = .55 + .45 * N.z; vec3 th = .5 + .5 * vec3(sin(vW.y * 90.) * .1 + .9);
    em = uColor * mix(vec3(.10, .080, .058), vec3(1.35, 1.08, .76), g * g) * mix(.55, 1.15, fo) * mix(.12, 1., smoothstep(-6., -1.5, vW.y)) * (1. - .35 * gs(vW.y - 1.2, .16)); alb = vec3(.35, .31, .25); rough = .9; f0 = .02;
  #endif

  vec3 col = em;
  #ifdef HEAD
  // the thin frame and the brow throw no hard shadow inside the glasses: light from the room and from the lit cheek fills it
  float lift = step(.4, vP.z) * smoothstep(.64, .36, length((vec2(abs(vP.x), vP.y) - vec2(EX + .03, EY)))) * (vP.x < 0. ? .58 : .24); lift = max(lift, .50 * edgeL); lift = max(lift, smoothstep(.0, .5, vP.z) * .22 * smoothstep(.25, -.15, vP.x));
  #endif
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
      #ifdef HEAD
      v = mix(v, vec3(1., .93, .86), lift);
      #endif
      #ifdef HAND
      vec3 back = vec3(.45, .12, .07) * clamp(-ng, 0., 1.) * v * .35;
      #else
      vec3 back = vec3(.50, .15, .085) * clamp(-ng, 0., 1.) * v * mix(.20, .60, smoothstep(1.27, 1.45, abs(vP.x))) * smoothstep(.40, .66, length(vec3(abs(vP.x) - EX, vP.y - EY, vP.z - EZ)));
      #endif
      col += uLCol[k] * ao * (alb * .3183 * (df * v + back) + (.62 * ggx(N, V, L, rough, f0) + .10 * ggx(N, V, L, .30, f0)) * v.b);
    #else
      vec3 df = clamp((vec3(nl) + wrap) / (1. + wrap), 0., 1.);
      #if defined(WALL) || defined(CURTAIN) || defined(PIC)
      vec3 v = vec3(1.);
      #else
      vec3 v = vis(k, vW, normalize(vN), kd, bias, rad);
      #ifdef EYE
      v = mix(v, vec3(1., .96, .92), .45);
      #endif
      #endif
      float sh = sheen * pow(1. - max(dot(N, V), 0.), 3.) * max(nl, 0.); col += uLCol[k] * v * (alb * .3183 * (df + sh * 2.5) * ao + (f0 < 0. ? 0. : ggx(N, V, L, rough, f0)) * ao);
    #endif
  }
  col += alb * ao * vec3(.030, .024, .020);
  #ifdef HEAD
  col += alb * ao * vec3(.062, .066, .062) * (.65 + .35 * N.z + .8 * smoothstep(1.25, 1.45, abs(vP.x)));      // light from the room keeps the shaded side of the face a warm peach
  #endif
  #ifdef EYE
  col += alb * ao * vec3(.070, .068, .064);
  #endif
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
