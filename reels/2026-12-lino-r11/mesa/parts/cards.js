// Small paper cards, all of one size, one word on each. A card is a stiff leaf with a light bend along its width: two layers give it a visible edge.
// cards: [{ name, text }]. pose: (t, i) => ({ x, y, z, yaw, tip, roll, bend }): centre in cm, angles in radians, bend in cm of rise at the ends.
import * as THREE from 'three';
import { fnum } from 'kit3/core/timing.js';
import { canvas, ctex, fibres, speck, fitSize } from 'kit3/core/print.js';

const S = 170, THICK = .055;

export function cards({ name = 'cards', cards: list, size = [8, 4.6], pose, fontSize = 1.5, stretch = 1.15, paper = '#f4ecdb', ink = '#1d130d', frame = '#4a3526', seed = 61 }) {
  const N = list.length, [w, l] = size, hw = w / 2, hl = l / 2, layout = [];
  const axes = b => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(b.tip, b.yaw, b.roll, 'YXZ'));
  function print() {   // one picture, a card under the other
    const W = Math.round(w * S), H = Math.round(l * S), [c, g] = canvas(W, H * N);
    g.fillStyle = paper; g.fillRect(0, 0, W, H * N); fibres(g, W, H * N, seed, 3400, 42, .15); speck(g, W, H * N, seed + 1, 8);
    const width = (f, s) => { g.font = `700 ${f}px HG`; return g.measureText(s).width; };
    const f = Math.min(...list.map(q => fitSize(v => width(v, q.text), fontSize * S, W - 1.1 * S, `card "${q.text}"`)));      // equal rank: one size for all
    list.forEach((q, i) => {
      const y0 = i * H, m0 = .24 * S, m1 = .33 * S; g.strokeStyle = frame; g.lineWidth = 4.5; g.strokeRect(m0, y0 + m0, W - 2 * m0, H - 2 * m0); g.lineWidth = 1.8; g.strokeRect(m1, y0 + m1, W - 2 * m1, H - 2 * m1);
      g.font = `700 ${f}px HG`; const m = g.measureText(q.text), cap = g.measureText('H').actualBoundingBoxAscent * stretch, xh = g.measureText('x').actualBoundingBoxAscent * stretch, base = H / 2 + (cap * .55 + xh * .45) / 2;
      g.save(); g.translate(0, y0 + base); g.scale(1, stretch); g.fillStyle = ink; g.textAlign = 'center'; g.fillText(q.text, W / 2, 0); g.restore();
      layout[i] = { name: `${name}.${q.name}`, x0: (W - m.width) / 2 / S - hw, x1: (W + m.width) / 2 / S - hw, z0: (base - m.actualBoundingBoxAscent * stretch) / S - hl, z1: (base + m.actualBoundingBoxDescent * stretch) / S - hl, base: base / S - hl, cap: cap / S };
    });
    return ctex(c);
  }
  const u3 = () => list.map(() => new THREE.Vector3());
  return {
    kind: 'cards', name, layout,
    async init() {
      const nm = await new THREE.TextureLoader().loadAsync('/assets/textures/t1/paper_normal.png'); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.colorSpace = THREE.NoColorSpace;
      return { tCards: print(), tCardN: nm, cdP: u3(), cdX: u3(), cdY: u3(), cdZ: u3(), cdB: list.map(() => 0) };
    },
    sample(t, u) { list.forEach((_, i) => { const b = pose(t, i); axes(b).extractBasis(u.cdX.value[i], u.cdY.value[i], u.cdZ.value[i]); u.cdP.value[i].set(b.x, b.y, b.z); u.cdB.value[i] = b.bend / (hw * hw); }); },
    boxes(t, project) {
      return layout.map((q, i) => { const b = pose(t, i), m = axes(b), at = (x, z) => project(new THREE.Vector3(x, b.bend * (x / hw) ** 2 + THICK, z).applyMatrix4(m).add(new THREE.Vector3(b.x, b.y, b.z))), p = [];
        for (let k = 0; k <= 8; k++) { const x = q.x0 + (q.x1 - q.x0) * k / 8; p.push(at(x, q.z0), at(x, q.z1)); }
        const xs = p.map(v => v[0]), ys = p.map(v => v[1]), cap = x => { const c = at(x, q.base), d = at(x, q.base - q.cap); return Math.hypot(c[0] - d[0], c[1] - d[1]); };
        return { name: q.name, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), capPx: Math.min(cap(q.x0), cap(q.x1)) }; });
    },
    glsl: () => ({
      kind: 'cards',
      decl: `uniform sampler2D tCards, tCardN; uniform vec3 cdP[${N}], cdX[${N}], cdY[${N}], cdZ[${N}]; uniform float cdB[${N}];\nconst vec2 CDH=vec2(${fnum(hw)},${fnum(hl)});\n`,
      funcs: `
// a leaf y = b x^2 + lift inside the rounded outline, in the frame of the card
bool cdLeaf(vec3 o,vec3 d,float b,float lift,float tmax,out float t){
  float A=b*d.x*d.x, B=2.*b*o.x*d.x-d.y, C=b*o.x*o.x+lift-o.y; float r[2];
  float D=B*B-4.*A*C; if(D<0.) return false; float q=-.5*(B+(B<0.?-1.:1.)*sqrt(D)); if(abs(q)<1e-9) return false;
  { float c=C/q, a=abs(A)<1e-12?c:q/A; r[0]=min(a,c); r[1]=max(a,c); }      // no straight-line shortcut for a small A: over 1 m it misses the leaf by more than the shadow offset
  for(int k=0;k<2;k++){ t=r[k]; if(t<1e-3||t>tmax) continue; vec2 p=abs(o.xz+t*d.xz)-CDH+.09; if(min(max(p.x,p.y),0.)+length(max(p,0.))<.09) return true; }
  return false;
}
bool cdHit(vec3 ro,vec3 rd,float tmax,bool all,out float t,out vec3 n,out int m,out vec2 uv){
  bool h=false; t=tmax; float a;
  for(int i=0;i<${N};i++){ vec3 o=ro-cdP[i]; o=vec3(dot(o,cdX[i]),dot(o,cdY[i]),dot(o,cdZ[i])); vec3 d=vec3(dot(rd,cdX[i]),dot(rd,cdY[i]),dot(rd,cdZ[i])); float b=cdB[i];
    for(int k=0;k<(all?4:1);k++) if(cdLeaf(o,d,b,k==0?${fnum(THICK)}:k==1?0.:k==2?${fnum(THICK * .66)}:${fnum(THICK * .33)},t,a)){ t=a; h=true; vec2 q=o.xz+a*d.xz; vec3 ln=normalize(vec3(-2.*b*q.x,1.,0.)); n=ln.x*cdX[i]+ln.y*cdY[i]+ln.z*cdZ[i];
      m=k==0&&dot(d,ln)<0.?21:22; uv=vec2(q.x/(2.*CDH.x)+.5,1.-(q.y/(2.*CDH.y)+.5+float(i))/${fnum(N)}); } }
  return h;
}
`,
      trace: { sheet: '  if(cdHit(ro,rd,h.t,true,t,n,m,uv)){h.t=t;h.n=n;h.m=m;h.uv=uv;}\n' },
      shadow: { sheet: '  if(cdHit(ro,rd,tm,false,t,n,m,uv)) return .04;\n' },
      shade: [
        { order: 2.1, code: `if(h.m==21){ vec3 c=textureLod(tCards,h.uv,.3).rgb; alb=c*c; trl=.07; vec3 pn=textureLod(tCardN,(h.uv-.5)*vec2(CDH.x,CDH.y*${fnum(N)})*.32+.37,0.).rgb*2.-1.; n=normalize(n+vec3(pn.x,0.,pn.y)*.13); rough=.55; coat=.3; }` },
        { order: 2.2, code: 'if(h.m==22){ alb=vec3(.74,.66,.52); trl=.05; coat=0.; }' },
      ],
    }),
  };
}
