// Shaders. Each accumulation sample lights the scene with 3 directions drawn from an environment, each with its own shadow map.
import { EYE, LID, MOUTH, TMJ, browFit } from './head.js';
import { browMid } from './model.js';
const f1 = x => x.toFixed(4), v3 = c => `vec3(${c.map(f1).join(', ')})`;
let L = null;
export let VERT = '', FRAG = '';
// The cheek in a smile, in units (0.0164 is 1 mm). l: the skin goes up (centre x y, width, upper and lower half of the height, how far); f: the pad gets fuller in one long bulge (forward, out);
// b: the fat beside the mouth fills the place under it; n: the fold from the nose wing around the corner of the mouth, m: a weaker one farther out (depth, width)
const CK = { z0: 0.1, z1: 0.6, lx: 0.62, ly: 1.50, lsx: 0.42, lsu: 0.36, lsl: 0.46, lup: 0.080, fx: 0.60, fy: 1.57, fsx: 0.36, fsu: 0.24, fsl: 0.32, ff: 0.063, fo: 0.014, bx: 0.70, by: 1.38, bsx: 0.30, bsu: 0.24, bsl: 0.36, bf: 0.012, bo: 0.026, na: 0.018, ns: 0.060, ma: 0.006, ms: 0.055, px: 0.50, py: 1.60, psx: 0.21, psu: 0.15, psl: 0.17, pf: 0.050, pu: 0.014 };      // p: the round apple itself, under the eye and beside the nose wing (forward, up); it ends before the outline of the far cheek
export function useLook(look) { L = look; VERT = vert(); FRAG = frag(); }      // call it after useLook() of model.js
// the numbers of the likeness, and where hair grows: hairM and beardM stand in model.js too, for the strands. Change both together.
const lookD = () => `#define ARMT vec3(.965, .970, .990)\n#define RIM .085\n#define SHRAD 10.\n#define SLV 1.\n#define ETILT ${f1(L.eyeTilt)}\n#define EK ${f1(EYE.k)}\n#define BY ${f1(L.browY - L.browDrop)}\n#define NTY ${f1(L.noseTipY)}\n#define NTZ ${f1(L.noseForward)}\n#define NW ${f1(L.noseWidth)}\n#define CBY ${f1(L.cheekboneY)}\n#define CSH ${f1(L.cheekShade)}\n#define HW ${f1(L.headWidth)}\n#define SKINC ${v3(L.skin)}\n#define REDC ${v3(L.skinRed)}\n#define LIPC ${v3(L.lipColor)}\n#define FLUSH ${f1(L.flush)}\n#define HAIRC ${v3(L.hairColor)}\n#define BEARDC ${v3(L.beardColor)}\n#define IRISC ${v3(L.eyeColor)}\n#define BANG ${f1(L.browAngle)}\n#define BGAP ${f1(L.browGap)}\n#define BLEN ${f1(L.browLength)}\n#define BTH ${f1(L.browThickness)}\n#define EARX ${f1(L.earX + 0.03)}\n#define BDENS ${f1(L.beardShade)}\n#define FRECK ${f1(L.freckles)}\n#define MOLE ${v3(L.mole)}\n#define PUP ${f1(L.pupil)}\n#define FANG ${f1(L.eyeLight)}\n` + `
float g1(float x, float s){ return exp(-x * x / (s * s)); }
#define MY ${f1(MOUTH.y)}
#define MG ${f1(MOUTH.gap)}
#define MW ${f1(MOUTH.w)}
#define LUR ${f1(MOUTH.up)}
#define LLR ${f1(MOUTH.lo)}
#define LA ${f1(MOUTH.a)}
#define LB ${f1(MOUTH.b)}
#define LC ${f1(Math.sqrt(MOUTH.a ** 2 - MOUTH.b ** 2))}
#define LM0 ${f1(Math.log((MOUTH.a + MOUTH.b) / Math.sqrt(MOUTH.a ** 2 - MOUTH.b ** 2)))}
float lipY(float ax){ return MY - .017 * g1(ax, .080) + .012 * g1(ax - .180, .100) - .016 * smoothstep(.20, MW, ax); }      // the lines of the lips, as in head.js: change both together
float gapM(float ax){ return MG * pow(max(0., 1. - ax * ax / (MW * MW)), 1.5); }
// the mouth as loops, as in head.js (loop, shutF, shutY): x = distance from the edge of the opening, y and z = sine and cosine of the angle on the loop, w = distance measured up or down
float cenY(float ax){ return lipY(ax) - LB * exp(-ax * ax / .25); }
vec4 loopC(float ax, float y){ float Y = y - cenY(ax), ch = max(1.00001, (length(vec2(ax - LC, Y)) + length(vec2(ax + LC, Y))) / (2. * LC)), sh = sqrt(ch * ch - 1.); return vec4(max(0., log(ch + sh) - LM0), clamp(Y / (LC * sh), -1., 1.), min(1., ax / (LC * ch)), max(0., LC * sh - LB)); }
float shutY(float ax, vec3 p, vec4 l){ return p.y + mix(1.05, .667, smoothstep(0., .42, l.w)) * (1. - smoothstep(.16, .62, l.w)) * LB * (exp(-ax * ax / .25) - l.y) * smoothstep(.45, .70, p.z); }      // the height of the point when the lips are closed
float ringS(vec4 l){ return mix(.36, l.y > 0. ? .265 : .41, l.y * l.y); }      // round lips: the distance from the edge of the opening at which the red ends
float redU(float ax){ float w = MW + .012, u = clamp((ax - .112) / (w - .112), 0., 1.); return LUR * (ax < .112 ? 1. - .19 * (1. - smoothstep(0., 1., ax / .112)) : pow(max(0., 1. - pow(u, 1.60)), 1.10)); }
float redL(float ax){ float u = clamp(ax / (MW + .008), 0., 1.); return LLR * pow(max(0., 1. - pow(u, 3.1)), .85) * (.96 + .04 * smoothstep(0., .13, ax)); }
float hairLow(float ph){ float h = ${f1(L.hairline)} + ${f1(L.hairRecede)} * g1(ph - .70, .28) + ${f1(L.hairPeak)} * g1(ph, .20); h = mix(h, 2.16, smoothstep(${f1(0.70 + 0.12 * L.templeRecess)}, ${f1(1.28 + 0.07 * L.templeRecess)}, ph)); h += .30 * smoothstep(1.50, 1.68, ph) * (1. - smoothstep(2.04, 2.24, ph)); return mix(h, ${f1(L.hairNape)}, smoothstep(2.06, 2.62, ph)); }
float hairMs(vec3 p, float w){ float ph = atan(abs(p.x), p.z + .10); w *= 1. + .4 * (1. - smoothstep(.40, .80, ph)) + 1.4 * smoothstep(1.46, 1.70, ph) + 1.6 * smoothstep(2.10, 2.60, ph); return smoothstep(-w, w, p.y - hairLow(ph)); }
float beardMs(vec3 p, float S){ float ax = abs(p.x), ph = atan(ax, p.z), tp = ${f1(L.beardCheek)} + .84 * pow(clamp((ph - .42) / ${f1(0.96 - 0.09 * L.sideburn)}, 0., 1.25), 2.7), top = mix(tp, max(tp, ${f1(L.noseTipY - 0.235)}), smoothstep(${f1(MOUTH.w + 0.20)}, ${f1(MOUTH.w - 0.02)}, ax)), back = mix(-.20, .13, smoothstep(1.15, 1.50, p.y)), low = ${f1(L.beardNeck)} - .75 * clamp(p.z, 0., .8);
  float yU = shutY(ax, p, loopC(ax, p.y)) - lipY(ax), m = max(max(smoothstep(-.070, .000, -yU - redL(ax)), smoothstep(-.050, .010, yU - redU(ax))), smoothstep(MW - .020, MW + .022, ax));
  return smoothstep(S, -S, p.y - top) * smoothstep(-.10, .45, p.z - back) * smoothstep(-.10, .10, p.y - low) * m * smoothstep(${f1(L.beardTop)}, ${f1(L.beardTop - 0.25)}, p.y); }
#define BSOFT ${f1(0.03 + 0.09 * L.beardSoft)}
float browMid(float x){ float u = (x - BGAP) / BLEN, a = (u - .60) / .60; return BY + BANG * (x - .60) + ${f1(L.browArch)} * (.5 - (u < .60 ? 1. : 2.2) * a * a); }
float browHalf(float u){ return .066 * BTH * mix(1., .26, smoothstep(.22, 1.08, u)) * sqrt(clamp(.14 + u * 3.2, 0., 1.)); }
`;
const EYED = () => lookD() + `#define EX ${f1(EYE.x)}\n#define EY ${f1(EYE.y)}\n#define EZ ${f1(EYE.z)}\n#define LXI ${f1(LID.xi)}\n#define LXO ${f1(LID.xo)}\n#define LUP ${f1(LID.up)}\n#define LLO ${f1(LID.lo)}\n#define LRI ${f1(LID.ri)}\n#define TY ${f1(TMJ.y)}\n#define TZ ${f1(TMJ.z)}\nuniform vec4 uJaw;\nuniform vec2 uSm, uBi, uBo, uLidU, uLidL; uniform float uFu, uFr, uPu, uOp, uTurn, uTg; uniform vec4 uMo, uMx;      // uMo: upper edge up, lower edge down, corner out, roundness; uMx: press, f, forward, teeth together\n#define SMC ${f1(L.smileCheek)}\n#define NMU ${f1(L.neckMuscle)}\n#define HVE ${f1(L.handVein)}\nfloat sgd(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }\nfloat scm(vec2 p){ return min(min(sgd(p, vec2(.085, -.46), vec2(.255, -.02)), sgd(p, vec2(.255, -.02), vec2(.50, .62))), sgd(p, vec2(.50, .62), vec2(.66, 1.10))); }\nfloat larc(float u, float c, float pi, float qi, float po, float qo){ float s = u < c ? (c - u) / (1. + c) : (u - c) / (1. - c); return pow(max(0., 1. - pow(max(s, 0.), u < c ? pi : po)), u < c ? qi : qo); }\nfloat lidX(float x){ return clamp(x < 0. ? x / LXI : x / LXO, -1., 1.); }\n#define LBA ${f1(LID.base)}\nfloat lidS(float x){ return x < 0. ? x + .55 * x * x : x - .04 * x * x; }      // the place on the shell of the lids, the margins at rest and the fold, as in head.js\nfloat lidR(float x){ return ${f1(LID.skin)} - .022 * smoothstep(.14, .40, x) + .062 * smoothstep(.12, .46, -x); }\nfloat lidU(float x){ return -LBA + (LUP + LBA) * larc(lidX(x), ${f1(LID.pu)}, 2.0, .46, 2.2, .42); }\nfloat lidL(float x){ return -LBA - (LLO - LBA) * larc(lidX(x), ${f1(LID.pl)}, 1.9, .62, 2.1, .50); }\nfloat lidC(float x){ return mix(lidL(x), lidU(x), ${f1(LID.close)}); }      // where the closed lids meet\nfloat lidD(float x){ float u = lidU(x); return lidC(x) + .030 * clamp((u - lidL(x)) * 4., 0., 1.) - u; }      // the way of the upper margin when it closes\nfloat foldT(float x){ return -LBA + ${f1(LID.up + LID.base + L.lidCrease)} * exp(-(x < 0. ? pow(-x / ${f1(LID.xi + 0.07)}, 2.4) : pow(x / ${f1(LID.xo - 0.008)}, 2.05))); }\n`;
const poly = (n, c) => `#define ${n}(t) (${c.slice(0, -1).reverse().reduce((s, v) => `(${s}) * (t) + (${v.toFixed(6)})`, `(${c[c.length - 1].toFixed(6)})`)})\n`;      // a polynomial, for the shader
const vert = () => { const F = browFit(browMid); return EYED() + poly('FOLDY', F[0]) + poly('FOLDZ', F[1]) + poly('BROWZ', F[2]) + /* glsl */`
uniform mat4 uBodyM; uniform float uWid; uniform vec4 uEye; uniform float uOpen; uniform mat4 uEyeM;
varying vec3 vP, vW, vN; varying vec2 vUv; varying vec4 vH; varying vec3 vT;
#ifdef HAIR
attribute vec3 aTan; attribute vec4 aH;
#endif
#ifdef BEARD
attribute vec3 aRt;
#define HTAN bT
#define NPOS aRt
#else
#define HTAN aTan
#define NPOS position
#endif
#ifdef BSKIN
attribute float aB; varying float vB;
#endif
#ifdef RESTP
attribute vec3 aRest; attribute vec4 aM; varying vec4 vM; varying float vF;      // a point of the mesh body: its place at rest and its marks (bodyman.js); vF: the dark of a fold
#ifdef SHIRT
attribute float aF;
#endif
#endif
#ifdef FACE
uniform vec4 uRg;      // the ring of round lips: how much, half width and half height of its opening, height of its middle over MY
float lipZ(float s, float y){ vec4 q = vec4(1., s, s * s, s * s * s); return dot(q, vec4(1.0962, .1351, -.5038, .2731)) + y * (dot(q, vec4(.0095, .1256, .1238, -.2576)) + y * (dot(q, vec4(.1542, 1.0812, -4.2733, 4.4177)) + y * (dot(q, vec4(.0084, -.0746, -.8168, 1.4264)) + y * dot(q, vec4(-.0685, -.2050, 1.2741, -1.5845))))); }      // the depth of the front of the lips in the mesh, at the distance s and the sine y on the loop: a fit on the joined face, rms 0.2 mm
float g2(vec2 d, vec2 s){ d /= s; return exp(-dot(d, d)); }
float egg(float x, float y, float cx, float cy, float sx, float su, float sl){ x = (x - cx) / sx; y = (y - cy) / (y > cy ? su : sl); return exp(-x * x - y * y); }
vec3 cheekS(float ax, float y, float z, float sm){      // the way of the cheek in a smile: x to the side, y up, z forward. It is wide and flat, so that the outline of the far cheek stays one long curve (numbers: CK)
  float k = sm * smoothstep(${f1(CK.z0)}, ${f1(CK.z1)}, z), fu = egg(ax, y, ${f1(CK.fx)}, ${f1(CK.fy)}, ${f1(CK.fsx)}, ${f1(CK.fsu)}, ${f1(CK.fsl)}), lo = egg(ax, y, ${f1(CK.bx)}, ${f1(CK.by)}, ${f1(CK.bsx)}, ${f1(CK.bsu)}, ${f1(CK.bsl)});
  vec2 q = vec2(ax, y); float n = min(sgd(q, vec2(.30 * NW, NTY - .03), vec2(.440, 1.40)), min(sgd(q, vec2(.440, 1.40), vec2(.505, 1.20)), sgd(q, vec2(.505, 1.20), vec2(.500, 1.03)))) / ${f1(CK.ns)}, m = sgd(q, vec2(.640, 1.52), vec2(.715, 1.22)) / ${f1(CK.ms)};
  float ap = egg(ax, y, ${f1(CK.px)}, ${f1(CK.py)}, ${f1(CK.psx)}, ${f1(CK.psu)}, ${f1(CK.psl)});
  return k * vec3(${f1(CK.fo)} * fu + ${f1(CK.bo)} * lo, ${f1(CK.pu)} * ap + ${f1(CK.lup)} * egg(ax, y, ${f1(CK.lx)}, ${f1(CK.ly)}, ${f1(CK.lsx)}, ${f1(CK.lsu)}, ${f1(CK.lsl)}), ${f1(CK.pf)} * ap + ${f1(CK.ff)} * fu + ${f1(CK.bf)} * lo - ${f1(CK.na)} * exp(-n * n) - ${f1(CK.ma)} * exp(-m * m)); }
// the muscles of the face as one displacement of the head space; skin and hair use the same one
vec3 face(vec3 p){
  float sd = p.x < 0. ? -1. : 1., ax = abs(p.x), L = smoothstep(-.16, .16, p.x), f = smoothstep(.1, .6, p.z); vec3 o = vec3(0.);
  float bi = mix(uBi.x, uBi.y, L), bo = mix(uBo.x, uBo.y, L), sm = mix(uSm.x, uSm.y, L), away = smoothstep(0., .2, ax);
  // frontalis: the inner and the outer half of the brow rise on their own
  float lo = f * smoothstep(EY + .16 * EK, BY + .05, p.y), as = sqrt(ax * ax + .03), I = lo * g2(vec2(as - .32, p.y - BY - .01), vec2(.33, .36)), O = lo * g2(vec2(ax - .90, p.y - BY + .09), vec2(.34, .36));
  o.y += .165 * bi * I * (1. - .30 * g1(ax, .13)) + .150 * bo * O; o.z += .012 * (bi * I * smoothstep(.05, .30, ax) + bo * O);      // the middle goes up less than the two brows and does not come forward: there the skin is held at the root of the nose
  #if !defined(HAIR) || !defined(BEARD)
  // A raised brow pulls the skin over the lid up and flat (rz). The fold does not go up with the brow: it keeps its way along the lashes, and only opens a little. Over it one even surface runs to the middle of the brow, with a soft step at the fold
  { float rz = smoothstep(.25, .75, .65 * bi + .35 * bo) * smoothstep(.20, .34, ax) * smoothstep(.94, .80, ax) * f;
    if (rz > 0. && p.y > EY && p.y < BY + .20) {
      float gI = g2(vec2(as - .32, p.y - BY - .01), vec2(.33, .36)), gO = g2(vec2(ax - .90, p.y - BY + .09), vec2(.34, .36)), S = .165 * bi * gI * (1. - .30 * g1(ax, .13)) + .150 * bo * gO, fz = .012 * (bi * gI * smoothstep(.05, .30, ax) + bo * gO);
      float ex = (ax - EX) / EK, tx = (clamp(ax, .20, .92) - .56) / .36, lu = p.x < 0. ? uLidU.x : uLidU.y, D = lidD(ex) * lu, d = D * (lu > 0. ? .16 : .80), tm = lidU(ex) + D, R2 = lidR(ex) * lidR(ex) - lidS(ex) * lidS(ex);
      vec2 F = vec2((FOLDY(tx) - EY) / EK - ETILT * ex, (FOLDZ(tx) - EZ) / EK); float tf = atan(F.x, F.y) + d; F = mat2(cos(d), -sin(d), sin(d), cos(d)) * F;      // the fold, after the lid has moved
      float yF = EY + EK * (F.x + ETILT * ex), zF = EZ + EK * F.y, yM = EY + EK * (sqrt(max(R2, .02)) * sin(tm) + ETILT * ex), y1 = browMid(ax), y0 = y1 - browHalf(clamp((ax - BGAP) / BLEN, 0., 1.));      // yM: the lash line; y0, y1: the lower edge and the middle of the brow
      float r0 = smoothstep(EY + .16 * EK, BY + .05, y0), r1 = smoothstep(EY + .16 * EK, BY + .05, y1), sM = S * smoothstep(EY + .16 * EK, BY + .05, yM), eL = .1 * S - .012 * g1(ax - .43, .08);      // sM: how far the lash line went up with the brow: so far goes the whole lid; eL: the fold opens a little more, and less at its top, so that the arch stays round
      #ifdef LASH
      if (p.y > yM - .03) o.y = mix(o.y, sM, rz);
      #else
      if (p.y > yM) {
        float a = yF + sM + eL, Y, zd = BROWZ(tx) + r1 * fz - zF, st = .12 * zd + .024 * g1(ax - .46, .16);      // a: the height of the fold now; st: the depth of the step at the fold
        float th = atan((p.y - EY) / EK - ETILT * ex, (p.z - EZ) / EK); if (p.y < yF) Y = p.y + sM + eL * smoothstep(tm, tf, th); else Y = p.y < y0 ? mix(a, y0 + r0 * S, (p.y - yF) / (y0 - yF)) : p.y + o.y;
        o.y = mix(o.y, Y - p.y, rz);
        #ifndef HAIR
        float v = (Y - a) / (y1 + r1 * S - a), sv = st * smoothstep(-.05, .21, v), w = max(v, 0.);      // the step is wide and soft: it begins on the plate of the lid and ends over the fold
        o.z = mix(o.z, mix(sv, zF + sv + (zd - st) * (w - .5 * w * max(0., 1. - w)) - p.z, smoothstep(0., .012, p.y - yF)), rz * (1. - smoothstep(.7, 1.05, v)));
        #endif
      }
      #endif
    } }
  #endif
  // corrugator: together and down, with a pad between the brows
  float C = f * smoothstep(EY + .16 * EK, BY + .05, p.y) * g2(vec2(ax - .34, p.y - BY + .05), vec2(.27, .27)); o.x -= sd * .085 * uFu * C * away; o.y -= .075 * uFu * C; o.z += .012 * uFu * f * g2(vec2(ax - .16, p.y - BY + .07), vec2(.13, .20));
  // zygomaticus: the corner goes out, up and back; the cheek and the lower lid rise with it. Y follows the height of the mouth
  float Y = p.y - MY + 1.10, u2 = ax * ax / (MW * MW), ml = f * exp(-(Y - 1.04) * (Y - 1.04) / .058), cr = ml * 1.19 * pow(u2 / 1.69, 1.5) * exp(1.5 - 1.5 * u2 / 1.69), cx = ml * 1.06 * sqrt(u2 / 1.69) * exp(.5 - .5 * u2 / 1.69), ck = f * g2(vec2(ax - .66, p.y - 1.66), vec2(.34, .28)), mu = f * g2(vec2(ax - .62, Y - 1.32), vec2(.20, .22));      // cr grows with the square of x: the line of a smile is a U and not a V
  float mu0 = mu; ck = 0.; mu = 0.;      // the cheek itself moves in cheekS, below
  o.x += sd * sm * (.054 * cx + .025 * ck + .040 * mu) * away; o.y += sm * (.130 * cr + .080 * ck + .050 * mu + .024 * f * g2(vec2(ax, p.y - MY + .15 + LLR), vec2(.36, .10)) - .012 * f * g2(vec2(ax, p.y - MY - LUR), vec2(.30, .07))); o.z += sm * (-.055 * cr + .035 * ck);      // the lips get thinner in a smile
  o.y += sm * .009 * f * g1(ax, .105) * exp(-(Y - 1.04) * (Y - 1.04) / .030);      // the tubercle of the upper lip flattens
  
  // in a smile the cheek goes up and gets fuller in one long bulge (cheekS), and the ring of muscle under the eye swells
  { float w = max(0., sm) * f * SMC; vec3 k3 = cheekS(ax, p.y, p.z, max(0., sm)); mu = mu0;
    o.x += sd * k3.x; o.y += k3.y; o.z += k3.z + w * .010 * g2(vec2(ax - EX, p.y - EY + .27 * EK), vec2(.28, .080)); }
  // depressor and mentalis: corners down, chin up
  o.y += uFr * (-.080 * cr - .035 * mu + .045 * f * g2(vec2(ax, Y - .78), vec2(.34, .20))); o.z += .018 * uFr * f * g2(vec2(ax, Y - .92), vec2(.26, .12));
  { float pt = clamp((p.y - MY - LUR) / .23, 0., 1.), pw = smoothstep(.0, .12, p.y - MY - LUR * .8) * smoothstep(1.53, 1.44, p.y); o.z += 1.0 * clamp(uPu, 0., 1.) * f * pw * (.007 * g1(ax, .050) - .005 * g1(ax - mix(.112, .070, pt), .034)); }      // round lips stretch the skin under the nose: its groove gets flatter
  #if !defined(HAIR) || defined(BEARD)
  // The mouth: each point has a place on a loop around the lips (l). Closed, the loop is the line lipY; open, it is an oval with its own corners and its own upper and lower edge.
  vec4 l = loopC(ax, p.y); float yC = shutY(ax, p, l), q = lipY(ax) - p.y, Yl = yC - lipY(ax), Sr = l.y / sqrt(1. + 3. * l.z * l.z), Cr = 2. * l.z / sqrt(1. + 3. * l.z * l.z), S = mix(l.y * (1. + uMo.w) / sqrt(1. + uMo.w * (2. + uMo.w) * l.y * l.y), Sr, uRg.x), s = l.x, zf = smoothstep(.45, .70, p.z);
  o.y += yC - p.y;
  if (s < 2.2 && p.z > .3) {
    float az = .44 + .625 * sqrt(max(.05, 1. - ax * ax / .2704)), dp = smoothstep(az - .16, az + .08, p.z), nr = exp(-s * s / .36) * zf, up = smoothstep(-.55, .75, S), lw = 1. - up;
    float osm = .030 * max(0., sm) * smoothstep(0., .13, uOp) * (1. - smoothstep(.35, .8, uOp));      // an open smile lifts the upper lip off the teeth
    o.y += (1. - uRg.x) * mix(uMo.y, uMo.x + osm, .5 + .5 * S) * S * nr;
    float gn = max(0., sm) * smoothstep(.04, .20, uOp) * (1. - clamp(uPu, 0., 1.)), cw = l.z * l.z * exp(-s * 1.1) * (1. - smoothstep(.6, 1.6, s)) * zf;      // a grin with an open mouth: corners further out and up, the upper lip flatter and thinner
    o.x += sd * gn * .056 * cw; o.y += gn * ((.050 + .32 * uJaw.x) * cw - .15 * max(Yl, 0.) * exp(-Yl * Yl / .030) * exp(-s * s / .30)); o.z -= gn * .018 * cw;
    { float k = clamp(sm, 0., 1.) * (1. - clamp(uPu, 0., 1.)) * zf, dx = ax - MW, dy = Yl - .035; o.z += k * (.013 * exp(-((dx - .125) * (dx - .125) + dy * dy) / .0080) - .012 * exp(-(dx * dx + 1.4 * Yl * Yl) / .0032) - (.026 * exp(-(Yl - .105) * (Yl - .105) / (Yl > .105 ? .030 : .0045)) + .018 * exp(-(Yl + .070) * (Yl + .070) / .0050)) * smoothstep(MW + .04, MW - .16, ax)); o.y += k * .027 * exp(-(Yl - .115) * (Yl - .115) / (Yl > .115 ? .032 : .0052)) * smoothstep(MW + .05, MW - .10, ax); }      // in a smile the lips lie flat on the teeth, and the corners go back into a soft fold
    float dx = (1. - uRg.x) * uMo.z * l.z * exp(-s) * (1. - smoothstep(.30, 1.35, s)) * (1. - .45 * up * smoothstep(.25, .75, s)) * zf, x1 = ax + dx; o.x += sd * dx;      // the corners come in or go out; the skin follows less and less
    o.z += .50 * (ax * ax - x1 * x1) * exp(-s * s / .70) * dp * zf;      // on the round of the teeth
    o.y -= (1. - uRg.x) * mix(.6 * smoothstep(.25, .7, uOp), smoothstep(.03, .30, uOp), lw) * (lipY(ax) - MY + .004) * exp(-s * s / .16) * zf;      // the bow of the lips flattens when they are opened
    if (uRg.x > 0.) {      // round lips: every point of the red has a place on a ring (Cr, Sr: the angle, v: 0 the edge of the opening .. 1 the edge of the red); outside of it the skin follows less and less
      float u = step(0., l.y), sE = ringS(l), sC = .060 * l.z * l.z * l.z * l.z, v = max(0., s - sC) / (sE - sC), e = l.y * l.y, W = mix(.082, mix(.146, .072 * (1. + .10 * exp(-(Cr - .40) * (Cr - .40) / .030) - .10 * exp(-Cr * Cr / .025)), u), Sr * Sr), q = smoothstep(sE * .85, mix(1.35, mix(1.05, .80, u), e), s);
      float dw = min(0., p.z - lipZ(min(s, .52), l.y) + .024), t = clamp(-dw / .14, 0., 1.) * smoothstep(.12, .0, s); vec2 T = vec2((uRg.y + W * v) * Cr, MY + uRg.w + (uRg.z + W * v) * Sr) + vec2(Cr, Sr) * .055 * t * t, D = (T - vec2(ax, yC)) * (1. - q) * zf; float xt = ax + D.x;      // t: the inner side of the lips curls away from the opening
      o.x += sd * uRg.x * D.x; o.y += uRg.x * D.y;
      float vc = mix(.42, .74, smoothstep(0., .9, Sr)), k = (v - vc) / (v < vc ? vc : .62), zR = .62 * (ax * ax - xt * xt) + uMx.z * (1. - smoothstep(sE * .45, mix(1.30, mix(.95, .78, u), e), s)), zA = 1.195 + .018 * Sr - .62 * xt * xt + uMx.z + mix(.050, mix(.078, .052, u), Sr * Sr) * exp(-k * k) + dw - p.z;
      o.z += uRg.x * dp * zf * mix(zA, zR, smoothstep(.70 * sE, 1.5 * sE, s)); }      // zA: the round cut of the ring; zR: the skin around it is lifted wide and low
    float pr = uMx.x * (1. - .75 * clamp(sm, 0., 1.)); o.y -= pr * .20 * Yl * exp(-Yl * Yl / .022) * exp(-s * s / .30); o.z -= pr * .022 * exp(-Yl * Yl / .006) * smoothstep(MW + .06, MW - .12, ax) * dp;      // lips pressed together: the red rolls in
    o.z -= .019 * clamp(uPu, 0., 1.) * dp * zf * g1(-Yl - redL(ax) - .015, .060) * smoothstep(.10, .24, ax) * smoothstep(.50, .34, ax);      // round lips squeeze the outer half of the groove under the lower lip: its upper slope goes in there, so that it runs around the ring as one soft fold and leaves no pit
    float md = 1. - l.z * l.z; o.z -= uMx.y * .100 * lw * exp(-s * s / .10) * dp * smoothstep(.0, .6, md); o.y += uMx.y * (.034 * lw * exp(-s * s / .14) * md + (.030 * up * md + .024) * exp(-s * s / .12)) - uMx.y * .25 * lw * min(Yl, 0.) * exp(-Yl * Yl / .05 - s * s / .9) * zf; }
  // the jaw: a stiff bone that turns about its joint in front of the ear and glides forward. The chin and the lower lip go with it in full, the corner of the mouth by half, the cheek less and less
  if (uJaw.x != 0. || uJaw.w != 0.) {
    float w = mix(.5 - .5 * S, smoothstep(-.34, .42, q), max(smoothstep(.05, .95, s), 1. - zf)) * smoothstep(-.20, .42, p.y + .30 * smoothstep(.2, .8, p.z)) * smoothstep(-.35, .25, p.z);
    vec3 P = p + o; float an = uJaw.x * w, c = cos(an), sn = sin(an); vec2 k = vec2(P.y - TY, P.z - TZ);
    o.y += k.x * c - k.y * sn - k.x + uJaw.y * w; o.z += k.x * sn + k.y * c - k.y + uJaw.z * w; o.x += uJaw.w * w;
    o.x -= sd * .08 * uJaw.x * g2(vec2(ax - .92, p.y - 1.40), vec2(.26, .36)) * smoothstep(-.1, .3, p.z); o.z -= .014 * uOp * g2(vec2(ax - .70, p.y - 1.44), vec2(.20, .26)) * f; }      // the stretched cheek goes in a little
  #endif
  #if !defined(HAIR) || defined(BEARD)
  if (p.y < 1.2 && p.z > -.5) { float far = max(0., -sd * uTurn), d = scm(vec2(ax, p.y)), w = mix(.050, .110, smoothstep(-.3, .3, p.y)); vec2 q = vec2(p.x, p.z + .15); o.xz += normalize(q) * NMU * min(.045, .11 * far) * exp(-d * d / (w * w)) * smoothstep(.95, .5, p.y) * smoothstep(-.62, -.40, p.y); }      // the muscle of the far side of the neck
  #endif
  return p + o; }
#endif
#ifdef HEAD
// lids: the skin over the eyeball turns about the x axis of the eye, in full at the margin. The plate between margin and fold is short at rest; when the lid comes down it rolls out from under the fold, and the pad over it follows a little
void lids(inout vec3 p, inout vec3 n){
  float sd = p.x < 0. ? -1. : 1.; vec3 q = vec3(abs(p.x) - EX, p.y - EY, p.z - EZ) / EK; float X = lidS(q.x), r = length(vec3(X, q.yz)); if (r > .80 || q.z < -.12) return;
  float th = atan(q.y - ETILT * q.x, q.z), tu = lidU(q.x), tl = lidL(q.x), tc = lidC(q.x), tf = max(foldT(q.x), tu + .11), lu = sd < 0. ? uLidU.x : uLidU.y, ll = sd < 0. ? uLidL.x : uLidL.y, wr = smoothstep(.78, .56, r) * smoothstep(-.12, .10, q.z), d;
  if (th > tc) { float k = clamp((th - tu + .02) / (tf - tu), 0., 1.); d = lidD(q.x) * lu * mix(1., lu > 0. ? .16 : .80, k) * (1. - smoothstep(0., .32, th - tf)) * mix(1., smoothstep(0., .10, LXO - q.x), smoothstep(0., .5, k)); } else d = (tc - tl) * ll * smoothstep(tl - .55, tl, th);
  float un = .95 * smoothstep(.10, .80, lu) * wr * smoothstep(tu - .03, tu + .03, th) * (1. - smoothstep(.02, .30, th - tf)) * smoothstep(.10, -.02, max(q.x - LXO, -LXI - q.x)), R0 = lidR(q.x) + .003;
  un *= mix(1., smoothstep(-LXI - .06, -LXI + .46, q.x), step(R0 * R0 - X * X, dot(q.yz, q.yz)));      // at the inner corner the skin over the lid stays full
  if (un > 0. && th > tc) { q.yz *= mix(1., sqrt(max(R0 * R0 - X * X, .010)) / length(q.yz), un); n = normalize(mix(n, normalize(vec3(sd * X * (q.x < 0. ? 1. + 1.1 * q.x : 1.), q.y, q.z)), un)); }
  d *= wr; float c = cos(d), s = sin(d); p.yz = vec2(EY, EZ) + EK * vec2(q.y * c + q.z * s, q.z * c - q.y * s); n.yz = vec2(n.y * c + n.z * s, n.z * c - n.y * s); }
#endif
void main(){
  vec3 p = position, n = normal; vP = position; vUv = vec2(0.); vH = vec4(0.); vT = vec3(0.);
  #ifdef BEARD
  vec3 bT = aTan;
  #endif
  #ifdef USEUV
  vUv = uv;
  #endif
  #ifdef RESTP
  vP = aRest; vM = aM; vF = 0.;
  #ifdef SHIRT
  vF = aF;
  #endif
  #endif
  #ifdef HEAD
  lids(p, n);
  #endif
  #ifdef LASH
  { float sd = p.x < 0. ? -1. : 1., lo = step(5., aH.w), x = aH.w - 10. * lo, d = lo > .5 ? (lidC(x) - lidL(x)) * (sd < 0. ? uLidL.x : uLidL.y) : lidD(x) * (sd < 0. ? uLidU.x : uLidU.y), c = cos(d), s = sin(d); vec2 q = vec2(p.y - EY, p.z - EZ); p.yz = vec2(EY, EZ) + vec2(q.x * c + q.y * s, q.y * c - q.x * s); }      // place on the margin: x, for the lower lid x + 10
  #endif
  #ifdef FACE
  #if !defined(HAIR) && !defined(SHADOW)
  { vec3 a = normalize(abs(n.y) < .9 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), b = cross(n, a); const float e = .010; vec3 p0 = face(p); n = normalize(cross(face(p + a * e) - p0, face(p + b * e) - p0)); if (dot(n, normal) < 0. && !(uRg.x > 0. && position.z > .5 && abs(position.y - MY) < .5)) n = -n; p = p0; }
  #elif defined(BEARD)
  { vec3 d = p - aRt, a = normalize(abs(n.y) < .9 ? cross(n, vec3(0., 1., 0.)) : cross(n, vec3(1., 0., 0.))), b = cross(n, a), p0 = face(aRt); const float e = .010; vec3 u = face(aRt + a * e) - p0, w = face(aRt + b * e) - p0, m = normalize(cross(u, w)), a1 = normalize(normalize(u) + cross(normalize(w), m)), b1 = cross(m, a1);      // a hair keeps its length: its root goes with the skin, and the hair turns as the skin around the root turns
    p = p0 + a1 * dot(d, a) + b1 * dot(d, b) + m * dot(d, n); bT = a1 * dot(aTan, a) + b1 * dot(aTan, b) + m * dot(aTan, n); n = m; }
  #else
  p = face(p);
  #endif
  #ifdef BSKIN
  vB = aB;
  #endif
  #endif
  #ifdef EYE
  vH.xyz = mat3(uEyeM) * position; vT = transpose(mat3(modelMatrix)) * (uEye.xyz - (modelMatrix * vec4(position, 1.)).xyz);
  #endif
  #ifdef FUZZ
  p += n * uOpen;
  #endif
  #ifdef TONGUE
  { float t = clamp((p.z - .42) / .50, 0., 1.), m = uTg * .19 * 2. * t / .50; p.y += uTg * .19 * t * t; n = normalize(vec3(n.x, n.y, n.z - m * n.y)); }      // the tip goes up behind the upper teeth
  #endif
  #ifdef BAG
  { float w = smoothstep(.10, -.16, p.y - MY), an = uJaw.x * w, c = cos(an), s = sin(an); vec2 k = vec2(p.y - TY, p.z - TZ); p += vec3(uJaw.w * w, k.x * c - k.y * s - k.x + uJaw.y * w, k.x * s + k.y * c - k.y + uJaw.z * w); }
  #endif
  vec4 w = modelMatrix * vec4(p, 1.);
  #ifdef NECK
  float k = smoothstep(-.35, .62, NPOS.y + .75 * smoothstep(.30, .70, NPOS.z) * smoothstep(-.10, .20, NPOS.y)); w = mix(uBodyM * vec4(p, 1.), w, k);
  #endif
  vec3 wn = normalize(mat3(modelMatrix) * n);
  #ifdef SCALEDN
  wn = normalize(transpose(inverse(mat3(modelMatrix))) * n);
  #endif
  #ifdef HAIR
  vec3 T = normalize(mat3(modelMatrix) * HTAN), E = uEye.w > .5 ? normalize(uEye.xyz - w.xyz) : uEye.xyz;
  vec3 S = normalize(cross(T, E)); w.xyz += S * aH.x * uWid; vH = aH; vH.x = sign(aH.x); vT = T;
  #endif
  #ifdef PAPER
  if (uEye.w > .5) w.xy += .75 * (uEye.xy - vec2(0., 2.)) * (w.z - 1.10) / (uEye.z - 1.10);      // the form in his hand stands nearer to the lens than his face: it gets a quarter of the blur of that place, so its one word can be read (the lens stands at 0, 2, 20; the focus lies at z 1.10)
  #endif
  vW = w.xyz; vN = wn;
  gl_Position = projectionMatrix * viewMatrix * w;
}`; };

