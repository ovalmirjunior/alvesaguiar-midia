// Acrylic table stand with a printed card, 9 x 12.3 cm. The card faces +z.
import * as THREE from 'three';
import { fnum, fvec3, nums, upTo } from '../core/timing.js';
import { canvas, ctex, spaced, speck, fibres, fitSize, label } from '../core/print.js';

const S = 160, CW = 9, CH = 12.3;   // card: px per cm, size in cm

// lines: [{ name, text, size (px at 160 px/cm), y (baseline px), weight, family, spacing (px) }]
// accent: { y, w, h, color } or null. pos: [x, z] of the stand centre in cm.
export function stand({ name = 'card', lines = [], accent = { y: 842, w: 300, h: 9, color: '#c98f1c' }, pos = [0, 0], paper = '#f7efdf', ink = '#1d130d', frame = '#3a2a1e' } = {}) {
  const [X, Z] = pos, home = X === 0 && Z === 0, laid = [];
  function card() {
    const w = CW * S, h = CH * S, [c, g] = canvas(w, h); g.fillStyle = paper; g.fillRect(0, 0, w, h); fibres(g, w, h, 5, 2600, 46, .16); speck(g, w, h, 6, 9);
    g.strokeStyle = frame; g.lineWidth = 5; g.strokeRect(58, 58, w - 116, h - 116); g.lineWidth = 2; g.strokeRect(74, 74, w - 148, h - 148);
    g.textAlign = 'center';
    if (accent) { g.fillStyle = accent.color; g.fillRect(w / 2 - accent.w / 2, accent.y, accent.w, accent.h); }
    g.fillStyle = ink;
    lines.forEach((l, i) => {
      const key = label(l.name, i), text = String(l.text ?? '');
      if (laid.some(b => b.name === `${name}.${key}`)) throw new Error(`two lines named "${key}" on ${name}`);
      if (!(nums(l.y, l.size) && upTo(l.y, h) && l.size > 0)) throw new Error(`line "${key}" of ${name}: y goes from 0 to ${h} px and size is above 0, not y ${l.y} and size ${l.size}`);
      const { y, spacing = 0, weight = 700, family = 'HG' } = l;
      const measure = f => { g.font = `${weight} ${f}px ${family}`; g.letterSpacing = spacing + 'px'; const m = g.measureText(text); g.letterSpacing = '0px'; return m; };
      const size = fitSize(f => measure(f).width, l.size, w - 148, `line "${text}" of ${name}`);
      const m = measure(size), cap = g.measureText('H').actualBoundingBoxAscent;
      g.font = `${weight} ${size}px ${family}`;
      if (spacing) spaced(g, text, w / 2, y, spacing); else g.fillText(text, w / 2, y);
      laid.push({ name: `${name}.${key}`, x0: (w - m.width + spacing) / 2, x1: (w + m.width - spacing) / 2, y0: y - m.actualBoundingBoxAscent, y1: y + m.actualBoundingBoxDescent, base: y, cap, size });
    });
    return ctex(c);
  }
  const world = (px, py) => new THREE.Vector3(X + px / S - CW / 2, 7.7 + CH / 2 - py / S, Z + .02);
  return {
    kind: 'stand', name,
    layout: laid,
    async init() { return { tCard: card() }; },
    boxes(t, project) {
      return laid.map(b => {
        const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(p => project(world(...p)));
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), mid = (b.x0 + b.x1) / 2, a = project(world(mid, b.base)), z = project(world(mid, b.base - b.cap));
        return { name: b.name, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), capPx: Math.hypot(a[0] - z[0], a[1] - z[1]) };
      });
    },
    glsl() {
      const q = home ? 'vec2(0.,7.7)' : `vec2(${fnum(X)},7.7)`;
      return {
        kind: 'stand',
        needs: ['boxHit', 'bevel'],
        decl: `uniform sampler2D tCard;\nconst vec3 SLC=${fvec3([X, 7.3, Z])}, SLH=vec3(4.9,6.9,.42), BSC=${fvec3([X, .3, Z + .5])}, BSH=vec3(4.9,.3,2.9);\n`,
        medium: `  vec3 a=abs(p-SLC)-SLH, b=abs(p-BSC)-BSH;\n  if(max(a.x,max(a.y,a.z))<0.||max(b.x,max(b.y,b.z))<0.) return 1.49;\n`,
        trace: {
          card: home
            ? `  if(abs(rd.z)>1e-5){ float zz=ro.z>0.?.02:-.02; t=(zz-ro.z)/rd.z; if(t>1e-3&&t<h.t){ vec2 q=(ro+t*rd).xy-${q}; if(abs(q.x)<4.5&&abs(q.y)<6.15){h.t=t;h.n=vec3(0.,0.,sign(zz));h.m=2;h.uv=vec2(q.x/9.+.5,q.y/12.3+.5);} } }\n`
            : `  if(abs(rd.z)>1e-5){ float zz=ro.z>${fnum(Z)}?.02:-.02; t=(${fnum(Z)}+zz-ro.z)/rd.z; if(t>1e-3&&t<h.t){ vec2 q=(ro+t*rd).xy-${q}; if(abs(q.x)<4.5&&abs(q.y)<6.15){h.t=t;h.n=vec3(0.,0.,sign(zz));h.m=2;h.uv=vec2(q.x/9.+.5,q.y/12.3+.5);} } }\n`,
          slab: `  if(clr&&boxHit(ro-SLC,rd,SLH,h.t,t,n)){h.t=t;h.n=bevel(ro+t*rd-SLC,SLH,n,.13);h.m=4;h.uv=vec2(0.);}\n  if(clr&&boxHit(ro-BSC,rd,BSH,h.t,t,n)){h.t=t;h.n=bevel(ro+t*rd-BSC,BSH,n,.14);h.m=4;h.uv=vec2(0.);}\n`,
        },
        shadow: {
          card: `  if(abs(rd.z)>1e-5){ t=${home ? '-ro.z' : `(${fnum(Z)}-ro.z)`}/rd.z; if(t>.05&&t<tm){ vec2 q=(ro+t*rd).xy-${q}; if(abs(q.x)<4.5&&abs(q.y)<6.15) return 0.; } }\n`,
          slab: `  if(boxHit(ro-SLC,rd,SLH,tm,t,n)) T*=abs(n.z)>.5?.86:.5;\n  if(boxHit(ro-BSC,rd,BSH,tm,t,n)) T*=abs(n.y)>.5?.84:.55;\n`,
        },
        absorb: `      if(n1>1.45&&n1<1.495) T*=exp(-h.t*vec3(.020,.010,.013));`,
        shade: [{ order: 2, code: `if(h.m==2){ alb=h.n.z>0.?textureLod(tCard,h.uv,.3).rgb:vec3(.72,.66,.56); alb=alb*alb; coat=0.; }` }],
      };
    },
  };
}
