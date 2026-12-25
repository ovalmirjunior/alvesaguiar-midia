"""make_q.py <page with the arm of the voice, like q00> <new page>: puts the plate, the light and the three parts of the shot into a page of p07. Every change is a replacement that must fit exactly once."""
import os, shutil, sys
S = '/Users/valmirjunior/dev/vision/scratch/lino-r12/S/'; A, O = S + sys.argv[1], S + sys.argv[2]
if os.path.exists(O): sys.exit('exists: ' + O)
shutil.copytree(A, O, ignore=shutil.ignore_patterns('trace.js', 'room.js', 'casa_b.js', 'loja.js')); shutil.copy(S + 'plates/set.js', O + '/sets/loja.js'); shutil.copy(S + 'plates/plate.js', O + '/plate.js'); os.makedirs(O + '/plate'); shutil.copy(S + 'plates/tex/screen-A.png', O + '/plate/'); shutil.copy(S + 'plates/tex/screen-B.png', O + '/plate/'); shutil.copy(S + 'plates/tex/boxes.js', O + '/boxes.js')
def edit(f, pairs):
    p = f'{O}/{f}'; t = open(p).read()
    for a, b in pairs:
        if t.count(a) != 1: sys.exit(f'{f}: {t.count(a)} times: {a[:90]}')
        t = t.replace(a, b)
    open(p, 'w').write(t)
edit('main.js', [
    ("import { drawPlace } from './trace.js';", "import { loadPlates, shotAt, frameAt, SHOTS, EDGE, CUT, WRAPF, JOINF, letters } from './plate.js';"),
    ("// Renderer: many light and lens samples per frame, added up in a float target. The home far behind him is drawn twice at load, with the lamps on and with the lamps off, and goes under each frame.\n// The power (power.js) says how much of each state a moment holds. While it changes, he is drawn in both states too and the two are added in linear light, before glow and tone; at both ends only one state is drawn.", "// Renderer: many light and lens samples per frame, added up in a float target. The shop is a picture (plate.js) that goes under each frame in linear light, before glow and tone. The shot has three parts, A, B and C; in B nobody stands in the frame."),
    (", CLOSE = Q.get('zoom')", ""),
    ("SET.live.children[0].position.x = +(Q.get('sill') || 3.6);      // the sill that holds the low window light off his neck stands farther out than in casa/p18: here the camera sees his whole left arm (as in arm-lift/p11)\n", ""),
    ("if (CLOSE) { const [cx, cy, s] = CLOSE.split(',').map(Number); RC = [cx - s, cx + s, cy - s * 16 / 9, cy + s * 16 / 9]; }\n", ""),
    ("uT: G.uT, uExp: U(+(Q.get('exp') || 0.69)), uAir: U(new THREE.Vector2(1, 1))", "uT: G.uT, uExp: U(EXP), uAir: U(new THREE.Vector2(0, 0)), uVig: U(+(Q.get('vig') || 0.10))"),
    ("b1 = rt(270, 480, THREE.HalfFloatType),", "join = rt(RW, RH, THREE.FloatType), w1 = rt(270, 480, THREE.HalfFloatType), w2 = rt(270, 480, THREE.HalfFloatType), b1 = rt(270, 480, THREE.HalfFloatType),"),
    ("const farM = qm(SH.MIXF, { uOn: U(far.texture), uOff: U(far.texture), uW: U(1) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstAlphaFactor, blendDst: THREE.OneFactor });      // the far picture fills what he leaves free", "const wrM = qm(WRAPF, { uTex: U(null), uFar: U(far.texture), uD: U(new THREE.Vector2()), uFirst: U(1) }), joM = qm(JOINF, { uTex: U(acc.texture), uFar: U(far.texture), uWrap: U(w2.texture), uEd: U(HOLES ? new THREE.Vector3() : new THREE.Vector3(EDGE.shade, EDGE.light, EDGE.cast)) });      // the shop fills what he leaves free"),
    ("finM = qm(SH.FINALF, { uTex: U(acc.texture)", "finM = qm(SH.FINALF, { uTex: U(join.texture)"),
    ("  pass(farM, acc);      // before the bloom\n  blM.uniforms.uTex.value = acc.texture;", "  wrM.uniforms.uTex.value = acc.texture; wrM.uniforms.uFirst.value = 1; wrM.uniforms.uD.value.set(1 / 270, 0); pass(wrM, w1); wrM.uniforms.uTex.value = w1.texture; wrM.uniforms.uFirst.value = 0; wrM.uniforms.uD.value.set(0, 1 / 480); pass(wrM, w2); pass(joM, join);      // the glow comes from him only: the plate has its own\n  blM.uniforms.uTex.value = acc.texture;"),
    ("const blM = qm(", "const EXP = +(Q.get('exp') || 0.69), blM = qm("),
    ("  R.setRenderTarget(acc); R.clear(); pose(t); let sub = -1;\n  for (", "  const part = shotAt(t); RC = frameAt(part, t); if (!HOLES) pass(plates(part, t), far);\n  R.setRenderTarget(acc); R.clear(); pose(t); let sub = -1;\n  if (SHOTS[part].man) for ("),
])
t = open(O + '/main.js').read(); a = t.index('async function bake()'); b = t.index('window.DUR = DUR;'); t = t[:a] + t[b:]
a = t.index('// the till screen in the picture'); b = t.index('const SUBS = '); t = t[:a] + t[b:]
a = t.index('if (HOLES) pass('); b = t.index('window.READY = true;'); t = t[:a] + "window.CUT = CUT; window.TILL = (t = 0) => letters(shotAt(t), t);      // the boxes of the letters on the monitor in px of the frame, for the check\nconst plates = await loadPlates({ qm, exp: EXP });\nif (HOLES) pass(qm('void main(){ gl_FragColor = vec4(2.2, 0., 2.2, 1.); }', {}), far);      // the test for holes: the shop is magenta\n" + t[b:]
open(O + '/main.js', 'w').write(t)
edit('shaders.js', [("vec3(.80, .785, .75) * (.97", "vec3(.96, .95, .92) * (.97"), ("wrap = vec3(.22); kd = vec3(18.); bias = .012;", "wrap = vec3(.38); kd = vec3(18.); bias = .012;"), ("uniform sampler2D uTex, uBl; uniform float uExp, uT; uniform vec2 uAir;", "uniform sampler2D uTex, uBl; uniform float uExp, uT, uVig; uniform vec2 uAir;"), ("c += (h12(gl_FragCoord.xy) - .5) / 255.;", "c += (h12(gl_FragCoord.xy + floor(uT * 24. + .5) * vec2(17., 41.)) + h12(gl_FragCoord.yx * 1.7 + 3. + floor(uT * 24. + .5) * vec2(29., 13.)) - 1.) * 3.2 / 255.;"), ("c *= 1. - .46 * smoothstep(.28, .9, length(v) * 1.15);", "c *= 1. - uVig * smoothstep(.28, .9, length(v) * 1.15);")])
edit('light.js', [("return n ? q.map((v, j) => n[j] ?? v) : q; });", "return n ? q.map((v, j) => n[j] ?? v) : q; }); LO.push(...(set?.more ?? []));")])
print('page', O)