const UNDER = 'if (vP.y < .30 && length(vP + vec3(0., .02, .12)) > .86) discard;';      // the skin of the chest under the shirt: nobody sees it, and it must not stand through the cloth
export const DEPTHF = /* glsl */`
varying vec2 vUv; varying vec3 vP;
#ifdef LACE
uniform sampler2D uTex;
#endif
uniform float uNoHand;      // 1: this light stands for the screen of the phone, so the phone and the hand that holds it throw no shade
#ifdef ARMS
varying vec4 vM;
#endif
void main(){
  #if defined(PHONE) || defined(GLASS)
  if (uNoHand > .5) discard;
  #endif
  #ifdef ARMS
  if (uNoHand > .5 && vM.z < 0. && vM.y > 2.6) discard;
  #endif
  #ifdef LACE
  if (texture2D(uTex, vUv).a < .5) discard;
  #endif
  #ifdef HEAD
  ${UNDER}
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

const frag = () => '#define N3\nprecision highp float;\nuniform float uDay, uPhone, uNear;      // uDay: 1 the lamps of the home are on, 0 they are off (casa/p18 had a define NIGHT); uPhone: the light of his phone, 1 when it is up\n#define AMB (uDay > .5 ? vec3(1.) : vec3(.16, .21, .30))\n#define SPOT (uDay > .5 ? vec2(.30, .34) : vec2(-.10, -.36))\n#define SPOTC (uDay > .5 ? vec3(1., .95, .88) * 1.35 : vec3(.62, .84, 1.) * (.42 * uPhone + 1.15 * uNear))\n' + EYED() + /* glsl */`
uniform vec3 uCam; uniform vec3 uLDir[3]; uniform vec3 uLCol[3]; uniform mat4 uLMat[3]; uniform sampler2D uS0, uS1, uS2; uniform float uRange, uTexel, uSeed;
uniform float uT; uniform vec3 uColor; uniform float uRough; uniform sampler2D uTex; uniform vec2 uGaze; uniform float uSide, uOpen;
varying vec3 vP, vW, vN; varying vec2 vUv; varying vec4 vH; varying vec3 vT;
${NOISE}
float gs(float x, float s){ return exp(-x * x / (s * s)); }
// the screen of his phone as a real light, only while the lamps are off: uScC its middle in the room, uScN the way out of the glass, uScU and uScR half of its height and width, uScr its strength; uLPh: how much of each of the three lights stands for this screen
uniform vec3 uScC, uScN, uScU, uScR, uLPh; uniform float uScr, uScF, uFill;      // uScF: the same light on his face, grows while the phone comes up; uFill: the light of the street on the left side of his face in the first second of the dark, before the phone is up
vec3 screenF(vec3 P, vec3 N, float g){ vec3 l = uScC - P; float d2 = dot(l, l), r = sqrt(d2), h = dot(P - uScC, uScN); return vec3(.60, .83, 1.) * uScF * g * max(0., (dot(N, l) / r + .10) / 1.10) * max(h, 0.) / (r * d2) + vec3(.60, .76, 1.) * uFill * max(0., (dot(N, vec3(-.700, .170, .694)) + .22) / 1.22); }
vec3 screenL(vec3 P, vec3 N, float wr, float top){ float e = 0.; for (int i = 0; i < 6; i++) { vec3 q = uScC + uScU * (float(i / 2) - 1.) * .66 + uScR * (float(i - 2 * (i / 2)) - .5), l = q - P; float d2 = dot(l, l) + .03, r = sqrt(d2), nl = (dot(N, l) / r + wr) / (1. + wr), h = dot(P - uScC, uScN); e += max(nl, 0.) * smoothstep(-.09, .10, h) * max(h, .05) / (r * d2); } e /= 6.; return vec3(.62, .84, 1.) * uScr * e / (1. + e / top); }
#ifdef BEARD
#define SHN .25      // the short beard shines less: on the flat side of the jaw the coloured sheen read as a bald patch
#else
#define SHN 1.
#endif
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

