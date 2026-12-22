// Curled paper sheet with thermal print. A scene holds 0, 1 or 2 of them.
import * as THREE from 'three';
import { fnum, nums, upTo } from '../core/timing.js';
import { canvas, ctex, marktex, speck, fibres, thermal, fitSize, label } from '../core/print.js';

const BS = 170, IS = 200;   // px per cm of the print and of the mark layers
const sq3 = hex => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return +(c * c).toFixed(4); });
const INK = [.360, .064, .0110];     // the approved brick-red pen ink on this paper (#B4532A family), linear
const HI = '#F2C14E';

// rows: [{ name, l, r, size (factor of fontSize), wl, wr, y (baseline, cm from the top) }]
// size: [width, length] cm. lines: y of dashed lines, cm. align: 'left' | 'center'.
// lead: name of the row that sets the common font size. pose: t => ({ x, y, z, a (rad), c: [curl far, curl near, flutter, phase], on })
export function sheet({ name = 'sheet', rows = [], size = [8.6, 12], lines = [], align = 'left', x0, x1, fontSize = 110, lead = null, stretch = 1.2,
  pose, marks = [], inkColor = null, highlightColor = HI, seed = 15, textColor = '#15110f' } = {}) {
  const [bw, bl] = size, X0 = x0 ?? .66, X1 = x1 ?? bw - X0, VY = stretch, hw = bw / 2, hl = bl / 2;
  if (!pose) throw new Error('sheet needs a pose function');
  rows = rows.map((row, i) => ({ ...row, name: label(row.name, i), l: String(row.l ?? ''), r: String(row.r ?? ''), size: row.size ?? 1, wl: row.wl ?? 400, wr: row.wr ?? 400 }));
  for (const row of rows) if (!(nums(row.y, row.size) && upTo(row.y, bl) && row.size > 0)) throw new Error(`row "${row.name}" of ${name}: y goes from 0 to ${bl} cm and size is above 0, not y ${row.y} and size ${row.size}`);
  // curl shape, proportional to the paper size
  const r5 = x => +x.toFixed(5);
  const K = { s1: r5(hl * (1.9 / 6)), s2: r5(hl * (3.2 / 6)), c1: r5((hw + hl) * (6.9 / 10.3)), c2: r5((hw + hl) * (7.6 / 10.3)) };
  K.w1 = r5(hl - K.s1); K.w2 = r5(hl - K.s2);
  // paper larger than the approved bill keeps the same corner lift (cm) and the same tilt of the curl from side to side
  const big = Math.min(1, 10.3 / (hw + hl)) ** 2, wide = Math.min(1, 4.6 / hw);
  K.l1 = r5(.085 * big); K.l2 = r5(.06 * big); K.x1 = r5(.045 * wide); K.x2 = r5(.10 * wide);
  // highest point of each side over the flat paper, for the hit interval in the shader
  K.t1 = r5(1 + K.x1 * hw); K.t2 = r5(1 + K.x2 * hw); K.m1 = r5(K.l2 * Math.max(hw + hl - K.c2, 0) ** 2); K.m2 = r5(K.l1 * Math.max(hw + hl - K.c1, 0) ** 2);
  // how fast the height can bend along a line, per cm of curl: the hit test uses it to find a paper edge that a ray crosses twice inside one step
  K.b1 = r5(2 * K.t1 / K.w1 ** 2 + 2 * K.x1 / K.w1); K.b2 = r5(2 * K.t2 / K.w2 ** 2 + 2 * K.x2 / K.w2); K.b0 = r5(4 * (K.l1 + K.l2));
  // the hit test follows curls up to .18 of the paper length: more is an error, not a hole in the paper
  if (!(bw >= 4 && bw <= 21 && bl >= 3 && bl <= 29.7)) throw new Error(`${name}: the paper size goes from 4 x 3 to 21 x 29.7 cm`);
  if (!(nums(X0, X1) && X0 >= 0 && X0 < X1 && upTo(X1, bw))) throw new Error(`${name}: x0 and x1 are text edges inside the paper of ${bw} cm, not ${X0} and ${X1}`);
  const most = Math.min(2.5, .18 * bl), curl = b => { if (!nums(b.x, b.y, b.z, b.a, b.c[0], b.c[1], b.c[2], b.c[3])) throw new Error(`${name}: the pose needs the numbers x, y, z, a and four numbers in c`);
    if (!(upTo(b.c[0], most) && upTo(b.c[1], most) && upTo(b.c[2], .3))) throw new Error(`${name}: the curls go from 0 to ${most.toFixed(2)} cm on this paper and the flutter from 0 to .3, not ${b.c.slice(0, 3).map(v => +v.toFixed(3))}`); return b; };
  const boxes = Object.create(null), layers = {};

  function print() {
    const w = Math.round(bw * BS), h = Math.round(bl * BS), [c, g] = canvas(w, h); g.fillStyle = '#f1ece0'; g.fillRect(0, 0, w, h); fibres(g, w, h, seed, 3000, 40, .12); speck(g, w, h, seed + 1, 8);
    const width = (row, f) => { let a = 0; g.font = `${row.wl} ${f}px HG`; a = g.measureText(row.l).width; if (row.r) { g.font = `${row.wr} ${f}px HG`; a += g.measureText(row.r).width + (row.l ? .56 * BS : 0); } return a; };
    const max = (X1 - X0) * BS;
    let fs = fontSize;
    const first = lead === null ? undefined : rows.find(row => row.name === String(lead));
    if (lead !== null && !first) throw new Error(`lead row "${lead}" not found on ${name}`);
    if (first) fs = fitSize(v => width(first, v), fs * first.size, max, `row "${lead}" of ${name}`) / first.size;
    g.fillStyle = textColor; g.strokeStyle = '#4a433d'; g.lineWidth = 4; g.setLineDash([17, 12]);
    for (const y of lines) { g.beginPath(); g.moveTo(X0 * BS, y * BS); g.lineTo(X1 * BS, y * BS); g.stroke(); }
    rows.forEach(row => {
      const { l, r, y, wl, wr, name: key } = row;
      if (key in boxes) throw new Error(`two rows named "${key}" on ${name}`);
      const f = fitSize(v => width(row, v), fs * row.size, max, `row "${key}" of ${name}`);
      const lx = align === 'center' && !r ? (X0 + X1) / 2 - width(row, f) / BS / 2 : X0;
      g.save(); g.scale(1, VY); g.font = `${wl} ${f}px HG`; g.textAlign = 'left'; g.fillText(l, lx * BS, y * BS / VY); if (r) { g.font = `${wr} ${f}px HG`; g.textAlign = 'right'; g.fillText(r, X1 * BS, y * BS / VY); } g.restore();
      const metrics = (text, weight) => { g.font = `${weight} ${f}px HG`; const m = g.measureText(text); return { w: m.width / BS, cap: g.measureText('H').actualBoundingBoxAscent * VY / BS, up: m.actualBoundingBoxAscent * VY / BS, down: m.actualBoundingBoxDescent * VY / BS }; };
      const box = (left, m) => ({ x0: left, x1: left + m.w, y0: y - m.up, y1: y + m.down, w: m.w, base: y, cap: m.cap, size: f });
      const L = metrics(l, wl);
      let whole = box(lx, L), right = null;
      if (r) { const R = metrics(r, wr); right = box(X1 - R.w, R); right.x1 = X1; whole = l ? { ...whole, x1: X1, w: X1 - lx, y0: Math.min(whole.y0, right.y0), y1: Math.max(whole.y1, right.y1) } : { ...right }; }
      boxes[key] = { ...whole, row, right, font: `${wl} ${f}px HG`, lx };
    });
    for (const key in boxes) if (boxes[key].right && `${key}.r` in boxes) throw new Error(`the row name "${key}.r" on ${name} hides the right-hand value of row "${key}"`);
    g.setLineDash([]);
    thermal(g, w, h, 31);
    return { tex: ctex(c), measure: g };
  }

  let pen2d = null;
  // box in sheet cm: 'row', 'row.r' or { row, text }; a row with exactly this name goes first, so a name may hold a point
  function box(on) {
    if (typeof on === 'number') on = String(on);
    if (typeof on === 'string') {
      const b = boxes[on] || (on.endsWith('.r') && boxes[on.slice(0, -2)]?.right);
      if (!b) throw new Error(`no box "${on}" on ${name}`);
      return b;
    }
    const b = boxes[on.row], piece = String(on.text ?? ''), i = b && piece ? b.row.l.indexOf(piece) : -1;
    if (i < 0) throw new Error(`text "${on.text}" not found in row "${on.row}" of ${name}`);
    pen2d.font = b.font;
    const a = pen2d.measureText(b.row.l.slice(0, i)).width / BS, w = pen2d.measureText(piece).width / BS;
    return { ...b, x0: b.lx + a, x1: b.lx + a + w, w };
  }

  // height of the paper above the table at local point (x, z), same formula as the shader
  function height(b, x, z) {
    const A = Math.max(-z - K.s1, 0) / K.w1, B = Math.max(z - K.s2, 0) / K.w2;
    let h = .03 + b.c[0] * A * A * (1 + K.x1 * x) + b.c[1] * B * B * (1 - K.x2 * x) + K.l1 * Math.max(x + z - K.c1, 0) ** 2 + K.l2 * Math.max(-x - z - K.c2, 0) ** 2;
    if (b.c[2] > .001) h += b.c[2] * (.5 + .5 * Math.sin(z * .75 + x * .25 + b.c[3]));
    return h;
  }
  // world point of the sheet point (x, y) cm from the top-left, for a pose object
  function point(b, xs, ys) {
    const x = xs - bw / 2, z = ys - bl / 2, c = Math.cos(b.a), s = Math.sin(b.a), h = height(b, x, z);
    return new THREE.Vector3(b.x + c * x + s * z, b.y + h, b.z - s * x + c * z);
  }

  const used = layer => marks.filter(m => m.layer === layer);
  let slot = '';
  return {
    kind: 'sheet', name, box, point, rows: boxes, width: bw, length: bl,
    at: (t, x, y) => point(pose(t), x, y),
    async init() {
      const { tex, measure } = print(); pen2d = measure;
      const paper = await new THREE.TextureLoader().loadAsync('/assets/textures/t1/paper_normal.png'); paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.colorSpace = THREE.NoColorSpace;
      const i = slot, U = { [`tBill${i}`]: tex, tPaperN: paper, [`billT${i}`]: new THREE.Vector4(), [`billC${i}`]: new THREE.Vector4(), [`billOn${i}`]: 0 };
      for (const m of marks) { if (m.sheet && m.sheet !== boxes) throw new Error(`a mark of ${name} is already on another sheet: make a new mark for each sheet`); m.sheet = boxes; m.place(box(m.on)); }
      for (const [layer, U0, T] of [['ink', 'inkR', 'tInk'], ['hi', 'hiR', 'tHi']]) {
        const list = used(layer); if (!list.length) continue;
        const rect = [0, 1, 2, 3].map(k => (k < 2 ? Math.min : Math.max)(...list.map(m => m.rect[k])));
        const [c, g] = canvas(Math.round((rect[2] - rect[0]) * IS), Math.round((rect[3] - rect[1]) * IS)), t = marktex(c);
        layers[layer] = { c, g, t, rect, list };
        U[T + i] = t; U[U0 + i] = new THREE.Vector4(rect[0] - bw / 2, rect[1] - bl / 2, rect[2] - bw / 2, rect[3] - bl / 2);
      }
      return U;
    },
    frame(t) {
      for (const { c, g, t: tex, rect, list } of Object.values(layers)) {
        g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
        for (const m of list) m.draw(g, rect, IS, Math.min(1, Math.max(0, m.k(t))));
        tex.needsUpdate = true;
      }
    },
    sample(t, u) {
      const b = pose(t), i = slot;
      u[`billOn${i}`].value = b.on === false ? 0 : 1; if (b.on === false) return;      // the shader reads nothing else of a sheet that is off
      curl(b); u[`billT${i}`].value.set(b.x, b.y, b.z, b.a); u[`billC${i}`].value.set(...b.c);
    },
    boxes(t, project) {
      const b = pose(t);
      if (b.on === false) return [];
      curl(b);
      return Object.entries(boxes).map(([key, q]) => {
        const pts = [];
        for (let k = 0; k <= 8; k++) { const x = q.x0 + (q.x1 - q.x0) * k / 8; pts.push(project(point(b, x, q.y0)), project(point(b, x, q.y1))); }
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        // cap height at both ends of the row: report the smaller one
        const cap = x => { const a = project(point(b, x, q.base)), z = project(point(b, x, q.base - q.cap)); return Math.hypot(a[0] - z[0], a[1] - z[1]); };
        return { name: `${name}.${key}`, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), capPx: Math.min(cap(q.x0), cap(q.x1)) };
      });
    },
    glsl(n) {
      const i = n ? String(n) : '', m = n ? 9 : 3;
      const BW = `BW${i}`, BL = `BL${i}`, C = `billC${i}`;
      const ink = used('ink').length, hi = used('hi').length;
      const vec = a => `vec3(${a.map(fnum).join(',')})`;
      const layer = (R, T, expr) => `{ vec2 k=(q-${R}.xy)/(${R}.zw-${R}.xy); if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){ float ik=textureLod(${T},vec2(k.x,1.-k.y),0.).r; ${expr} } }`;
      const paint = [
        hi ? layer(`hiR${i}`, `tHi${i}`, `alb*=mix(vec3(1.),${vec(sq3(highlightColor))},ik);`) : '',
        ink ? layer(`inkR${i}`, `tInk${i}`, `alb*=mix(vec3(1.),${vec(inkColor ? sq3(inkColor) : INK)},smoothstep(0.,.8,ik));`) : '',
      ].filter(Boolean).join('\n        ');
      return {
        kind: 'sheet',
        shared: 'uniform sampler2D tPaperN;\n',
        decl: `uniform sampler2D tBill${i}${ink ? `, tInk${i}` : ''}${hi ? `, tHi${i}` : ''};
uniform vec4 billT${i};   // x, lift, z, angle
uniform vec4 ${C};   // curl far, curl near, flutter, flutter phase
${ink ? `uniform vec4 inkR${i};\n` : ''}${hi ? `uniform vec4 hiR${i};\n` : ''}uniform float billOn${i};
const float ${BW}=${fnum(hw)}, ${BL}=${fnum(hl)};
`,
        funcs: `
float billH${i}(vec2 p){
  float a=max(-p.y-${fnum(K.s1)},0.)/${fnum(K.w1)}, b=max(p.y-${fnum(K.s2)},0.)/${fnum(K.w2)};
  float h=.03+${C}.x*a*a*(1.+${fnum(K.x1)}*p.x)+${C}.y*b*b*(1.-${fnum(K.x2)}*p.x);
  float c=max(p.x+p.y-${fnum(K.c1)},0.); h+=${fnum(K.l1)}*c*c; c=max(-p.x-p.y-${fnum(K.c2)},0.); h+=${fnum(K.l2)}*c*c;
  if(${C}.z>.001) h+=${C}.z*(.5+.5*sin(p.y*.75+p.x*.25+${C}.w));
  return h;
}
float billF${i}(vec3 o,vec3 d,float t){ return o.y+t*d.y-billH${i}(o.xz+t*d.xz); }
// the crossing between two points of the ray on different sides of the paper; false in a notch of the torn edge.
// n: halvings of the step, for a ray that only grazes the paper; 0 takes two chord steps
bool billX${i}(vec3 o,vec3 d,float la,float fa,float lb,float fb,int n,out float t,out vec2 uv){
  for(int j=0;j<max(n,2);j++){ float tm=n>0?.5*(la+lb):la+(lb-la)*fa/(fa-fb+1e-9), fm=billF${i}(o,d,tm); if(fm*fa>0.){la=tm;fa=fm;}else{lb=tm;fb=fm;} }
  t=la+(lb-la)*fa/(fa-fb+1e-9); uv=o.xz+t*d.xz; return abs(uv.y)<=${BL}-.10*abs(fract(uv.x*2.9)*2.-1.);
}
bool bill${i}(vec3 ro,vec3 rd,float tmax,int N,out float t,out vec3 n,out vec2 uv){
  if(billOn${i}<.5) return false;
  float c=cos(billT${i}.w), s0=sin(billT${i}.w); vec3 o=ro-billT${i}.xyz;
  o=vec3(c*o.x-s0*o.z,o.y,s0*o.x+c*o.z); vec3 d=vec3(c*rd.x-s0*rd.z,rd.y,s0*rd.x+c*rd.z);
  float hm=.12+max(${C}.x*1.45,${C}.y*1.6)+${C}.z+.35;
  hm=max(hm,.04+max(max(${C}.x,0.)*${fnum(K.t1)}+${fnum(K.m1)},max(${C}.y,0.)*${fnum(K.t2)}+${fnum(K.m2)})+${C}.z);   // flat or large paper
  vec3 bh=vec3(${BW},hm*.5,${BL}), bo=o-vec3(0.,hm*.5,0.);
  vec3 m=1./d, a=m*bo, k=abs(m)*bh, t1=-a-k, t2=-a+k;
  float tn=max(max(max(t1.x,t1.y),t1.z),1e-3), tf=min(min(min(t2.x,t2.y),t2.z),tmax);
  if(tn>=tf) return false;
  float lx=length(d.xz); N=clamp(int(3.+(tf-tn)*lx*1.1),3,N); float dt=(tf-tn)/float(N), f0=billF${i}(o,d,tn), tp=tn;
  // inside one step the height leaves its chord by at most this much: a ray farther from the paper at both ends does not touch it
  float far=(${C}.x*${fnum(K.b1)}+${C}.y*${fnum(K.b2)}+${fnum(K.b0)}+${C}.z*.3125)*dt*dt*lx*lx*.125;
  for(int i=1;i<=N;i++){
    float tt=tn+dt*float(i), f=billF${i}(o,d,tt), tm=tt, fm=f; bool hit=f*f0<=0.; float lf=min(abs(f),abs(f0)); int nh=lf<4.*far?9:0;
    if(!hit&&lf<far){      // golden section: the point of the step where the ray comes closest to the paper, or passes it
      float g=.618034, s=sign(f0), a=tp, b=tt, p=b-g*(b-a), q=a+g*(b-a), fp=s*billF${i}(o,d,p), fq=s*billF${i}(o,d,q);
      for(int j=0;j<10&&min(fp,fq)>0.;j++){ if(fp<fq){ b=q; q=p; fq=fp; p=b-g*(b-a); fp=s*billF${i}(o,d,p); } else { a=p; p=q; fp=fq; q=a+g*(b-a); fq=s*billF${i}(o,d,q); } }
      tm=fp<fq?p:q; fm=s*min(fp,fq); hit=fm*f0<0.; }
    if(hit){
      bool on=billX${i}(o,d,tp,f0,tm,fm,nh,t,uv); if(t<1e-3) return false;
      if(!on&&tm<tt) on=billX${i}(o,d,tm,fm,tt,f,nh,t,uv);
      if(on){ float e=.03;
        vec3 ln=normalize(vec3(billH${i}(uv-vec2(e,0.))-billH${i}(uv+vec2(e,0.)),2.*e,billH${i}(uv-vec2(0.,e))-billH${i}(uv+vec2(0.,e))));
        n=vec3(c*ln.x+s0*ln.z,ln.y,-s0*ln.x+c*ln.z); return true; } }
    f0=f; tp=tt;
  }
  return false;
}
`,
        trace: { sheet: `  if(bill${i}(ro,rd,h.t,14,t,n,uv)){h.t=t;h.n=n;h.m=${m};h.uv=uv;}\n` },
        shadow: { sheet: `  if(bill${i}(ro,rd,tm,8,t,n,uv)) return .06;\n` },
        shade: [{ order: n ? 4 : 3, code: `if(h.m==${m}){ vec2 q=h.uv; bool top=h.n.y*gn.y>0.; vec3 c=textureLod(tBill${i},vec2(q.x/(2.*${BW})+.5,.5-q.y/(2.*${BL})),.3).rgb; if(!top) c=vec3(.88,.86,.81); alb=c*c; trl=.12;
      ${paint ? `if(top){ ${paint} }` : ''}
      vec2 e=min(vec2(${BW},${BL})-abs(q),1.); alb=mix(alb,vec3(.93,.90,.84),smoothstep(.03,.01,min(e.x,e.y))*.6);
      vec3 pn=textureLod(tPaperN,q*.16,0.).rgb*2.-1.; n=normalize(n+vec3(pn.x,0.,pn.y)*.16); rough=.6; coat=.25; }` }],
      };
    },
    // the engine sets the slot (0 or 1) before init
    setSlot(n) { slot = n ? String(n) : ''; },
  };
}
