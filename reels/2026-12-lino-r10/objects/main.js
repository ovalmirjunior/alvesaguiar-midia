// R10: the object scenes on the desk kit v3, ?scene=A. Every time comes from cues.js; every value depends only on t.
// The place is the desk of Seu Lino at home: the two lights of the kit stay, the picture of the bar does not.
import * as THREE from 'three';
import { createScene, look, V, sat, ss, lerp, rng, bar, table, canvas, ctex } from 'kit3/kit.js';
import cues from './cues.js';
import { speaker } from './parts/speaker.js';
import { giftbox } from './parts/giftbox.js';

const SCENE = new URLSearchParams(location.search).get('scene') || 'A', Q = cues[SCENE];
const shot = (c, focusAt) => { const v = look(c.tg, c.dist, c.pitch, c.yaw); return { ...v, ap: c.ap, focus: focusAt ? focusAt.clone().sub(v.P).dot(v.f) : c.dist }; };

// the lights of the kit with a plain warm room around them: a lamp on the left, a curtain on the right, nothing with a shape
function home(opts) {
  const b = bar(opts);
  const sky = () => { const w = 256, h = 128, f = new Uint16Array(w * h * 4), g = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const az = (x / w - .5) * 80, el = (y / h - .5) * 40, fade = sat(Math.min(x, w - 1 - x) / 24) * sat(Math.min(y, h - 1 - y) / 16), l = .42 * g(az, el, -19, 9, 13, 8), c = .45 * g(az, el, 27, 8, 11, 13), i = (y * w + x) * 4;
      [l * 1 + c * .9 + .030, l * .56 + c * .72 + .020, l * .22 + c * .48 + .011].forEach((v, k) => { f[i + k] = THREE.DataUtils.toHalfFloat(v * fade); }); f[i + 3] = 15360; }
    const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  // the lit circle of the kit is made for one sheet: here it is wider (`wide` below 1), and the cool light from behind is softer
  const pool = `${b.pool})*float(${opts.wide.toFixed(3)}`, decl = b.decl.replace('vec3(.74,.86,1.)*3.6', 'vec3(.80,.87,1.)*2.0'); if (decl === b.decl) throw new Error('the kit light changed');
  return { ...b, pool, decl, uniforms: () => ({ ...b.uniforms(), tEnv: sky() }) };
}

// what is behind the desk, far out of focus: the wall of the room, a low bookcase, a curtain. A picture on a plane at z = -150
function room() {
  const X = 130, Y0 = -78, Y1 = 92, S = 6;
  return {
    kind: 'room',
    async init() {
      const w = 2 * X * S, h = (Y1 - Y0) * S, [c, g] = canvas(w, h), r = rng(611), px = x => (x + X) * S, py = y => (Y1 - y) * S, box = (x0, y0, x1, y1, col) => { g.fillStyle = col; g.fillRect(px(x0), py(y1), (x1 - x0) * S, (y1 - y0) * S); };
      const wall = g.createLinearGradient(0, 0, w, 0); wall.addColorStop(0, '#5a4a36'); wall.addColorStop(.4, '#4a3c2b'); wall.addColorStop(1, '#3a2f23'); g.fillStyle = wall; g.fillRect(0, 0, w, h);
      box(-X, Y0, X, -70, '#2a1a10');
      // bookcase: three shelves of old books
      box(-104, -70, 58, 6, '#4a2f1c');
      for (const [y0, y1] of [[-66, -44], [-40, -18], [-14, 3]]) { box(-101, y0, 55, y1, '#2c1c12'); for (let x = -100; x < 52;) { const bw = 2.4 + r() * 3.4, bh = (y1 - y0) * (.66 + .26 * r()), k = r(), l = .55 + .6 * r(); if (r() < .05) { x += 5; continue; }
        const col = k < .34 ? [108, 54, 38] : k < .58 ? [126, 92, 58] : k < .76 ? [70, 72, 52] : k < .9 ? [64, 60, 64] : [152, 128, 92]; box(x, y0, x + bw - .3, y0 + bh, `rgb(${col.map(v => v * l | 0)})`); box(x, y0 + bh * .74, x + bw - .3, y0 + bh * .78, 'rgba(170,130,70,.5)'); x += bw; } }
      for (let x = 70; x < X; x += 5.2) { const q = g.createLinearGradient(px(x), 0, px(x + 5.2), 0); q.addColorStop(0, '#6d5f49'); q.addColorStop(.45, '#a08d6d'); q.addColorStop(1, '#6d5f49'); g.fillStyle = q; g.fillRect(px(x), 0, 5.3 * S, h); }
      const lamp = g.createRadialGradient(px(-62), py(30), 0, px(-62), py(30), 95 * S); lamp.addColorStop(0, 'rgba(255,190,110,.55)'); lamp.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = lamp; g.fillRect(0, 0, w, h);
      const [c2, g2] = canvas(w, h); g2.filter = `blur(${1.6 * S}px)`; g2.drawImage(c, 0, 0);
      return { tRoom: ctex(c2) };
    },
    glsl: () => ({
      kind: 'room',
      decl: 'uniform sampler2D tRoom;\n',
      trace: { floor: `  if(rd.z<-1e-4){ t=(-150.-ro.z)/rd.z; if(t>1e-3&&t<h.t){ vec2 q=(ro+t*rd).xy; if(abs(q.x)<${X}.&&q.y>${Y0}.&&q.y<${Y1}.){h.t=t;h.n=vec3(0.,0.,1.);h.m=20;h.uv=vec2(q.x/${2 * X}.+.5,(q.y+${-Y0}.)/${Y1 - Y0}.);} } }\n` },
      shade: [{ order: .5, code: 'if(h.m==20){ vec3 c=textureLod(tRoom,h.uv,diff>0?6.:lod*.6).rgb; L+=T*c*c*.54; break; }' }],
    }),
  };
}