vec3 eyeRefl(vec3 d){       // what a lively eye mirrors: one soft light, high on the window side, and a dim room
  vec3 c = mix(vec3(.10, .08, .06), vec3(.30, .27, .23), smoothstep(-.4, .7, d.y)) * (.5 + .5 * smoothstep(-.3, .6, d.z)); vec2 q = vec2(d.x, d.y) / max(d.z, .05) - vec2(.56, .72);
  return c; }
#ifdef SKIN
const mat3 RT = mat3(.36, .48, -.80, -.80, .60, 0., .48, .64, .60);
vec3 bend(vec3 p){ p = RT * p; return p + .11 * sin(p.yzx * 3.7 + 1.) + .05 * sin(p.zxy * 8.3); }
float dots(vec3 p, float dens){ vec3 i = floor(p), f = p - i - .5; float a = h13(i + 3.1), b = h13(i + 17.7), c = h13(i + 31.3), e = h13(i + 47.9); if (e > dens) return 0.; float r = mix(.12, .27, fract(e * 91.7)); return smoothstep(r, r * .35, length(f - (vec3(a, b, c) - .5) * .44)) * (.45 + .55 * fract(e * 37.)); }
#endif
#ifdef BSKIN
varying float vB;
#endif
#if defined(HEAD) || defined(INMOUTH)
uniform vec4 uRg;
#endif
#ifdef HEAD
vec4 gL; float gY, gRed;      // place of this pixel on the loops of the mouth, its height with closed lips (0 = the line between the lips), and how red it is
float lipRed(vec3 p){ if (p.z < .4 || p.y > MY + .5 || p.y < MY - .7) return 0.;
  float ax = abs(p.x), wo = .007 * (vn(p * 21.) - .5), lw = smoothstep(MW + .016, MW - .040, ax), up = smoothstep(.007, -.014, gY - redU(ax) + wo) * step(0., gY), lo = smoothstep(.010, -.024, -gY - redL(ax) + wo) * step(gY, 0.), r = lw * max(up, lo);
  r = mix(r, smoothstep(1.09, .90, (gL.x + wo) / ringS(gL)), smoothstep(.10, .75, uRg.x));      // round lips: the red is a ring
  return max(r, smoothstep(.13, .03, gL.x + wo) * smoothstep(.04, .30, uOp)); }      // an open mouth keeps a narrow edge of red at the corners
