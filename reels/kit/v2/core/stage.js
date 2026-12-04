// The stage of a kit Reel (v2): renderer with the post pass and depth of field, light, wood desk, pad, camera with blended dollies, frame loop and TEXTRECTS.
// MESA = reelPR2 labrig/mesa.html (every "MESA line N" below is a line of that file). The frame at time t depends only on t.
import * as THREE from 'three';
import { installSeededRandom } from './rng.js';
import { clamp, sm, eo, lerp, makeCues } from './timing.js';
import { env, TEXT_OFF, rr, papMat, plain } from './text.js';
import { createShadows } from './shadow.js';

const KIT_VER = 'v2', TEX = '/kit/assets/textures/t1/';
const FONT_LOADS = ['700 100px P', '500 100px NR', 'italic 400 60px NR', '400 30px HG', '600 30px HG', '700 30px HG'];
const D0 = 18.3, DEG = Math.PI / 180;
// named stations (kit-plan 1.2 and addendum v1.1 section C): target on the desk plane, distance as a factor of D0, tilt from the vertical in degrees
const BASE_SHOT = { tx: 0, tz: 0, dist: 1, tilt: 8 };
export const SHOTS = {
  base: BASE_SHOT, phone: BASE_SHOT,
  desk: { tx: 0, tz: 0, dist: 1.45, tilt: 8 },
  laptop: { tx: 5.60, tz: -7.996, dist: 2, tilt: 24 },
  note: { tx: 5.60, tz: .30, dist: 1, tilt: 8 },
};

export function rrShape(w, h, rad) {
  const p = new THREE.Shape(), x = -w / 2, y = -h / 2;
  p.moveTo(x + rad, y); p.lineTo(x + w - rad, y); p.absarc(x + w - rad, y + rad, rad, -Math.PI / 2, 0, false); p.lineTo(x + w, y + h - rad); p.absarc(x + w - rad, y + h - rad, rad, 0, Math.PI / 2, false);
  p.lineTo(x + rad, y + h); p.absarc(x + rad, y + h - rad, rad, Math.PI / 2, Math.PI, false); p.lineTo(x, y + rad); p.absarc(x + rad, y + rad, rad, Math.PI, Math.PI * 1.5, false); return p;
}
// sheet: a printed rectangle lying in XZ, +y up, canvas top at -z. region = part of the canvas it shows [u0,v0,u1,v1] (v from the canvas top).
// userData.tm lets TEXTRECTS project the text boxes of the canvas through the real surface.
export function sheet(tex, w, d, { region = [0, 0, 1, 1], seg = [1, 1], disp = null, parent = null, mat = null, cast = false } = {}) {
  const g = new THREE.PlaneGeometry(w, d, seg[0], seg[1]); g.rotateX(-Math.PI / 2); const P = g.attributes.position, UV = g.attributes.uv, S = [], [u0, v0, u1, v1] = region;
  for (let i = 0; i < P.count; i++) { const sx = P.getX(i) / w + .5, tz = P.getZ(i) / d + .5; S.push([sx, tz]); UV.setXY(i, u0 + (u1 - u0) * sx, 1 - (v0 + (v1 - v0) * tz)) }
  const m = new THREE.Mesh(g, mat || papMat(tex, w, d, {}, u1 - u0, v1 - v0)); m.receiveShadow = true; m.castShadow = cast;
  m.userData.tm = { c: tex.image, region, fn: disp || (() => 0), surf(sx, tz) { return [(sx - .5) * w, this.fn(sx, tz), (tz - .5) * d] } };
  m.userData.bend = fn => { m.userData.tm.fn = fn; for (let i = 0; i < P.count; i++) P.setY(i, fn(S[i][0], S[i][1])); P.needsUpdate = true; g.computeVertexNormals() };
  if (disp) m.userData.bend(disp); if (parent) parent.add(m); return m;
}
// a flat printed face cut to a shape (bounding box w x d), lying in XZ
export function face(shape, w, d, tex, mat) {
  const g = new THREE.ShapeGeometry(shape, 32), P = g.attributes.position, UV = g.attributes.uv; for (let i = 0; i < P.count; i++) UV.setXY(i, P.getX(i) / w + .5, P.getY(i) / d + .5); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat || papMat(tex, w, d)); m.receiveShadow = true; m.userData.tm = { c: tex.image, region: [0, 0, 1, 1], surf: (sx, tz) => [(sx - .5) * w, 0, (tz - .5) * d] }; return m;
}
// a thin card: an extruded shape (its thickness shows a lit edge) with a printed face on top; origin at the centre of its base
export function card(shape, w, d, th, tex, { side = '#d9dce2', under = null, parent = null, rough = .9, nrm = .55 } = {}) {
  const G = new THREE.Group();
  const g = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: 32 }); g.rotateX(-Math.PI / 2);
  const b = new THREE.Mesh(g, [plain(under || side, { roughness: rough }), plain(side, { roughness: rough })]); b.castShadow = true; b.receiveShadow = true; G.add(b);
  const f = face(shape, w, d, tex, papMat(tex, w, d, { roughness: rough, normalScale: new THREE.Vector2(nrm, nrm) })); f.position.y = th + .0006; G.add(f); G.userData.face = f; if (parent) parent.add(G); return G;
}