// the light of the speaker, from keys [time, value]; straight lines between the keys
const keys = list => t => { if (t <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (t < list[i][0]) return lerp(list[i - 1][1], list[i][1], (t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])); return list[list.length - 1][1]; };
// dead, alive from `on`, a restless blink from `blink`, dead for good after `off`
function ledOf({ on, blink, off }) {
  const k = [[on - .02, 0], [on + .16, 1]], e = .035, put = (t, v) => { if (t < off - .10) k.push([t, k[k.length - 1][1]], [t + e, v]); };
  for (const [d, v] of [[0, .04], [.15, 1], [.36, .04], [.48, .95], [.86, .10], [.94, .80], [1.22, .05], [1.30, .60]]) put(blink + d, v);
  k.push([off - .02, k[k.length - 1][1]], [off + .04, .75], [off + .09, .10], [off + .13, .32], [off + .24, 0]);
  return keys(k);
}

const SCENES = {
  // the speaker beside the open gift box. The hook says it is faulty: dead first, alive on "ganhou", blinking on "segundo", dead on "parou"
  A() {
    const led = ledOf({ on: Q.ganhou, blink: Q.segundo, off: Q.parou });
    const box = giftbox({ pos: [1.6, -6.2], turn: 32 }), spk = speaker({ pos: [.3, 6.5], turn: -13, led });
    const camera = t => { const e = sat(t / Q.dur), k = .82 * e + .18 * ss(e); return shot({ tg: V(-.8, 4.7, -1.9).lerp(V(-.25, 4.6, 1.2), k), dist: lerp(100, 84, k), pitch: lerp(30.5, 29.5, k), yaw: lerp(1.5, -1.5, k), ap: .58 }, spk.ledPoint); };
    return { parts: [table(), room(), box, spk], camera, pool: [-1, 2.5], wide: .70, denoise: () => .4, hero: [{ t: 0, names: ['speaker.led', 'speaker.body'] }, { t: Q.dur - .1, names: ['speaker.led', 'speaker.body'] }] };
  },
};
if (!Q || !SCENES[SCENE]) throw new Error(`no scene "${SCENE}"`);

const s = SCENES[SCENE]();
createScene({ light: home({ pool: s.pool, wide: s.wide }), parts: s.parts, camera: s.camera, denoise: s.denoise, samples: 36, exposure: 1.6 })
  .then(scene => scene.run({ dur: Q.dur, hero: s.hero }))
  .catch(e => { console.error(e.stack || String(e)); });