float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
float chinZ(vec3 p){ return smoothstep(.10, .55, p.z) * smoothstep(${f1(L.chinY - 0.10)}, ${f1(L.chinY + 0.06)}, p.y) * smoothstep(.02, -.05, gY + redL(abs(p.x)) + .5 * max(0., abs(p.x) - MW)) * smoothstep(${f1(L.chinY + 0.70)}, ${f1(L.chinY + 0.42)}, p.y + .25 * max(0., abs(p.x) - .30)); }      // 1 on the skin of the chin and the front of the jaw, from the lower lip to the underside
float skinH(vec3 p){
  float ax = sqrt(p.x * p.x + .0012), h = 0., Ls = smoothstep(-.16, .16, p.x), sm = max(0., mix(uSm.x, uSm.y, Ls)), bi = mix(uBi.x, uBi.y, Ls), bo = mix(uBo.x, uBo.y, Ls), ra = max(0., bi) * gs(sqrt(ax * ax + .03) - .22, .42) + max(0., bo) * gs(ax - .86, .40);
  if (p.z > .2 && p.y > BY - .30) { float c = .07 * (bi - bo) * gs(ax, .5) + .05 * cos(p.x * 4.6) + .02 * sin(p.x * 3.), A = .0010 * ra;      // the forehead folds only when the brow rises
    float w = smoothstep(.98, .3, ax + .10 * sin(p.y * 23.)); h -= A * w * (gs(p.y - BY - .24 - c, .026) + gs(p.y - BY - .40 - c * .8, .026));
    h -= (.0025 * uFu) * gs(ax - .115 - .9 * pow(max(0., p.y - BY + .06), 2.), .022) * gs(p.y - BY + .02, .15); }
  vec2 e = vec2(ax - EX - .37 * EK, p.y - EY + .02); float r = length(e), a = atan(e.y, e.x);     // lines beside the eye: only in a smile
  if (p.z > .1) h -= .0006 * max(0., sm - .35) * smoothstep(.015, .06, r) * smoothstep(.16, .08, r) * pow(.5 + .5 * cos(a * 6.5 + 3.4 + 2. * r), 4.) * smoothstep(1.0, .6, abs(a)) * step(0., e.x);
  vec2 q = vec2(ax - EX, p.y - EY) / EK; float rr = length(q * vec2(1., 1.1));
  if (p.z > .5) { float lo = smoothstep(-.13, -.30, q.y) * smoothstep(-.36, -.15, q.x) * smoothstep(.50, .30, q.x); h -= (.0004 * sm) * lo * gs(rr - .40 - .02 * sin(q.x * 6.), .018); }
  if (p.z > .5 && p.y < MY + .15) h -= .0007 * (1. - .85 * uPu) * smoothstep(.34, .16, ax) * max(gs(p.y - vP.y + gY + .075, .055), .8 * gs(p.y - vP.y + gY - .045, .035)) * pow(.5 + .5 * sin(p.x * 88. + 13. * vn(vec3(p.x * 9., p.y * 5., 2.))), 5.) * (.3 + 1.1 * vn(vec3(p.x * 17., 3., 5.)));      // lip lines
  if (p.z > .5 && uRg.x > 0. && gL.x < .8) { vec4 g = loopC(abs(p.x), p.y); vec2 cs = vec2(2. * g.z * (p.x < 0. ? -1. : 1.), g.y) / sqrt(1. + 3. * g.z * g.z); float v = g.x / ringS(g); h -= .00042 * uRg.x * smoothstep(-.05, .45, v) * smoothstep(1.08, .70, v) * pow(.5 + .5 * sin(atan(cs.x, cs.y) * 30. + 6. * vn(vec3(cs * 2.6, v + 4.))), 3.) * (.2 + 1.2 * vn(vec3(cs * 5., 9.))); }      // round lips: fine creases run out from the opening
  if (p.z > .4 && p.y < 1.8) h -= (.0012 * sm) * gs(seg(vec2(ax, p.y), vec2(.36, NTY - .08), vec2(MW + .20, MY + .12)), .080);      // cheek fold, in a smile
  float po = vn(RT * p * 58.), calm = 1. - .9 * uPu * smoothstep(1.1, .3, gL.x); h -= .0004 * calm * smoothstep(.60, .92, po) * (.5 + .9 * exp(-dot(p - vec3(0., NTY, NTZ + .15), p - vec3(0., NTY, NTZ + .15)) / .35));
  h += calm * (.0004 * (vn(RT * p * 24.) - .5) + .0005 * (vn(RT * p * 78.) - .5));
  { float cz = chinZ(p); if (cz > .02) h -= calm * cz * (.0009 * dots(RT * p * 72., .60) + .0006 * dots(RT * p * 104. + 7., .60) + .0006 * (vn(RT * p * 9.) - .5)); }      // the chin: single pores, and skin that is not quite even
  return h; }