// createStage options (v2): mat = pad rectangle; pad = {color, specular}; wood = {repeat}; lens = default vertical field of view in degrees (20);
// keyGain and keyAngle scale the key spot (v1: 1 and .27); dof = {aper, maxC, band} defaults of the depth of field (60, 16, .6).
export async function createStage({ canvas = '#c', cues = null, cuesUrl = 'cues_mesa.json', mat = { x0: -4, x1: 12, z0: -18, z1: 6 }, pad = {}, wood: woodOpt = {}, lens = 20, keyGain = 1, keyAngle = .27, dof: dofOpt = {} } = {}) {
  installSeededRandom();
  const Q = new URLSearchParams(location.search), W = 1080, H = 1920;
  await Promise.all(FONT_LOADS.map(f => document.fonts.load(f)));
  const CUES = makeCues(cues || await (await fetch(Q.get('cues') || cuesUrl)).json());
  const SS = Math.max(1, Math.min(3, Math.round(+(Q.get('ss') || 2)))), MS = Math.max(0, Math.min(8, Math.round(+(Q.get('ms') ?? 4))));

  // ---------- renderer: the scene is drawn linear into a supersampled float target, then one pass filters it down, tone maps and writes sRGB (MESA lines 80 to 105)
  const r = new THREE.WebGLRenderer({ canvas: typeof canvas === 'string' ? document.querySelector(canvas) : canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
  const ANISO = r.capabilities.getMaxAnisotropy(); env.aniso = ANISO;
  const RT = new THREE.WebGLRenderTarget(W * SS, H * SS, { samples: MS, type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true });
  const DOF = { aper: dofOpt.aper ?? 60, maxC: dofOpt.maxC ?? 16, band: dofOpt.band ?? .6 }, DOFON = Q.get('dof') !== '0';
  // depth pre-pass target: the view depth of the nearest surface in the red channel, 1080 x 1920, no multisampling (a function of the frame time only)
  const ZT = new THREE.WebGLRenderTarget(W, H, { samples: 0, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true });
  const depthMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending, depthTest: true, depthWrite: true,
    vertexShader: 'varying float vZ;void main(){\n#include <begin_vertex>\n#include <project_vertex>\nvZ=-mvPosition.z;}', fragmentShader: 'precision highp float;varying float vZ;void main(){gl_FragColor=vec4(vZ,0.,0.,1.);}' });
  const post = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tD: { value: RT.texture }, tZ: { value: ZT.texture }, ow: { value: new THREE.Vector2(1 / W, 1 / H) }, zf: { value: 12 }, aper: { value: 0 }, band: { value: .6 }, maxC: { value: DOF.maxC }, dofOn: { value: 0 }, px: { value: new THREE.Vector2(1 / (W * SS), 1 / (H * SS)) }, expo: { value: 1 }, vig: { value: .36 }, grain: { value: .006 }, glow: { value: +(Q.get('glow') || .03) }, seed: { value: 0 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;
#define SS ${SS}
uniform sampler2D tD,tZ;uniform vec2 px,ow;uniform float expo,vig,grain,glow,seed,zf,aper,band,maxC,dofOn;varying vec2 vUv;
// circle of confusion in output pixels from the view depth z (0 = nothing drawn there = far); everything within band units of the focus depth stays sharp
float coc(float z){if(z<=0.)z=100.;return min(maxC,aper*max(0.,abs(z-zf)-band)/z);}
// soft shoulder above 0.76, linear below, no toe: dark mat detail and brand colours pass unchanged
vec3 curve(vec3 c){float p=max(c.r,max(c.g,c.b));const float s=.76;if(p<s)return c;float d=1.-s;float np=1.-d*d/(p+d-s);c*=np/p;float g=1.-1./(.15*(p-np)+1.);return mix(c,vec3(np),g);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=vec3(0.);
 float k0=0.;if(dofOn>.5)k0=coc(texture2D(tZ,vUv).r);
 if(k0<.5){
 for(int j=0;j<SS;j++)for(int i=0;i<SS;i++)c+=textureLod(tD,vUv+(vec2(float(i),float(j))-.5*float(SS-1))*px,0.).rgb;
 c/=float(SS*SS);
 }else{
 // 16 taps on a golden-angle disc of radius k0; a tap that is sharper than its distance weighs less, so a sharp object does not smear into the blur beside it
 float rot=hash(gl_FragCoord.xy)*6.2831853,lod=log2(max(1.,k0*float(SS)*.35)),ws=0.;
 for(int i=0;i<16;i++){float fi=float(i)+.5,rd=sqrt(fi/16.)*k0,an=fi*2.39996323+rot;vec2 uv=vUv+vec2(cos(an),sin(an))*rd*ow;
  float w=clamp(coc(texture2D(tZ,uv).r)/max(rd,.5),.02,1.);c+=w*textureLod(tD,uv,lod).rgb;ws+=w;}
 c/=max(ws,.001);}
 // veiling glare: a wide, faint glow around the bright objects, from the low mip levels of the frame
 c+=glow*(.3*textureLod(tD,vUv,4.5).rgb+.35*textureLod(tD,vUv,5.5).rgb+.35*textureLod(tD,vUv,6.7).rgb);
 vec2 q=(vUv-.5)*vec2(.5625,1.)*2.;float rr=length(q);c*=1.-vig*smoothstep(.45,1.25,rr);
 c=curve(max(c,0.)*expo);
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
 float n=hash(gl_FragCoord.xy+seed*17.)+hash(gl_FragCoord.yx+seed*29.+7.)-1.;
 gl_FragColor=vec4(c+n*grain,1.);}` });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); q.frustumCulled = false; postScene.add(q) }

  // ---------- the ten maps of assets/textures/t1
  const TL = new THREE.TextureLoader();
  const [tMatA, tMatN, tMatR, tPapA, tPapN, tWear, tWoodA, tWoodN, tWoodR, tAluN] = await Promise.all(['mat_albedo.jpg', 'mat_normal.png', 'mat_rough.png', 'paper_albedo.jpg', 'paper_normal.png', 'mat_wear.png', 'wood_albedo.jpg', 'wood_normal.png', 'wood_rough.png', 'alu_normal.png'].map(f => TL.loadAsync(TEX + f)));
  for (const t of [tMatA, tMatN, tMatR, tPapN, tWoodA, tWoodN, tWoodR, tAluN]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO }
  tMatA.colorSpace = THREE.SRGBColorSpace; tWear.colorSpace = THREE.SRGBColorSpace; tWoodA.colorSpace = THREE.SRGBColorSpace; tWear.anisotropy = ANISO;
  env.papA = tPapA; env.papN = tPapN;

  // ---------- scene and image-based light (MESA lines 113 to 123, unchanged): a small studio, dark room, one large soft box on the key side, a cool fill, a dim strip overhead
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050608);
  {
    const e = new THREE.Scene();
    e.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(.035, .038, .045), side: THREE.BackSide })));
    const panel = (w, h, p, col, tex) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, map: tex || null, side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); e.add(m) };
    const grad = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#000'); l.addColorStop(.4, '#fff'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, 8, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })();
    panel(20, 13, [-13, 13, -10], new THREE.Color(5.2, 4.9, 4.5));
    panel(12, 16, [20, 7, 4], new THREE.Color(.5, .6, .85));
    { const g = new THREE.Group(); g.position.set(-.6, 14.5, -2.1); g.rotation.y = .42; const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.56, 1.7).multiplyScalar(+(Q.get('glare') || 1.8)), map: grad, side: THREE.DoubleSide }));
      m.rotation.x = Math.PI / 2; m.position.z = -4; g.add(m); e.add(g) }
    const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(e, 0.02).texture; scene.environmentIntensity = 1;
  }

  // ---------- camera (v2): a pose is {tx, tz, ty, R, tilt, yaw, fov}; the camera stands at target + R x (sin tilt sin yaw, cos tilt, sin tilt cos yaw) and looks at the target (a v1 shot {tx, tz, dist, tilt} still works: R = dist x D0)
  const cam = new THREE.PerspectiveCamera(lens, W / H, 4, 90);
  const gcam = new THREE.PerspectiveCamera(lens, W / H, 4, 90);
  const toPose = s => ({ tx: s.tx, tz: s.tz, ty: s.ty ?? 0, R: s.R ?? s.dist * D0, tilt: s.tilt, yaw: s.yaw ?? 0, fov: s.fov ?? lens });
  function setPose(c, p) {
    const T = p.tilt * DEG, Y = p.yaw * DEG, sT = Math.sin(T);
    c.position.set(p.tx + p.R * sT * Math.sin(Y), p.ty + p.R * Math.cos(T), p.tz + p.R * sT * Math.cos(Y));
    if (c.fov !== p.fov) { c.fov = p.fov; c.updateProjectionMatrix() }
    c.lookAt(p.tx, p.ty, p.tz); c.updateMatrixWorld(true);
  }
  const placeCam = (c, tx, tz, dist, tilt) => setPose(c, toPose({ tx, tz, dist, tilt }));
  placeCam(cam, 0, 0, 1, 8);
  // G(px,py,h,station): the point of the plane y = h under frame pixel (px,py) seen from that station (no drift); the layout is written in frame pixels. Build time only.
  function G(px, py, h = 0, station = 'base') { const st = SHOTS[station]; if (!st) throw new Error('unknown station ' + station); placeCam(gcam, st.tx, st.tz, st.dist, st.tilt); const v = new THREE.Vector3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(gcam).sub(gcam.position).normalize(), k = (h - gcam.position.y) / v.y; return new THREE.Vector3(gcam.position.x + v.x * k, h, gcam.position.z + v.z * k) }

  // ---------- light: hemisphere and key spot (MESA lines 130 to 134); the key rig follows and scales with the shot
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x0c0d10, .22));
  const key = new THREE.SpotLight(0xfff5e8, 3.6 * keyGain, 0, keyAngle, 1, 0); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 2.5; key.shadow.bias = -.00012;
  const KEYOFF = [-6.05, 13, -7.15];
  function rig(tx, tz, k) {
    key.target.position.set(tx - .15 * k, 0, tz - .45 * k); key.position.set(key.target.position.x + KEYOFF[0] * k, KEYOFF[1] * k, key.target.position.z + KEYOFF[2] * k);
    key.shadow.camera.near = 9 * k; key.shadow.camera.far = 24 * k; key.shadow.normalBias = .003 * k; key.shadow.camera.updateProjectionMatrix(); key.target.updateMatrixWorld(); key.updateMatrixWorld();
  }
  rig(0, 0, 1);
  // horizontal shadow travel per unit of height (used by the contact shadows), computed once with k = 1
  const LDIR = (() => { const d = key.target.position.clone().sub(key.position); return [-d.x / d.y, -d.z / d.y] })();
  const shadows = createShadows(scene, LDIR);

  const MX = (mat.x0 + mat.x1) / 2, MZ = (mat.z0 + mat.z1) / 2;   // centre of the mat
  // ---------- desk: walnut wood under the mat (kit-plan 1.4). Its planks run left to right (grain along world x).
  const woodMat = new THREE.MeshStandardMaterial({ color: Q.get('woodc') || '#ffffff', map: tWoodA, normalMap: tWoodN, normalScale: new THREE.Vector2(.6, .6), roughnessMap: tWoodR, roughness: 1, metalness: 0, envMapIntensity: +(Q.get('woode') || .6) });
  for (const t of [tWoodA, tWoodN, tWoodR]) t.repeat.set(woodOpt.repeat ?? 5, woodOpt.repeat ?? 5);
  tAluN.repeat.set(2, 2);
  const wood = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), woodMat); wood.rotation.x = -Math.PI / 2; wood.position.set(MX, -.02, MZ); wood.receiveShadow = true; scene.add(wood);

  // ---------- mat: one landscape leather mat for every object, 0.02 thick, with a stitched seam and a faint wear layer (MESA lines 189 to 203; addendum v1.1 section A)
  const MW = mat.x1 - mat.x0, MD = mat.z1 - mat.z0, MTILE = 2.3, matAnchor = new THREE.Group(); matAnchor.position.set(MX, 0, MZ); scene.add(matAnchor);
  {
    for (const t of [tMatA, tMatN, tMatR]) t.repeat.set(MW / MTILE, MD / MTILE);
    const g = new THREE.ShapeGeometry(rrShape(MW, MD, .22), 24), P = g.attributes.position, UV = g.attributes.uv; for (let i = 0; i < P.count; i++) UV.setXY(i, P.getX(i) / MW + .5, P.getY(i) / MD + .5); g.rotateX(-Math.PI / 2);
    const matMesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: Q.get('matc') || pad.color || '#06070a', map: tMatA, normalMap: tMatN, normalScale: new THREE.Vector2(1, 1), roughnessMap: tMatR, roughness: 1, specularIntensity: +(Q.get('mats') || pad.specular || .13), specularColor: new THREE.Color(.82, .88, 1), envMapIntensity: +(Q.get('mate') || .5) }));
    matMesh.position.set(MX, 0, MZ); matMesh.receiveShadow = true; scene.add(matMesh);
    // the edge: the same rounded shape from y -0.02 to just under the leather
    const eg = new THREE.ExtrudeGeometry(rrShape(MW, MD, .22), { depth: .0196, bevelEnabled: false, curveSegments: 24 }); eg.rotateX(-Math.PI / 2); eg.translate(0, -.02, 0);
    const edge = new THREE.Mesh(eg, plain('#050608', { roughness: .8 })); edge.position.set(MX, 0, MZ); edge.receiveShadow = true; edge.castShadow = true; scene.add(edge);
    shadows.contact(matAnchor, MW, MD, .22, { y: -.0195, th: .02, blur: [.12, .03], alpha: [.5, .7], K: 50 });
    // wear: one plane over the whole mat, mirrored so the tiles do not show a seam
    tWear.wrapS = tWear.wrapT = THREE.MirroredRepeatWrapping; tWear.repeat.set(MW / 3.84, MD / 6.74);
    const wg = new THREE.PlaneGeometry(MW, MD); wg.rotateX(-Math.PI / 2); const wear = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tWear, transparent: true, depthWrite: false, roughness: .85, opacity: +(Q.get('wear') || .16) })); wear.position.set(MX, .0008, MZ); wear.receiveShadow = true; scene.add(wear);
    // seam: a pressed line and one capsule per stitch
    const IN = .17, sw = MW - 2 * IN, sd = MD - 2 * IN, line = rrShape(sw + .03, sd + .03, .15); line.holes.push(rrShape(sw - .03, sd - .03, .13));
    const lg = new THREE.ShapeGeometry(line, 24); lg.rotateX(-Math.PI / 2); const seam = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .5, depthWrite: false, toneMapped: false })); seam.position.set(MX, .0012, MZ); scene.add(seam);
    const pts = rrShape(sw, sd, .14).getSpacedPoints(Math.round(2 * (sw + sd) / .105)), cg = new THREE.CapsuleGeometry(.0125, .058, 3, 8); cg.rotateZ(Math.PI / 2);
    const st = new THREE.InstancedMesh(cg, plain(Q.get('stc') || '#3a3f4a', { roughness: .6 }), pts.length - 1), d = new THREE.Object3D();
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; d.position.set(MX + (a.x + b.x) / 2, .006, MZ - (a.y + b.y) / 2); d.rotation.set(0, Math.atan2(b.y - a.y, b.x - a.x), 0); d.updateMatrix(); st.setMatrixAt(i, d.matrix) }
    st.castShadow = true; st.receiveShadow = true; scene.add(st);
  }

  // ---------- camera keys (v2). camKey(t, shot, {tr, cut, ease}): the camera reaches `shot` at t after tr seconds (at most 2.0 s); every pose field is blended with one easing.
  // camTravel: the two channels (pan tx; crane tz, R, tilt, ty, yaw, fov) with their own windows, as v1. creep: an offset on top of the keys. focusKey: the point the depth of field keeps sharp.
  const KEYS = [], PUSHES = [], CREEPS = [], FOCUS = [], MAX_MOVE = 2.0; let NOW = 0, FRAME_NO = 0;
  const shot = (tx, tz, R, tilt, o = {}) => ({ tx, tz, R, tilt, ty: 0, yaw: 0, fov: lens, ...o });
  function camKey(t, shot, { tr = .8, cut = false, dx = 0, dz = 0, ease = 'sm' } = {}) {
    const s0 = typeof shot === 'string' ? SHOTS[shot] : shot, name = typeof shot === 'string' ? shot : (shot.name || 'custom');
    if (!s0) throw new Error('unknown shot ' + shot);
    const prev = KEYS[KEYS.length - 1], d = cut ? 0 : tr, s = toPose(s0); s.tx += dx; s.tz += dz;
    if (d > MAX_MOVE + 1e-9) throw new Error('a camera move lasts at most ' + MAX_MOVE + ' s (t=' + t + ', tr=' + tr + ')');
    if (prev && t < prev.t) throw new Error('camera keys must be added in time order (t=' + t + ')');
    KEYS.push({ t, name, ease, s, a: null, pan: [t - d, d], crane: [t - d, d], travel: false, start: t - d, d });
  }
  // from = a station name (the travel starts exactly there) or 'current' (it starts where the previous key ends)
  function camTravel({ from = 'current', to, t0, d, craneT0 = t0, craneD = d, panEase = 'sm' }) {
    if (Math.max(t0 + d, craneT0 + craneD) - Math.min(t0, craneT0) > MAX_MOVE + 1e-9) throw new Error('a camera move lasts at most ' + MAX_MOVE + ' s (t0=' + t0 + ')');
    const e = typeof to === 'string' ? SHOTS[to] : to; if (!e) throw new Error('unknown station ' + to);
    const a = from === 'current' ? null : toPose(typeof from === 'string' ? SHOTS[from] : from);
    const prev = KEYS[KEYS.length - 1]; if (prev && t0 < prev.t - 1e-9 && craneT0 < prev.t - 1e-9) throw new Error('camera keys must be added in time order (t0=' + t0 + ')');
    const t1 = Math.max(t0 + d, craneT0 + craneD), st = Math.min(t0, craneT0);
    KEYS.push({ t: t1, name: typeof to === 'string' ? to : (to.name || 'custom'), ease: 'sm', s: toPose(e), a, pan: [t0, d], crane: [craneT0, craneD], panEase, travel: true, start: st, d: t1 - st });
  }
  // creep(t0, t1, {dR, dyaw, dtx, dtz}): 0 at t0, the values at t1 (linear), held after t1 and faded to 0 over the next keyed move (times 1 - k, k its eased progress); a pure function of t
  function creep(t0, t1, { dR = 0, dyaw = 0, dtx = 0, dtz = 0 } = {}) {
    if (!(t1 > t0)) throw new Error('creep needs t1 > t0'); CREEPS.push({ t0, t1, dR, dyaw, dtx, dtz });
  }
  // focusKey(t, point, {tr, aper, band}): the focus point (world [x, y, z]) is blended from the previous key over tr seconds ending at t
  function focusKey(t, point, { tr = .8, aper = DOF.aper, band = DOF.band } = {}) {
    const prev = FOCUS[FOCUS.length - 1]; if (prev && t < prev.t) throw new Error('focus keys must be added in time order (t=' + t + ')');
    if (!Array.isArray(point) || point.length !== 3) throw new Error('focusKey point is [x, y, z]');
    FOCUS.push({ t, p: point.slice(), tr, aper, band, start: t - tr });
  }
  const chan = (c, t, ease) => { const x = c[1] > 0 ? clamp((t - c[0]) / c[1]) : (t >= c[0] ? 1 : 0); return ease === 'eo' ? eo(x) : sm(x) };
  function stateAt(t) {
    if (!KEYS.length) return toPose({ tx: 0, tz: 0, dist: 1, tilt: 8 });
    let i = -1; while (i < KEYS.length - 1 && t >= KEYS[i + 1].start) i++;
    if (i < 0) return { ...KEYS[0].s };
    const b = KEYS[i], a = b.a || (i ? KEYS[i - 1].s : b.s), kp = chan(b.pan, t, b.panEase || b.ease), kc = chan(b.crane, t, b.ease);
    return { tx: lerp(a.tx, b.s.tx, kp), tz: lerp(a.tz, b.s.tz, kc), ty: lerp(a.ty, b.s.ty, kc), R: lerp(a.R, b.s.R, kc), tilt: lerp(a.tilt, b.s.tilt, kc), yaw: lerp(a.yaw, b.s.yaw, kc), fov: lerp(a.fov, b.s.fov, kc) };
  }
  const EPS = 1e-9, inDolly = t => KEYS.some(k => k.d > 0 && t > k.start + EPS && t < k.t - EPS), inCreep = t => CREEPS.some(c => t > c.t0 + EPS && t < c.t1 - EPS);
  // opening push (MESA lines 377 to 383): zoom onto the frame pixel `to` ending at t0, hold, pull back from `out`
  function camPush({ t0, d = .55, to, zoom = 2, out = null, outD = .65 }) { PUSHES.push({ t0, d, T: G(to.px, to.py, 0, to.station || 'base'), zoom, out, outD }) }
  function closeOn(t, { px, py, scale, tr = .8, station = 'base' }) { const w = G(px, py, 0, station); camKey(t, { name: 'close', tx: w.x, tz: w.z, dist: 1 / scale, tilt: 8 }, { tr }) }
  const pushK = t => PUSHES.reduce((m, p) => Math.max(m, eo((t - (p.t0 - p.d)) / p.d) * (p.out === null ? 1 : 1 - sm((t - p.out) / p.outD))), 0);
  // the full pose of the frame at t: keys, pushes, creeps and the idle drift (a pure function of t and of the key lists)
  function poseAt(t) {
    const s = stateAt(t);
    for (const p of PUSHES) { const kp = eo((t - (p.t0 - p.d)) / p.d) * (p.out === null ? 1 : 1 - sm((t - p.out) / p.outD)); s.R /= Math.exp(Math.log(p.zoom) * kp); s.tx = lerp(s.tx, p.T.x, kp); s.tz = lerp(s.tz, p.T.z, kp) }
    for (const c of CREEPS) {
      const r = clamp((t - c.t0) / (c.t1 - c.t0)), nk = KEYS.find(k => k.start >= c.t1 - EPS), f = nk ? 1 - chan(nk.crane, t, nk.ease) : 1, w = r * f;
      s.R += c.dR * w; s.yaw += c.dyaw * w; s.tx += c.dtx * w; s.tz += c.dtz * w;
    }
    // idle drift (MESA line 383), never off
    s.tx += Math.sin(t * .33) * .012 * s.R / D0; s.tz += Math.cos(t * .27) * .008 * s.R / D0;
    return s;
  }
  function focusAt(t) {
    if (!FOCUS.length) return null;
    let i = -1; while (i < FOCUS.length - 1 && t >= FOCUS[i + 1].start) i++;
    if (i < 0) return { p: FOCUS[0].p, aper: FOCUS[0].aper, band: FOCUS[0].band };
    const b = FOCUS[i], a = i ? FOCUS[i - 1] : b, k = b.tr > 0 ? sm((t - b.start) / b.tr) : (t >= b.t ? 1 : 0);
    return { p: [lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k)], aper: lerp(a.aper, b.aper, k), band: lerp(a.band, b.band, k) };
  }
  const _fv = new THREE.Vector3();
  const viewDepth = (c, p) => -_fv.set(p[0], p[1], p[2]).applyMatrix4(c.matrixWorldInverse).z;
  const WOODHALF = 20;
  // true when the four frame-corner rays meet the plane y = 0 inside the wood rectangle: no desk edge, no horizon
  function deskOk(c) {
    const o = c.position, v = new THREE.Vector3();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(x, y, .5).unproject(c).sub(o).normalize(); if (v.y > -1e-6) return false;
      const k = -o.y / v.y, hx = o.x + v.x * k, hz = o.z + v.z * k;
      if (Math.abs(hx - MX) > WOODHALF || Math.abs(hz - MZ) > WOODHALF) return false;
    }
    return true;
  }
  function camState(t = NOW) {
    const p = poseAt(t); setPose(gcam, p); const f = focusAt(t);
    const focus = f ? { x: f.p[0], y: f.p[1], z: f.p[2], zf: viewDepth(gcam, f.p), aper: f.aper, band: f.band } : { x: 0, y: 0, z: 0, zf: 0, aper: 0, band: 0 };
    return { tx: p.tx, tz: p.tz, ty: p.ty, R: p.R, dist: p.R / D0, tilt: p.tilt, yaw: p.yaw, fov: p.fov, dolly: inDolly(t), creep: inCreep(t), crane: false, focus, desk_ok: deskOk(gcam) };
  }
  function camAt(t) { const p = poseAt(t); setPose(cam, p); rig(p.tx, p.tz, p.R / D0) }

  // ---------- components, projection, TEXTRECTS
  const components = {};
  function register(comp) { if (components[comp.name]) throw new Error('component name used twice: ' + comp.name); components[comp.name] = comp; comp.group.userData.comp = comp.name; return comp }
  const _p = new THREE.Vector3();
  const project = v => { _p.copy(v).project(cam); return [(_p.x + 1) / 2 * W, (1 - _p.y) / 2 * H] };
  // projected bounding box of a component (all its visible meshes), frame pixels
  function bboxOf(name) {
    const c = components[name]; if (!c) throw new Error('no component ' + name); scene.updateMatrixWorld(true);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const bb = new THREE.Box3(), v = new THREE.Vector3();
    c.group.traverse(m => { if (!m.isMesh) return; for (let e = m; e; e = e.parent) if (!e.visible) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bb.copy(m.geometry.boundingBox);
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m.matrixWorld); const [x, y] = project(v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } });
    return x0 > x1 ? null : { x0, y0, x1, y1 };
  }
  // every text box of the current frame in page pixels: DOM lines (from the overlays) and text printed on 3D surfaces that face the camera
  function textRects() {
    const dom = stage.overlay ? stage.overlay.rects() : { list: [], endOn: false }, out = dom.list.slice();
    if (!dom.endOn) {
      const v = new THREE.Vector3(), nrm = new THREE.Vector3(), ctr = new THREE.Vector3();
      scene.traverse(m => {
        const tm = m.userData.tm; if (!m.isMesh || !tm || !tm.c.__boxes || !tm.c.__boxes.length) return;
        for (let e = m; e; e = e.parent) if (!e.visible) return;
        if (tm.active && !tm.active()) return;
        nrm.set(0, 1, 0).transformDirection(m.matrixWorld); m.getWorldPosition(ctr); if (nrm.dot(v.copy(cam.position).sub(ctr)) <= 0) return;
        let comp = 'scene'; for (let e = m; e; e = e.parent) if (e.userData.comp) { comp = e.userData.comp; break }
        const c = tm.c, [u0, v0, u1, v1] = tm.region;
        const P = (ux, uy) => { const p = tm.surf(clamp((ux / c.width - u0) / (u1 - u0)), clamp((uy / c.height - v0) / (v1 - v0))); v.set(p[0], p[1], p[2]); m.localToWorld(v); v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] };
        for (const b of c.__boxes) {
          const mu = (b[0] + b[2]) / 2 / c.width, mv = (b[1] + b[3]) / 2 / c.height; if (mu < u0 || mu > u1 || mv < v0 || mv > v1) continue;
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          for (const [px, py] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]]) { const [sx, sy] = P(px, py); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy) }
          if (x1 < 0 || x0 > W || y1 < 0 || y0 > H) continue;
          const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, a = P(cx, cy), d = P(cx, cy + (cy + 10 <= c.height ? 10 : -10)), px = b[5] * Math.hypot(a[0] - d[0], a[1] - d[1]) / 10;
          out.push({ src: '3d', comp, text: String(b[4]).slice(0, 40), x0: Math.max(0, x0), y0: Math.max(0, y0), x1: Math.min(W, x1), y1: Math.min(H, y1), px });
        }
      });
    }
    return TEXT_OFF ? out.map(o => ({ ...o, off: true })) : out;
  }

  // ---------- the frame: the page poses the components with fn(t); then camera, light rig, shadows, render, overlays
  function frame(t, fn) {
    NOW = t; FRAME_NO++;
    if (fn) fn(t);
    camAt(t); shadows.update();
    if (!window.NO_RENDER) {
      const u = post.uniforms, f = DOFON ? focusAt(t) : null;
      u.seed.value = Math.round(t * 24) % 977; u.dofOn.value = f ? 1 : 0;
      if (f) {   // depth pre-pass: the view depth of every surface into ZT (no shadow update, no background), then the focus depth is read in the same view
        u.zf.value = viewDepth(cam, f.p); u.aper.value = f.aper; u.band.value = f.band;
        const bg = scene.background; scene.background = null; scene.overrideMaterial = depthMat; r.shadowMap.autoUpdate = false;
        r.setRenderTarget(ZT); r.render(scene, cam);
        scene.overrideMaterial = null; scene.background = bg; r.shadowMap.autoUpdate = true;
      }
      r.setRenderTarget(RT); r.render(scene, cam); r.setRenderTarget(null); r.render(postScene, postCam);
    } else scene.updateMatrixWorld(true);
    if (stage.overlay) stage.overlay.update(t);
    return true;
  }

  // ---------- lights and depth-of-field info
  // stage.lights.key = the v1 spot; addSpot adds a spot without shadow (the lamp, a kicker); gobo(bars) puts a blurred window of `bars` bars on the key as its map
  const lights = {
    key,
    addSpot({ pos, target, color = '#ffffff', intensity = 1, angle = .5, penumbra = .8 }) {
      const sp = new THREE.SpotLight(color, intensity, 0, angle, penumbra, 0); sp.position.set(...pos); sp.target.position.set(...target); scene.add(sp, sp.target); return sp;
    },
    gobo(bars = 5) {
      const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, 512, 512);
      g.save(); g.translate(256, 256); g.rotate(-.5); g.translate(-256, -256); g.filter = 'blur(14px)'; g.fillStyle = '#ffffff';
      for (let i = 0; i < bars; i++) g.fillRect(-100 + i * 150, -200, 78, 900); g.restore();
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; key.map = tex; return tex;
    },
  };
  const DOFINFO = { mode: DOFON ? 'depth' : 'off', aper: DOF.aper, maxC: DOF.maxC, band: DOF.band };
  window.DOFINFO = DOFINFO;

  const stage = {
    W, H, scene, cam, cues: CUES, THREE, G, SHOTS, D0, renderer: r, aniso: ANISO, components, register, project, bboxOf,
    camKey, camTravel, camPush, closeOn, pushK, shot, creep, focusKey, lights, dofInfo: DOFINFO, frame, textRects, matAnchor, overlay: null, version: KIT_VER, query: Q,
    sheet: (tex, w, d, o = {}) => sheet(tex, w, d, { parent: scene, ...o }),
    face, card: (shape, w, d, th, tex, o = {}) => card(shape, w, d, th, tex, { parent: scene, ...o }), rrShape,
    contact: shadows.contact, camState, get frameNo() { return FRAME_NO },
    // world position of a component home: {x, z} or {px, py, station}, at height h
    at: (home, h = 0) => home.x !== undefined ? new THREE.Vector3(home.x, h, home.z) : G(home.px, home.py, h, home.station || 'base'),
    info() { const gl = r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return { ss: SS, ms: MS, aniso: ANISO, kit: KIT_VER, renderer: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) } },
    // aluminium (kit-plan 1.4): color #BFC3C9 times `mult`; the normal map tile is 0.5 units (extruded geometry has world-size UVs)
    alu(mult = 1, { rough = null } = {}) { return new THREE.MeshStandardMaterial({ color: new THREE.Color(Q.get('alum') || '#BFC3C9').multiplyScalar(mult), metalness: .6, roughness: rough ?? +(Q.get('alur') || .48), normalMap: tAluN, normalScale: new THREE.Vector2(.15, .15), envMapIntensity: .9 }) },
  };
  return stage;
}