vec3 skinC(vec3 p){
  float ax = abs(p.x); vec3 c = SKINC;
  vec3 np = p - vec3(0., NTY - .02, NTZ + .10); float nose = exp(-dot(np, np) / .11), ck = gs(length(vec2(ax - .67, (p.y - 1.73) * 1.10)), .33) * smoothstep(-.05, .45, p.z), ear = smoothstep(EARX + .03, EARX + .12, ax) * smoothstep(1.3, 1.5, p.y) * smoothstep(2.7, 2.5, p.y);
  { float zf = smoothstep(BY + .05, BY + .45, p.y), zb = smoothstep(1.62, 1.22, p.y) * smoothstep(.45, .75, p.y) * smoothstep(-.30, .30, p.z), zm = (1. - zf) * (1. - zb) * smoothstep(1.1, 1.4, p.y) * smoothstep(-.10, .50, p.z); c = mix(c, c * vec3(1.00, 1.01, .92), .60 * zf); c = mix(c, c * vec3(1.02, .93, .90), .70 * zm); c = mix(c, c * vec3(.93, .97, 1.03), .70 * zb); }      // forehead yellower, middle of the face redder, beard zone cooler
  { float cz = chinZ(p); if (cz > .01) { vec3 q = bend(p); float n1 = fbm(q * 5.2 + 21.), n2 = fbm(q * 7.4 + 40.), n3 = vn(q * 31.); c = mix(c, c * vec3(.86, .92, .98), cz * clamp(.10 + 1.1 * (n1 - .30) + .25 * (n3 - .5), 0., .75)); c = mix(c, c * vec3(1.04, .90, .85), .55 * cz * smoothstep(.42, .66, n2)); c *= 1. - .09 * cz * (dots(RT * p * 72., .60) + .6 * dots(RT * p * 104. + 7., .60)); } }      // the chin: cooler and a little darker where a beard grows, in soft patches, with some red; the pores a shade darker
  vec3 b = bend(p); float bl = fbm(b * 2.6 + 3.); c = mix(c, REDC, clamp(FLUSH * (.44 * nose + (.24 + .34 * bl) * ck + .50 * ear), 0., .9));
  float l = length(vec2(ax - EX, p.y - EY)) / EK; c = mix(c, SKINC * vec3(.80, .62, .56), .11 * smoothstep(.62, .30, l) * step(.3, p.z));   // around the eyes
  c *= .965 + .07 * fbm(b * 3.1); c = mix(c, c * vec3(1.02, .92, .88), smoothstep(.42, .70, fbm(b * 4.2 + 9.)) * .30);
  float fz = max(ck, .9 * exp(-dot(np * vec3(1., 1., .6), np * vec3(1., 1., .6)) / .07)), f = dots(b * 11. + 5., .42) * smoothstep(.10, .55, fz); c = mix(c, c * vec3(.66, .46, .38), FRECK * f); c = mix(c, vec3(.060, .026, .018), .85 * smoothstep(1.25, .75, length(vec2(p.x - MOLE.x, p.y - MOLE.y)) / max(MOLE.z, .0001)) * step(.0005, MOLE.z) * step(.3, p.z));      // a few light freckles
  // the skin under the hair and the beard is dark; past the edge of the beard a shaved shadow stays
  float gr = vn(p * 60.) * .5 + vn(p * 23.) * .5, bm = beardMs(p, BSOFT), sh = beardMs(p, BSOFT + .16), hm = hairMs(p - vec3(0., .035 + .05 * (gr - .5), 0.), .075), mm = 0.;
  { float u = (ax - BGAP) / BLEN; c = mix(c, HAIRC * 2.0 + c * .22, .30 * smoothstep(1.45, .10, abs(p.y - browMid(ax) - .006) / browHalf(clamp(u, 0., 1.))) * smoothstep(.05, .50, u) * smoothstep(1.04, .80, u) * step(.3, p.z)); }      // skin under the brow
  c = mix(c, c * vec3(.80, .80, .82), .30 * BDENS * sh); c = mix(c, BEARDC * 1.5 + c * .06, .93 * max(BDENS * smoothstep(.10, .75, bm + .25 * (gr - .5)), 0.)); c = mix(c, HAIRC * 1.4 + c * .05, .95 * hm * (1. - ear));
  { float az = .44 + .625 * sqrt(max(0., 1. - ax * ax / .2704)), up = smoothstep(-.02, .02, gY); float e = mix(clamp(abs(gY) / max(gY > 0. ? redU(ax) : redL(ax), .02), 0., 1.), clamp(gL.x / ringS(gL), 0., 1.), uRg.x), sf = step(.4, p.z) * (1. - uRg.x); c *= 1. + .09 * uRg.x * step(.4, p.z) * gs(gL.x / ringS(gL) - 1.14, .12); c *= 1. + .085 * sf * (smoothstep(MW, MW * .55, ax) * gs(gY - redU(ax) - .014, .014) + .6 * smoothstep(MW * .9, MW * .4, ax) * gs(-gY - redL(ax) - .012, .012));      // the fine pale ridge along the edge of the red
    c = mix(c, mix(LIPC * vec3(.80, .68, .68), LIPC * mix(vec3(1.06, 1.10, 1.10), vec3(1.02, .90, .88), uRg.x), smoothstep(.0, .70, e)) * mix(vec3(1.), vec3(.90, .87, .88), up * (1. - .8 * uPu)) * (1. + .16 * (vn(vec3(p.x * 60., p.y * 9., 1.)) - .5) * (1. - .8 * uPu)) * (.94 + .12 * vn(p * 13.)), mix(.86, mix(mix(.46, .66, up), .82, uRg.x), smoothstep(.15, 1., e)) * gRed);       // lips: more colour near the line, less at the edge; the upper one a little darker
    c = mix(c, vec3(.370, .138, .108), .70 * smoothstep(mix(.080, .050, uRg.x), .02, gL.x) * smoothstep(.02, .15, uOp) * step(.4, p.z));      // the wet inner side of the lips
    c = mix(c, vec3(.42, .105, .080), smoothstep(.10, -.03, p.z - az) * step(.4, p.z) * smoothstep(.09, .03, gL.x)); }
  #ifdef BSKIN
  c *= mix(vec3(1.), vec3(.52, .54, .59), clamp(vB, 0., 1.) * (.88 + .24 * (vn(p * 75.) + vn(p * 31.) - 1.)));      // the skin between the hairs: darker and a little cooler, but skin
  #endif      // inside of the mouth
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
  return .70 * crease(p) + .0022 * HVE * vein(p) - .0004 * bk * (gs(n1, .07) + .7 * gs(n2, .07)) + .002 * (vn(RT * p * 16.) - .5) + .0012 * (vn(RT * p * 52.) - .5) + .002 * (vn(p * vec3(12., 5., 8.)) - .5); }
vec3 skinC(vec3 p){ vec3 b = bend(p), c = SKINC * vec3(.97, .96, .95); float m = fbm(b * 4.); c *= .93 + .15 * m; float kn = 0., cr = 0.; for (int i = 0; i < 9; i++) { vec3 q = p - uJ[i].xyz; float r = uJ[i].w; kn += exp(-dot(q, q) / (r * r * .95)); cr += exp(-dot(q, q) / (r * r)) * (gs(dot(q, uJd[i]) / r, .09) + .6 * gs(abs(dot(q, uJd[i])) / r - .29, .08)) * smoothstep(.2, .7, abs(dot(q, uJu[i]) / r)) * max(uJk[i], 1.0 * (1. - smoothstep(0., .3, uJk[i]))); }
  float bk = smoothstep(-.05, .05, p.z); kn += .8 * smoothstep(.16, .0, abs(p.y - .82)) * smoothstep(-.02, .10, p.z);
  c = mix(c, vec3(.66, .29, .215), .80 * clamp(.22 * smoothstep(.9, 1.7, p.y) + .28 * kn + .25 * smoothstep(.45, .62, fbm(b * 5. + 4.)), 0., .55));
  c *= 1. - vec3(.10, .17, .19) * min(cr, 1.);                                               // the folds are a little darker and redder
  for (int i = 0; i < 9; i++) { vec3 q = p - uJ[i].xyz; float r = uJ[i].w, bt = 1. - smoothstep(0., .3, uJk[i]); if (bt <= 0. || dot(q, q) > r * r * 2.) continue; float s = dot(q, cross(uJd[i], uJu[i])) / r, V = dot(q, uJd[i]) / r, w = smoothstep(.3, .9, dot(q, uJu[i]) / r); c *= 1. - bt * w * vec3(.06, .085, .09) * gs(V, .75) * (1. - .75 * (gs(s - .42, .24) + gs(s + .42, .24)) * gs(V, .40)); }
  c = mix(c, c * vec3(.72, .86, .98),   .16 * vein(p));                                        // veins: cooler, seen through thin skin
  float s = dots(b * 4. + 3., .46); c = mix(c, c * vec3(.68, .50, .40), .05 * s * bk); float s2 = dots(b * 7.5 + 11., .22) * smoothstep(1.0, .55, p.y); c = mix(c, c * vec3(.66, .48, .38), .04 * s2 * bk);      // age spots
  float f = dots(b * 13., .3); return mix(c, c * vec3(.75, .55, .46), .12 * f * bk); }
#endif
#ifdef ARM
float skinH(vec3 p){ return .0008 * (vn(p * 26.) - .5) + .0006 * (vn(p * 80.) - .5); }
vec3 skinC(vec3 p){ return SKINC * vec3(.96, .95, .94) * (.95 + .10 * fbm(p * 2.6)); }
#endif
#ifdef RESTP
varying vec4 vM; varying float vF;
#endif
#ifdef ARMS
// the hands, drawn after those of Seu Lino, young: the form is real (gen/form.py), here stand only fine lines at the joints with a darker, redder valley, nails in a bed of skin, red on knuckles and tips, cooler cords, a hint of veins. All places at rest (bake.py), 14 joints and 5 nails for each hand; lengths in units, r: the radius of the finger there
uniform vec4 uHJ[28], uNC[10], uND[10]; uniform vec3 uHD[28], uHU[28], uNU[10], uHW[2]; uniform float uHK[28], uRise;
vec4 gN;      // the nail at this pixel: inside, its rim, across, along
void nail(vec3 p){ gN = vec4(0.); int o = vM.z < 0. ? 0 : 5; for (int i = 0; i < 5; i++) { vec3 q = p - uNC[o + i].xyz - uND[o + i].xyz * uND[o + i].w * .10; if (dot(q, q) > .030) continue; float w = dot(q, uNU[o + i]); if (w < -.045) continue; float a = dot(q, cross(uND[o + i].xyz, uNU[o + i])) / (uNC[o + i].w * .84), b = dot(q, uND[o + i].xyz) / (uND[o + i].w * .84), e = pow(abs(a), 2.8) + pow(abs(b), b < 0. ? 2.2 : 3.4); gN = vec4(smoothstep(1.16, .84, e), exp(-(e - 1.12) * (e - 1.12) / .090), a, b); return; } }
vec3 joints(vec3 p){      // x: height, y: how much of a line, z: red
  vec3 R = vec3(0.); int o = vM.z < 0. ? 0 : 14;
  for (int i = 0; i < 14; i++) { vec4 J = uHJ[o + i]; vec3 q = p - J.xyz; float r = J.w, l = dot(q, q) / (r * r); if (l > 7.) continue; vec3 D = uHD[o + i], U = uHU[o + i]; float k = uHK[o + i], V = dot(q, D) / r, w = dot(q, U) / r, s = dot(q, cross(D, U)) / r;
    if (k > 0.) { float a = smoothstep(.10, .75, w), sd = smoothstep(1.02, .40, abs(s)), br = .55 + .85 * vn(p * 21. + float(i) * 5.), v = V + .06 * sin(s * 3.4 + float(i) * 2.1) + .10 * (vn(p * 15. + 3.) - .5), av = v - sign(V) * .16 * s * s, ln = gs(v, .110) + .62 * gs(av - .38, .092) + .50 * gs(av + .40, .092);
      R.x -= r * k * a * sd * br * .066 * ln; R.y += k * a * sd * br * ln; R.z += .85 * k * smoothstep(-.1, .7, w) * exp(-l * .62); }
    else { float a = smoothstep(.1, .9, w), d = V * V * .7 + s * s; R.z += .85 * a * exp(-d * .60); } }
  return R; }
float line(vec3 p, vec3 A, vec3 B, vec3 U, float w, float wig){ vec3 d = B - A; float t = dot(p - A, d) / dot(d, d); if (t < 0. || t > 1.1) return 0.; vec3 q = p - A - d * t; float up = dot(q, U); q += cross(normalize(d), U) * wig * sin(t * 9. + 2.); q -= U * dot(q, U); return gs(length(q), w) * smoothstep(.12, .42, t) * smoothstep(1.04, .84, t) * smoothstep(.0, .06, up); }
float tendon(vec3 p){ int o = vM.z < 0. ? 0 : 14; vec3 A = uHW[vM.z < 0. ? 0 : 1]; float h = 0.; for (int i = 0; i < 4; i++) h += line(p, A, uHJ[o + i * 3].xyz, uHU[o + i * 3], .032, 0.); return h; }
float vein(vec3 p){ int o = vM.z < 0. ? 0 : 14; vec3 A = uHW[vM.z < 0. ? 0 : 1]; float h = 0.; for (int i = 0; i < 3; i++) h += (i == 1 ? 1. : .6) * line(p, A, .5 * (uHJ[o + i * 3].xyz + uHJ[o + i * 3 + 3].xyz), uHU[o + i * 3], .017, .020); return min(h, 1.); }
float skinH(vec3 p){ vec3 j = joints(p); nail(p); return (j.x + .0022 * vein(p) + .0009 * (vn(p * 26.) - .5) + .0007 * (vn(p * 80.) - .5) + .0016 * (vn(p * vec3(12., 5., 8.)) - .5)) * (1. - gN.x) + .0030 * gN.x - .0036 * gN.y * (1. - gN.x); }
vec3 skinC(vec3 p){ vec3 b = bend(p), c0 = SKINC * ARMT, c = c0 * (.95 + .10 * fbm(p * 2.6)); c = mix(c, c * vec3(1.05, .90, .85), .22 * smoothstep(.45, .7, fbm(b * 3.2 + 9.)));
  vec3 j = joints(p); nail(p); float tip = 0.; int o = vM.z < 0. ? 0 : 5; for (int i = 0; i < 5; i++) { vec3 q = p - uNC[o + i].xyz - uND[o + i].xyz * .02; tip += exp(-dot(q, q) / .0125); }
  c = mix(c, REDC * vec3(1.10, 1.25, 1.25), clamp(.36 * min(j.z, 1.) + .30 * min(tip, 1.), 0., .5)); c *= 1. - vec3(.21, .33, .37) * min(j.y, 1.);
  c = mix(c, c * vec3(.86, .94, 1.), .30 * min(tendon(p), 1.)); c = mix(c, c * vec3(.74, .87, .98), .26 * vein(p));      // cords and veins: cooler, seen through the skin
  c *= 1. - vec3(.24, .34, .36) * gN.y * (1. - gN.x);
  vec3 nc = c0 * vec3(1.00, .95, 1.03); nc = mix(nc, c0 * vec3(1.02, 1.05, 1.15), .55 * smoothstep(-.42, -.74, gN.w + .25 * gN.z * gN.z)); nc = mix(nc, c0 * vec3(1.12, 1.36, 1.54), .90 * smoothstep(.62, .84, gN.w - .12 * gN.z * gN.z)); return mix(c, nc, gN.x); }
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
  #ifdef HEAD
  ${UNDER}
  #endif
  vec3 V = normalize(uCam - vW), N = normalize(vN), alb = uColor, kd = vec3(60.), wrap = vec3(0.), em = vec3(0.); float rough = uRough, f0 = .04, sheen = 0., ao = 1., alpha = 1., bias = .014, rad = 2.;
  #ifdef FLIP
  if (dot(N, V) < 0.) N = -N;
  #endif

  #ifdef SKIN
    #ifdef ARM
    vec3 sP = vec3(cos(vUv.x * 6.2832) * .35, sin(vUv.x * 6.2832) * .35, vUv.y);
    #else
    vec3 sP = vP;
    #endif
    vec3 dx = dFdx(sP), dy = dFdy(sP);
    #ifdef HEAD
    gL = loopC(abs(vP.x), vP.y); gY = shutY(abs(vP.x), vP, gL) - lipY(abs(vP.x)); if (gL.y > 0.) gY = max(gY, 0.); else gY = min(gY, 0.); gRed = lipRed(vP);
    #endif
    float h0 = skinH(sP); vec3 Ng = N; N = bump(N, h0, skinH(sP + dx), skinH(sP + dy));
    alb = skinC(sP); kd = vec3(12., 19., 26.); wrap = vec3(.08, .11, .11); rough = .50;
    #ifdef HAND
    kd *= mix(7., 1.3, smoothstep(.15, .6, vP.y));
    #endif
    #ifdef HEAD
    kd *= mix(5., 1., smoothstep(.2, .6, vP.y)) * mix(1., 2.6, smoothstep(BY + .05, BY + .35, vP.y));
    #endif
    f0 = .035; bias = .02; rad = 2.5;
    #ifdef ARMS
    rough = mix(.52, .46, gN.x); f0 = mix(.035, .024, gN.x); rad = 3.; bias = .034; kd = vec3(16., 19., 22.); wrap = vec3(.09, .11, .12);      // the shade of an arm keeps the colour of skin: not only its red goes through
    #endif
    #ifdef HEAD
    { vec3 q = (vec3(abs(vP.x), vP.yz) - vec3(.84 * HW, CBY - .40, .62)) / vec3(.25, .17, .42); float hs = exp(-dot(q, q)); ao *= 1. - CSH * hs; alb = mix(alb, alb * vec3(1., .90, .84), hs * CSH * 1.6); }      // less light reaches the hollow under the cheekbone
    { float tz = max(exp(-dot(vP - vec3(0., NTY + .10, NTZ + .10), vP - vec3(0., NTY + .10, NTZ + .10)) / .16), .75 * smoothstep(.75, .15, abs(vP.x)) * smoothstep(BY + .0, BY + .3, vP.y)), g = vn(RT * vP * 38.) * .6 + vn(RT * vP * 90.) * .4; rough = mix(.62, .46, tz) + .10 * (g - .5); f0 *= mix(.70, .95, tz) * (.70 + .6 * g); }
    { float ax = abs(vP.x), cl = (1. - smoothstep(0., .10, uOp)) * smoothstep(MW + .02, MW - .10, ax) * step(.4, vP.z), az = .44 + .625 * sqrt(max(0., 1. - ax * ax / .2704)); ao *= 1. - .38 * cl * smoothstep(MW - .02, MW * .45, ax) * gs(gY, .013); ao *= 1. - .50 * (1. - max(uPu, uRg.x)) * step(.4, vP.z) * gs(length(vec2(ax - MW + .032, gY * 1.25)), .036); ao *= 1. - .13 * (1. - .7 * clamp(uPu, 0., 1.)) * gs(-gY - redL(ax) - .058, .046) * smoothstep(MW * .82, MW * .20, ax) * step(.4, vP.z);
      { float dk = max(BDENS * beardMs(vP, BSOFT), hairMs(vP, .06)); f0 *= 1. - .75 * dk; ao *= 1. - .35 * dk; }
      #ifdef BSKIN
      f0 *= 1. - .60 * clamp(vB, 0., 1.);
      #endif
      float red = gRed; rough = mix(rough, .47, red); f0 = mix(f0, .038, red);      // the red of the lips: a low sheen
      if (vP.z > .4 && gL.x < .10) { float dp = vP.z - az, k = smoothstep(.10, .03, gL.x); ao *= mix(1., mix(.35, 1., smoothstep(-.18, .10, dp)), k); em += vec3(.044, .0095, .0068) * smoothstep(.10, -.02, dp) * smoothstep(0., .20, uOp) * k; } }
    { vec3 q = vec3(abs(vP.x) - EX, vP.y - EY, vP.z - EZ) / EK; float r = length(vec3(lidS(q.x), q.yz)) - lidR(q.x) + .432; if (q.z > -.05 && r < .62) { float th = atan(q.y - ETILT * q.x, q.z), tu = lidU(q.x), tl = lidL(q.x), tf = foldT(q.x), out_ = max(q.x - LXO, -LXI - q.x), in_ = smoothstep(.04, -.02, out_), lu = vP.x < 0. ? uLidU.x : uLidU.y, rz = smoothstep(.25, .75, vP.x < 0. ? .65 * uBi.x + .35 * uBo.x : .65 * uBi.y + .35 * uBo.y);      // rz: the brow pulls the skin over the fold flat, as in face()
      float pl = in_ * smoothstep(tu - .04, tu + .08, th) * smoothstep(tf + mix(.16, .03, rz), tf - mix(.08, .05, rz), th); alb *= mix(vec3(1.), vec3(.97, .92, .90), .75 * pl); f0 *= 1. + .3 * pl;      // the thin skin of the lid plate
      float mu = in_ * smoothstep(.044, .004, abs(th - tu + .046)) * smoothstep(.392, .412, r) * smoothstep(.466, .440, r); alb = mix(alb, vec3(.105, .056, .042), .50 * mu * smoothstep(-LXI + .05, -LXI + .26, q.x));      // roots of the lashes: a thin dark line on the front edge
      float mg = in_ * smoothstep(.430, .412, r) * smoothstep(.10, .02, max(th - tu, tl - th)); alb = mix(alb, vec3(.58, .335, .265), .66 * mg * (1. - mu)); rough = mix(rough, .26, mg);      // the wet edge of both lids
      alb = mix(alb, vec3(.30, .15, .11), .14 * in_ * gs(th - tl + .030, .030) * smoothstep(-.25, .05, q.x) * smoothstep(.41, .43, r));      // roots of the lower lashes
      float fl = smoothstep(.418, .398, r) * smoothstep(.05, -.03, max(th - tu, tl - th)) * (1. - smoothstep(.10, .45, lu) * smoothstep(tu - .16, tu - .05, th)) * (1. - smoothstep(.70, 1., lu)); { float cx = q.x - .9 * (th + LBA) * (th + LBA); float kn = gs(length(vec2(q.x + LXI - .042, (th + LBA + .02) * .40)), .034); alb = mix(alb, mix(mix(vec3(.68, .50, .44), vec3(.60, .30, .24), smoothstep(-.33, -.375, cx)), vec3(.70, .30, .24), kn), fl * smoothstep(-.25, -.31, q.x)); ao *= 1. - .30 * fl * smoothstep(.25, .55, kn) * smoothstep(.85, .55, kn); } alb = mix(alb, vec3(.56, .37, .31), fl * smoothstep(.22, .29, q.x)); ao *= 1. - fl * mix(.25, .50, step(0., q.x)); rough = mix(rough, mix(.18, .45, step(0., q.x)), fl);      // the floor behind the lids in both corners
      ao *= 1. - mix(.15, 0., rz) * (1. - clamp(lu, 0., 1.)) * gs(th - tf + .012, mix(.085, .045, rz)) * smoothstep(.10, -.16, out_) * (.25 + .75 * smoothstep(.03, .10, tf - tu)); ao *= 1. - .10 * gs(th - tl + .42, .20) * smoothstep(.12, -.24, out_) * .5 * smoothstep(.61, .50, r); } }
    { vec3 q = vec3(abs(vP.x) - .098 * NW - .10 * (NTZ - .20 - vP.z), vP.y - NTY + .098, vP.z - NTZ + .212) / vec3(.033 * NW, .054, .058); float ns = smoothstep(1.35, 1.0, length(q)) * step(vP.y, NTY - .06); ao *= 1. - .40 * ns; alb = mix(alb, SKINC * vec3(.42, .24, .22), .6 * ns); }      // inside of the nostrils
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
    
    #ifdef USEUV
    vec3 vQ = vec3(vUv.x * 3.0, vUv.y, 2.);
    #else
    vec3 vQ = vP;
    #endif
    vec3 pp = vQ * uSide; float cw = weave(pp.xy + vec2(0., pp.z)); vec3 qx = dFdx(pp), qy = dFdy(pp);
    float hh = cw * .5 + (vn(pp * vec3(.12, .9, .12)) + vn(pp * vec3(.9, .12, .12))) * .7; vec3 a1 = pp + qx, a2 = pp + qy;
    float hx = weave(a1.xy + vec2(0., a1.z)) * .5 + (vn(a1 * vec3(.12, .9, .12)) + vn(a1 * vec3(.9, .12, .12))) * .7, hy = weave(a2.xy + vec2(0., a2.z)) * .5 + (vn(a2 * vec3(.12, .9, .12)) + vn(a2 * vec3(.9, .12, .12))) * .7;
    float fd = uOpen * smoothstep(1.3, .6, max(length(qx), length(qy))); N = bump(N, hh * fd, hx * fd, hy * fd); alb = uColor * (.90 + .05 * hh * smoothstep(1.3, .6, max(length(qx), length(qy)))) * (.97 + .06 * fbm(vQ * 2.2)); f0 = .025; sheen = .18; wrap = vec3(.08); bias = .02;
    #ifdef SUIT
    alb *= .90 + .20 * vn(vQ * vec3(70., 34., 70.)); sheen = .34; f0 = .016; kd = vec3(26.); wrap = vec3(.16);      // fleece
    #endif
    #ifdef CHAIR
    float st = smoothstep(.50, .62, fbm(vP * 1.3 + 4.)); alb = mix(alb, alb * vec3(.84, .76, .66), .35 * st); bias = .03;
    float edge = gs(abs(vP.x) - 3.05, .32) * (gs(vP.y + 3.1, .35) + .7 * gs(vP.y - .5, .8)) * step(-1.3, vP.z), wr = smoothstep(.55, .60, fbm(vP * 3.2 + 1.) * .85 + .27 * edge); alb = mix(alb, vec3(.20, .135, .085) * (.7 + .6 * vn(vP * vec3(60., 30., 60.))), .55 * wr * smoothstep(.3, .7, edge));
    #endif
    #ifdef SHIRT
    kd = vec3(16., 18., 22.); { float n = .660 - length(vP + vec3(0., .02, .12)), b = smoothstep(-.125, -.110, n), a = atan(vP.x, vP.z + .18); alb *= mix(1., .90 + .10 * smoothstep(-.5, .3, sin(a * 190.)), b); ao *= 1. - .30 * gs(n + .131, .012); }      // the ribbed band of the neck
    #ifdef RESTP
    { float h = vM.y, on = step(vM.w, .02); ao *= 1. - .22 * on * (gs(h - .150, .011) + .7 * gs(h - .185, .010)); { float sq = smoothstep(.22, .50, length(vP + vec3(0., .02, .12)) - .660) * on; ao *= 1. - .10 * sq * (gs(vM.z, .010) + .6 * gs(vM.z, .045)); } ao *= mix(1., .45, smoothstep(.02, .30, vM.w * vM.y * 3.)); ao *= 1. - .34 * vF; alb *= mix(vec3(1.), vec3(.88, .90, .85), vF); rad = SHRAD; }      // the two seams at the hem of a sleeve, the seam of the armhole, the dark inside of the sleeve
    #endif
    #endif
  #endif
  #ifdef PHONE
    { vec3 R = reflect(-V, N); float F = .04 + .96 * pow(1. - max(abs(dot(N, V)), 0.), 5.); em = envRefl(R) * F * .16; f0 = .045; }
  #endif
  #ifdef GLASS
    { vec2 q = vUv; float edge = smoothstep(0., .02, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y) * 2.)); em = vec3(.30, .36, .42) * edge; alb = vec3(.02); f0 = .05; rough = .12; }
  #endif
  #ifdef WOOD
    { float gn = vn(vec3(vP.x * .5, vP.y * 6., vP.z * 9.) + 2. * vn(vP * vec3(.3, 1., 1.2))), f2 = vn(vP * vec3(2., 40., 70.)); alb = uColor * (.62 + .55 * gn + .30 * f2); rough = uRough + .12 * f2; f0 = .035; }
  #endif
  #ifdef WALL
    alb = texture2D(uTex, vUv).rgb; f0 = .02; rough = .9;
  #endif
  #ifdef PIC
    alb = texture2D(uTex, vUv).rgb * vec3(.60, .58, .57); f0 = .04; rough = .5;
  #endif
  #ifdef PAPER
    alb = texture2D(uTex, vUv).rgb * vec3(.96, .95, .92) * (.97 + .05 * vn(vP * 9.)); f0 = .02; rough = .95; wrap = vec3(.38); kd = vec3(18.); bias = .012;      // paper: matte, a little light comes through
  #endif
  #ifdef LED
    em = texture2D(uTex, vUv).rgb * uOpen; alb = vec3(.006); f0 = .02; rough = .9;      // the glass of the till screen: its own light
  #endif
  #ifdef LACE
    vec4 tx = texture2D(uTex, vUv); if (tx.a < .5) discard; vec2 tp = vec2(1. / 1560., 1. / 904.); float hx = texture2D(uTex, vUv + vec2(tp.x * 2., 0.)).r - texture2D(uTex, vUv - vec2(tp.x * 2., 0.)).r, hy = texture2D(uTex, vUv + vec2(0., tp.y * 2.)).r - texture2D(uTex, vUv - vec2(0., tp.y * 2.)).r; N = normalize(N + vec3(-hx, hy, 0.) * .9); alb = uColor * (.35 + .65 * tx.r); rough = .8; f0 = .02; bias = .02; kd = vec3(16.); wrap = vec3(.2);
  #endif
  #ifdef EYE
    // rest frame of the eye: +z looks out. The iris sits behind the cornea.
    vec3 d = normalize(vP), Ve = normalize(vT); float r0 = length(vP.xy) / LRI;
    vec3 Ri = refract(-Ve, normalize(d + vec3(d.xy * .35, 0.)), .75); float zi = sqrt(.375 * .375 - LRI * LRI) - .004; vec2 ip = r0 < 1.15 ? vP.xy + Ri.xy * max(0., (zi - vP.z) / min(Ri.z, -.2)) : vP.xy; float r = mix(length(ip) / LRI, r0, smoothstep(.96, 1.08, r0)), a = atan(ip.y, ip.x);
    vec3 scl = mix(vec3(.745, .710, .675), vec3(.68, .46, .38), .50 * smoothstep(1.30, 2.0, r0)); float ve = smoothstep(.66, .78, vn(vec3(a * 11., r0 * 3.5, 1.))) * smoothstep(1.35, 2., r0); scl = mix(scl, vec3(.6, .2, .15), .05 * ve);
    float rr = clamp((r - PUP) / (1. - PUP), 0., 1.), fa = vn(vec3(cos(a) * 10., sin(a) * 10., r * 1.4)), fb = vn(vec3(cos(a) * 27., sin(a) * 27., r * 1.1));
    vec3 ir = IRISC * mix(vec3(1.40, 1.36, 1.25), vec3(.66, .62, .62), smoothstep(.05, .85, rr)) * (.50 + .62 * fa + .42 * fb) * (1. + .40 * gs(rr - .26 - .16 * (fa - .5), .085));      // a lighter ring around the pupil, fibres, a deeper brown outside
    float glow = smoothstep(1.15, .10, length(ip / LRI - vec2(-.26, -.52))); ir *= .50 + 1.55 * glow; ir *= 1. - .70 * smoothstep(.70, 1.02, r);      // light gathers in the lower part of the iris; its rim is dark and soft
    ir = mix(vec3(.0035), ir, smoothstep(PUP - .045, PUP + .045, r + .03 * (fb - .5))); alb = mix(ir, scl * mix(vec3(.62, .60, .62), vec3(1.), smoothstep(1.0, 1.22, r)), smoothstep(.90, 1.09, r));
    vec3 hp = vH.xyz; hp.x *= uSide; float th = atan(hp.y - ETILT * hp.x, hp.z), tc = lidC(hp.x), tu = lidU(hp.x) + lidD(hp.x) * (uSide < 0. ? uLidU.x : uLidU.y) - .045, tl = mix(lidL(hp.x), tc, uSide < 0. ? uLidL.x : uLidL.y);
    float up = smoothstep(-.02, .20, tu - th), dn = smoothstep(-.02, .09, th - tl); ao = mix(.34, 1., up) * mix(.66, 1., dn) * mix(hp.x < 0. ? .70 : .58, 1., smoothstep(1., .55, abs(lidX(hp.x))));      // the upper lid and its lashes shade the eyeball
    float cr = smoothstep(.98, 1.14, r0) * smoothstep(-.27, -.335, hp.x - .9 * (th + LBA) * (th + LBA)); alb = mix(alb, vec3(.70, .47, .41), .75 * cr);      // the pink edge at the inner corner
    kd = vec3(14., 22., 26.); wrap = vec3(.15, .1, .08); rough = .22; f0 = -1.; bias = .012;
    vec3 Rf = reflect(-V, N); float F = .03 + .5 * pow(1. - max(dot(N, V), 0.), 5.); em = eyeRefl(Rf) * AMB * F * 2.0 * mix(.20, 1., smoothstep(.0, .10, tu - th)) * (1. - .6 * cr); { vec2 k0 = .60 * Ve.xy, k1 = SPOT + k0; k1 *= min(1., .60 / length(k1)); vec2 e = vP.xy / LRI - k1; e = abs(vec2(e.x + .10 * e.y, e.y)) - vec2(.040, .072);      // the light of the window: one small soft spot on the upper part of the iris, at the same place in both eyes; it slides a little with the gaze and never leaves the iris
      em += SPOTC * smoothstep(.130, -.050, length(max(e, 0.)) + min(max(e.x, e.y), 0.)) * smoothstep(-.02, .05, tu - th) * step(0., d.z) * mix(.15, 1., smoothstep(.42, .80, lidU(0.) + lidD(0.) * (uSide < 0. ? uLidU.x : uLidU.y) - lidL(0.))); }
    em += vec3(1., .91, .80) * AMB * .26 * gs(th - tl - .016, .011) * smoothstep(.85, .35, abs(lidX(hp.x))) * (.30 + .70 * smoothstep(-.20, .22, hp.x + .06 * sin(hp.x * 60.)));     // the wet line on the lower lid
  #endif
  #ifdef NAIL
    kd = vec3(6., 14., 20.); wrap = vec3(.25, .12, .08); rough = .38; { float ny = vP.y / .078, nx = vP.x / .077; alb = mix(uColor, vec3(.60, .42, .31), .50 * smoothstep(-.50, -.72, ny - .30 * nx * nx)); alb = mix(alb, vec3(.62, .46, .33), smoothstep(.62, .80, ny + .10 * nx * nx)); alb *= .93 + .10 * vn(vec3(vP.x * 150., vP.y * 5., 2.)) + .05 * vn(vP * 40.); ao *= mix(.70, 1., smoothstep(1.02, .86, max(abs(nx), -ny))); }      // root, cut edge and the fine long ridges of an old nail
  #endif
  #ifdef INMOUTH
    em = uColor * .050; wrap = vec3(.2, .15, .12); kd = vec3(10., 14., 18.);
    #ifdef TEETH
    float ct = smoothstep(.39, .17, abs(vP.x)); alb *= mix(vec3(.44, .28, .20), vec3(1.), ct * smoothstep(.46, .90, vP.z)); rough = mix(.55, rough, ct); f0 *= mix(.2, .8, ct);      // the side teeth go into a warm shadow
    ao = mix(.62, 1., smoothstep(.0, .25, uOp)) * mix(.22, 1., smoothstep(.46, 1.0, vP.z)) * mix(.80, 1., smoothstep(-.17, -.03, vP.y)); ao *= mix(.42, 1., ct); ao *= mix(.10, 1., smoothstep(.405, .175, abs(vP.x))) * (1. - uRg.x * mix(.92, .45, smoothstep(.02, .06, uRg.z))); alb = mix(alb, alb * vec3(1., .88, .72), smoothstep(-.05, -.16, vP.y) * .65); em = vec3(.092, .068, .045) * ao + vec3(.045, .010, .007) * smoothstep(.20, .03, ao);      // deep in the shade a tooth has the dark red of the mouth, not black
    #endif
    #ifdef TONGUE
    ao = mix(.15, 1.15, smoothstep(.20, .85, vP.z)); alb *= .90 + .20 * vn(vP * 46.); em *= ao * 1.6; ao *= 1. - .72 * uRg.x; em *= 1. - .72 * uRg.x;
    #endif
    #ifdef BAG
    ao = mix(.12, 1., smoothstep(-.10, .80, vP.z)); em = vec3(.056, .0125, .0088) * mix(.30, 1.1, smoothstep(-.10, .75, vP.z)) * (1. - .55 * uRg.x);
    #endif
  #endif
  #ifdef LENS
    vec3 R = reflect(-V, N); float F = .035 + .9 * pow(1. - max(abs(dot(N, V)), 0.), 5.); vec3 e = envRefl(R) * F * .55; gl_FragColor = vec4(e, .03 + .08 * smoothstep(.40, .47, length(vP.xy))); return;
  #endif
  #ifdef CURTAIN
    float g = smoothstep(uGaze.x, uGaze.y, vW.x), fo = .55 + .45 * N.z; vec3 th = .5 + .5 * vec3(sin(vW.y * 90.) * .1 + .9);
    em = uColor * mix(vec3(.10, .080, .058), vec3(1.35, 1.08, .76), g * g) * mix(.55, 1.15, fo) * mix(.12, 1., smoothstep(-6., -1.5, vW.y)) * (1. - .35 * gs(vW.y - 1.2, .16)); alb = vec3(.35, .31, .25); rough = .9; f0 = .02;
  #endif

  #if !defined(EYE) && !defined(GLASS)
  em *= AMB;
  #endif
  vec3 col = em;
  #ifdef HAIR
    #ifdef BEARD
    // a hair of the beard: its own tone, 1 of 12 redder; dark at the root and near the skin; a thin line of window light on some of them, no sheen on the mass
    { vec3 T = normalize(vT), Nh = normalize(vN * .85 + V * .25); float s = vH.y, rnd = vH.z, red = step(1.5, vH.w), ex = clamp(vH.w - 2. * red, 0., 1.), oc = mix(.42, 1., ex), jit = fract(rnd * 61.7), gl = smoothstep(.35, .95, fract(rnd * 23.3));
      alb = uColor * mix(.62, 1.42, rnd) * mix(vec3(1.), vec3(1.75, 1.30, 1.00), red) * mix(.70, 1.20, smoothstep(0., .8, s));
      vec3 T1 = normalize(T - Nh * (.08 + .22 * (jit - .5))), T2 = normalize(T + Nh * (.12 + .26 * (jit - .5)));
      for (int k = 0; k < 3; k++) { vec3 L = uLDir[k]; float tl = dot(T, L), sl = sqrt(max(0., 1. - tl * tl)), nl = dot(Nh, L), df = clamp((nl + .50) / 1.50, 0., 1.) * mix(.55, 1., sl), fc = smoothstep(-.10, .40, nl);
        vec3 v = vis(k, vW, L, vec3(9., 10., 11.), .020, 2.); float l1 = dot(T1, L), e1 = dot(T1, V), l2 = dot(T2, L), e2 = dot(T2, V);
        float s1 = pow(max(0., sqrt(max(0., 1. - l1 * l1)) * sqrt(max(0., 1. - e1 * e1)) - l1 * e1), 90.), s2 = pow(max(0., sqrt(max(0., 1. - l2 * l2)) * sqrt(max(0., 1. - e2 * e2)) - l2 * e2), 22.);
        col += uLCol[k] * v * oc * .3183 * (alb * df * 1.25 + fc * uRough * gl * (vec3(.060, .056, .050) * s1 + 2.2 * alb * s2)); }
      col += alb * oc * vec3(.085, .076, .068) * AMB; if (uScF + uFill > 0.) col += alb * oc * .3183 * .85 * screenF(vW, Nh, .72); gl_FragColor = vec4(col, 1.); return; }
    #endif
    vec3 T = normalize(vT); float s = vH.y, rnd = vH.z; vec3 Nh = normalize(vN * .9 + V * .25); alb = uColor * mix(.75, 1.30, smoothstep(-.1, .9, s)) * mix(.40, 1.45, smoothstep(.10, .80, rnd));
    vec3 T1 = normalize(T - Nh * (.10 + .16 * (rnd - .5))), T2 = normalize(T + Nh * (.14 + .24 * (rnd - .5)));
    for (int k = 0; k < 3; k++) { vec3 L = uLDir[k]; float tl = dot(T, L), sl = sqrt(max(0., 1. - tl * tl));
      vec3 v = vis(k, vW, L, vec3(7., 7.8, 8.6), .022, 2.); float df = .55 * clamp((dot(Nh, L) + .45) / 1.45, 0., 1.) + .45 * sl * (.35 + .65 * clamp(dot(Nh, L) + .5, 0., 1.));
      float l1 = dot(T1, L), e1 = dot(T1, V), l2 = dot(T2, L), e2 = dot(T2, V), fc = smoothstep(-.25, .35, dot(Nh, L));
      float s1 = pow(max(0., sqrt(max(0., 1. - l1 * l1)) * sqrt(max(0., 1. - e1 * e1)) - l1 * e1), 70.), s2 = pow(max(0., sqrt(max(0., 1. - l2 * l2)) * sqrt(max(0., 1. - e2 * e2)) - l2 * e2), 16.);
      col += uLCol[k] * v * (alb * .3183 * df * 1.15 + fc * uRough * .3183 * (.050 * s1 * (.4 + 1.2 * rnd) + SHN * s2 * (uColor * 3.6 + .0008))); }
    col += alb * vec3(.085, .076, .068) * AMB;      // light from the room inside the shaded hair
    gl_FragColor = vec4(col, 1.); return;
  #endif
  #if defined(ARMS)
  float own = .12 * step(vM.z, 0.) * smoothstep(2.4, 3.4, vM.y);      // the light of the phone goes to him: the back of the phone, the back of the hand and the forearm under it get little of it
  #elif defined(PHONE)
  float own = .70;
  #else
  float own = 0.;
  #endif
  for (int k = 0; k < 3; k++) {
    vec3 L = uLDir[k], lc = uLCol[k] * (1. - own * uLPh[k]); float nl = dot(N, L);
    #ifdef SKIN
      float ng = dot(Ng, L); vec3 df = clamp((mix(vec3(ng), vec3(nl), vec3(.35, .8, 1.)) + wrap) / (1. + wrap), 0., 1.);
      vec3 v = vis(k, vW, Ng, kd, bias, rad); 
      #if defined(ARMS)
      vec3 back = vec3(.30, .12, .08) * clamp(-ng, 0., 1.) * v * .22;
      #elif defined(HAND) || defined(ARM)
      vec3 back = vec3(.45, .12, .07) * clamp(-ng, 0., 1.) * v * .35;
      #else
      vec3 back = vec3(.55, .11, .055) * clamp(-ng, 0., 1.) * v * mix(.30, .9, smoothstep(EARX + .02, EARX + .16, abs(vP.x))) * smoothstep(.36, 1.25, length(vec3(abs(vP.x) - EX, vP.y - EY, vP.z - EZ)) / EK);
      #endif
      col += lc * ao * (alb * .3183 * (df * v + back) + (.62 * ggx(N, V, L, rough, f0) + .10 * ggx(N, V, L, .30, f0)) * v.b);
    #else
      vec3 df = clamp((vec3(nl) + wrap) / (1. + wrap), 0., 1.);
      #if defined(WALL) || defined(CURTAIN) || defined(PIC)
      vec3 v = vec3(1.);
      #else
      vec3 v = vis(k, vW, normalize(vN), kd, bias, rad);
      #endif
      float sh = sheen * pow(1. - max(dot(N, V), 0.), 3.) * max(nl, 0.); col += lc * v * (alb * .3183 * (df + sh * 2.5) * ao + (f0 < 0. ? 0. : ggx(N, V, L, rough, f0)) * ao);
    #endif
  }
  #ifdef ARMS
  { float fm = uRise * step(vM.z, 0.) * smoothstep(2.0, 2.9, vM.y) * (1. - .80 * smoothstep(3.7, 4.5, vM.y)); col += alb * ao * (vec3(.064, .063, .062) + vec3(.225, .235, .245) * fm * (.10 + 1.10 * clamp(.36 - 1.1 * N.y, 0., 1.))) * AMB; }      // the room lights the under side of the raised arm; its forearm more (uRise: how far the elbow is bent), so that hand and forearm are one arm
  #else
  col += alb * ao * vec3(.030, .024, .020) * AMB;
  #if defined(SHIRT) && defined(RESTP)
  col += alb * mix(ao, 1., .5) * vec3(.200, .210, .200) * SLV * max(smoothstep(1.55, 1.05, vM.y) * step(vP.x, 0.), smoothstep(-1.20, -1.42, vP.x)) * step(vM.w, .02);      // the light of the shop inside the shade between the lifted arm and the trunk: the inner side of his right sleeve is a fold of cloth, not a hole
  #endif
  #endif
  if (uScr > 0.) {
  #if defined(SKIN) && defined(HEAD)
  col += alb * ao * .3183 * (screenF(vW, N, mix(1., .30, smoothstep(1.55, 2.75, vP.y)) * mix(.72, 1., smoothstep(.90, 1.45, vP.y)) * mix(.70, 1., smoothstep(.20, .60, vP.y))));      // from below: the forehead gets little of it; chin and neck stand near the light, so they get less than they would, and nothing under the eyes is more than 1.3 times as light as in the approved dark still
  #elif defined(EYE)
  col += alb * ao * .3183 * screenF(vW, N, .7);
  #endif
  #if defined(ARMS)
  { col += alb * ao * .3183 * screenL(vW, N, .55, 2.6); vec3 q = vW - uScC; float a = dot(q, uScN), r2 = dot(q, q), rim = pow(1. - clamp(dot(N, V), 0., 1.), 2.2) * step(vM.z, 0.) * smoothstep(3.6, 4.4, vM.y) * smoothstep(-.42, -.02, a) * exp(-r2 / .72); col += vec3(.62, .84, 1.) * uScr * RIM * rim * (.35 + alb); }      // the light behind the fingers runs around their edges
  #elif defined(SHIRT)
  col += alb * ao * .3183 * screenL(vW, N, .12, .9);
  #elif defined(SLAB)
  col += vec3(.62, .84, 1.) * uScr * .20 * mix(.40, 1., uNear) * smoothstep(-.2, .8, vP.z / .0362);      // the edge of the phone toward him
  #endif
  }
  gl_FragColor = vec4(col, 1.);
}`;

export const QUADV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const ADDF = `uniform sampler2D uTex; uniform float uW; varying vec2 vUv; void main(){ vec4 s = texture2D(uTex, vUv); gl_FragColor = vec4(min(s.rgb, vec3(24.)), s.a) * uW; }`;
// the picture of the room under him: the one with the lamps on and the one with the lamps off, added in linear light; uW: how much of the first
export const MIXF = `uniform sampler2D uOn, uOff; uniform float uW; varying vec2 vUv; void main(){ vec3 a = texture2D(uOn, vUv).rgb, b = texture2D(uOff, vUv).rgb; gl_FragColor = vec4(min(uW >= 1. ? a : uW <= 0. ? b : a * uW + b * (1. - uW), vec3(24.)), 1.); }`;
export const BLURF = `uniform sampler2D uTex; uniform vec2 uD; uniform float uTh; varying vec2 vUv; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -14; i <= 14; i++) { float f = float(i), g = exp(-f * f / 70.); vec3 s = texture2D(uTex, vUv + uD * f).rgb; c += g * max(s - uTh, vec3(0.)); w += g; } gl_FragColor = vec4(c / w, 1.); }`;
export const FINALF = /* glsl */`
uniform sampler2D uTex, uBl; uniform float uExp, uT, uVig; uniform vec2 uAir; varying vec2 vUv; ${NOISE}
vec3 film(vec3 x){ x *= uExp; vec3 a = x * (x * 2.51 + .03), b = x * (x * 2.43 + .59) + .14; return clamp(a / b, 0., 1.); }
void main(){ vec3 c = texture2D(uTex, vUv).rgb + texture2D(uBl, vUv).rgb * .35;
  vec2 q = vUv - vec2(1.05, .80); c += vec3(1., .78, .52) * .030 * exp(-dot(q * vec2(1., 1.2), q * vec2(1., 1.2)) * 5.0) * uAir.x;   // light haze from the window
  for (int i = 0; i < 16; i++) { float f = float(i), a = h12(vec2(f, 1.)), b = h12(vec2(f, 2.)), s = h12(vec2(f, 3.)); vec2 m = vec2(.45 + .55 * a + .012 * sin(uT * (.5 + s) + f), fract(b + .012 * uT * (s - .3))); 
    float d = length((vUv - m) * vec2(1080., 1920.)), r = 1.6 + 2.6 * s; c += vec3(1., .82, .56) * .13 * (.3 + .7 * a) * (.6 + .4 * sin(uT * 1.3 + f * 2.)) * smoothstep(r + 1.5, r - 1., d) * step(.42, m.y) * uAir.y; }     // dust in the light
  vec2 v = (vUv - vec2(.52, .56)) * vec2(1.0, .82); c *= 1. - uVig * smoothstep(.28, .9, length(v) * 1.15);
  c *= vec3(1.02, 1., .99); c = film(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.0); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .16);      // a little contrast: the wall goes down, the face comes up
  c += (h12(gl_FragCoord.xy + floor(uT * 24. + .5) * vec2(17., 41.)) + h12(gl_FragCoord.yx * 1.7 + 3. + floor(uT * 24. + .5) * vec2(29., 13.)) - 1.) * 3.2 / 255.; gl_FragColor = vec4(c, 1.); }`;
