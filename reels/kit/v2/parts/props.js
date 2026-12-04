// Props of the desk (promoted from the D2 prototype): plain three.js primitives, no image file, no brand, no word. Each builder returns a THREE.Group at the world origin
// (its base on y = 0); the page places it. Later (not in v2): bevels, UV paper maps, contact shadows under every prop.
import { TIJOLO, NOITE, SUPERFICIE, MARINHO } from '../core/palette.js';

export function makeProps(stage) {
  const T = stage.THREE;
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .7, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o };
  const CREAM = '#EDE3CD', RIB = TIJOLO[3];
  const between = (a, b, r, m) => { const d = new T.Vector3().subVectors(b, a), g = new T.CylinderGeometry(r, r, d.length(), 16), o = new T.Mesh(g, m);
    o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); o.castShadow = true; o.receiveShadow = true; return o };

  function giftBox(scale = 1) {
    const g = new T.Group(), paper = std(CREAM, { roughness: .85 }), rib = std(RIB, { roughness: .45 });
    g.add(mesh(new T.BoxGeometry(1.5, .8, 1.5), paper, 0, .4, 0));
    g.add(mesh(new T.BoxGeometry(1.62, .18, 1.62), paper, 0, .89, 0));
    g.add(mesh(new T.BoxGeometry(.22, .99, 1.64), rib, 0, .495, 0));
    g.add(mesh(new T.BoxGeometry(1.64, .99, .22), rib, 0, .495, 0));
    for (const s of [-1, 1]) { const b = mesh(new T.TorusGeometry(.26, .075, 12, 28), rib, s * .26, 1.1, 0); b.rotation.set(Math.PI / 2 - .35, 0, s * .55); b.scale.set(1, 1.2, .8); g.add(b) }
    g.add(mesh(new T.BoxGeometry(.17, .14, .17), rib, 0, 1.06, 0));
    g.scale.setScalar(scale); return g;
  }
  function cardMachine() {
    const g = new T.Group(), body = std(SUPERFICIE, { roughness: .45, metalness: .2 }), keyM = std('#2b313b', { roughness: .5 });
    const bg = new T.ExtrudeGeometry(stage.rrShape(.85, 1.6, .1), { depth: .3, bevelEnabled: false, curveSegments: 12 }); bg.rotateX(-Math.PI / 2);
    g.add(mesh(bg, body));
    // display (emissive, grey bars drawn as boxes: no text), near the far end
    g.add(mesh(new T.BoxGeometry(.66, .012, .34), new T.MeshStandardMaterial({ color: 0x050607, emissive: new T.Color('#9fb2c9'), emissiveIntensity: .55, roughness: .2 }), 0, .306, -.45, false));
    for (let i = 0; i < 3; i++) g.add(mesh(new T.BoxGeometry(.42 - i * .08, .004, .035), std('#4c5668'), -.08 - i * .04, .313, -.5 + i * .08, false));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.add(mesh(new T.BoxGeometry(.17, .04, .17), keyM, (c - 1) * .22, .32, .02 + r * .24));
    g.add(mesh(new T.BoxGeometry(.6, .03, .035), std(NOITE), 0, .31, -.74, false));   // the paper slot
    return g;
  }
  function spool() {
    const g = new T.Group(), rib = std(RIB, { roughness: .4 }), fl = std('#d8d0bd', { roughness: .6 });
    g.add(mesh(new T.CylinderGeometry(.4, .4, .035, 32), fl, 0, .0175)); g.add(mesh(new T.CylinderGeometry(.4, .4, .035, 32), fl, 0, .3));
    g.add(mesh(new T.CylinderGeometry(.34, .34, .24, 32), rib, 0, .16));
    const tail = mesh(new T.BoxGeometry(.9, .01, .14), rib, .62, .0055); tail.rotation.y = -.35; g.add(tail);
    return g;
  }
  function scissors() {
    const g = new T.Group(), alu = stage.alu(), hand = std(TIJOLO[2], { roughness: .4 });
    for (const s of [-1, 1]) {
      const blade = mesh(new T.BoxGeometry(.1, .025, 1.15), alu, s * .05, .04, -.55); blade.rotation.y = s * .06; g.add(blade);
      const h = mesh(new T.TorusGeometry(.19, .04, 10, 24), hand, s * .2, .04, .42); h.rotation.x = Math.PI / 2; g.add(h);
    }
    g.add(mesh(new T.CylinderGeometry(.04, .04, .06, 12), alu, 0, .05, 0));
    return g;
  }
  function cup() {
    const g = new T.Group(), cer = std('#F1EBDD', { roughness: .25 });
    const prof = [[0, 0], [.34, 0], [.4, .03], [.58, .56], [.57, .58], [.52, .56], [.34, .12], [0, .1]].map(([x, y]) => new T.Vector2(x, y));
    g.add(mesh(new T.LatheGeometry(prof, 40), cer));
    const sau = [[0, .0], [.62, 0], [.95, .07], [.94, .09], [.62, .03], [0, .03]].map(([x, y]) => new T.Vector2(x, y));
    g.add(mesh(new T.LatheGeometry(sau, 48), cer, 0, 0, 0));
    const hd = mesh(new T.TorusGeometry(.2, .045, 10, 24, Math.PI), cer, .62, .32, 0); hd.rotation.z = -Math.PI / 2; g.add(hd);
    const c = mesh(new T.CircleGeometry(.5, 32), std('#2a1a12', { roughness: .1 }), 0, .5, 0, false); c.rotation.x = -Math.PI / 2; g.add(c);
    g.position.y = .0; const wrap = new T.Group(); wrap.add(g); g.position.y = .0; return wrap;
  }
  function glasses() {
    const g = new T.Group(), fr = std(MARINHO, { roughness: .35, metalness: .3 });
    for (const s of [-1, 1]) {
      const r = mesh(new T.TorusGeometry(.36, .028, 10, 40), fr, s * .43, .38, 0); g.add(r);
      const l = mesh(new T.CircleGeometry(.34, 32), new T.MeshStandardMaterial({ color: '#cfe0ff', transparent: true, opacity: .12, roughness: .05, depthWrite: false }), s * .43, .38, 0, false); g.add(l);
      const tp = mesh(new T.BoxGeometry(.04, .04, 1.0), fr, s * .8, .38, -.5); g.add(tp);
    }
    g.add(mesh(new T.BoxGeometry(.18, .035, .035), fr, 0, .46, 0));
    return g;
  }
  function books() {
    const g = new T.Group(), cloth = std(MARINHO, { roughness: .8 }), page = std('#EFE7D2', { roughness: .9 });
    const book = (w, d, h, y, yaw, col) => { const b = new T.Group(); b.add(mesh(new T.BoxGeometry(w, .04, d), col, 0, .02, 0)); b.add(mesh(new T.BoxGeometry(w, .04, d), col, 0, h - .02, 0));
      b.add(mesh(new T.BoxGeometry(w - .06, h - .08, d - .1), page, .03, h / 2, 0)); b.add(mesh(new T.BoxGeometry(.05, h, d), col, -w / 2 + .025, h / 2, 0)); b.position.y = y; b.rotation.y = yaw; return b };
    g.add(book(2.1, 1.5, .36, 0, 0, cloth)); g.add(book(1.8, 1.3, .3, .36, .22, std(TIJOLO[2], { roughness: .8 })));
    g.add(mesh(new T.BoxGeometry(.05, .01, .6), std(TIJOLO[3]), .6, .668, .5));
    return g;
  }
  function lamp() {
    const g = new T.Group(), met = std('#14171d', { roughness: .35, metalness: .6 }), sh = new T.Group();
    g.add(mesh(new T.CylinderGeometry(.55, .6, .12, 40), met, 0, .06, 0));
    const a = new T.Vector3(0, .1, 0), e = new T.Vector3(.1, 1.7, .55), b = new T.Vector3(-.5, 2.5, 1.9);   // base, elbow, shade (relative to the base)
    g.add(between(a, e, .045, met)); g.add(between(e, b, .04, met)); g.add(mesh(new T.SphereGeometry(.08, 16, 12), met, e.x, e.y, e.z));
    const prof = [[0, .63], [.14, .62], [.2, .6], [.7, .0], [.68, -.02], [.18, .56], [.12, .6], [0, .6]].map(([x, y]) => new T.Vector2(x, y));
    const shade = mesh(new T.LatheGeometry(prof, 40), new T.MeshStandardMaterial({ color: '#3a3f48', roughness: .4, metalness: .5, emissive: new T.Color('#ff9a40'), emissiveIntensity: .22, side: T.DoubleSide }), 0, 0, 0, false);
    sh.add(shade); sh.position.copy(b).add(new T.Vector3(0, -.2, 0)); g.add(sh); g.userData.shade = sh.position.clone(); return g;
  }
  function smallGift() {
    const g = giftBox(.6), tagM = std('#F4F0E4', { roughness: .8 });
    const tg = mesh(new T.BoxGeometry(.5, .02, .32), tagM, .6, .03, .75); tg.rotation.y = .5; g.add(tg);   // the tag with its string, no word
    const cur = new T.CatmullRomCurve3([new T.Vector3(.4, .02, .62), new T.Vector3(.22, .5, .72), new T.Vector3(.2, .95, .1)]);
    g.add(mesh(new T.TubeGeometry(cur, 12, .008, 6), std(RIB), 0, 0, 0, false));
    return g;
  }
  return { giftBox, cardMachine, spool, scissors, cup, glasses, books, lamp, smallGift };
}

// 4 s timeline for the component page (?c=props): every prop once, on the pad (the default mat x -4 to 12, z -18 to 6) and on the wood beside it; one dolly of 1.3 s
export function selfTest(stage) {
  const P = makeProps(stage), WOOD = -.02, put = (g, x, y, z, yaw = 0) => { g.position.set(x, y, z); g.rotation.y = yaw; stage.scene.add(g); return g };
  put(P.giftBox(), -2, 0, -9, .15); put(P.cardMachine(), 2.5, 0, -9, -.3); put(P.spool(), -2, 0, -4, .3); put(P.scissors(), 2, 0, -3.5, .5); put(P.smallGift(), 6.5, 0, -5, -.3);
  put(P.books(), 14.5, WOOD, -10, .18); put(P.lamp(), 15.5, WOOD, -3, 0); put(P.cup(), 14.5, WOOD, 1.5, .4); put(P.glasses(), 13.5, WOOD, -6.5, .2);
  stage.camKey(0, stage.shot(2.5, -6.5, 20, 44, { fov: 45 }), { cut: true }); stage.camKey(2.4, stage.shot(14, -4.5, 20, 40, { fov: 45 }), { tr: 1.3 });
  stage.focusKey(0, [-2, .4, -9], { tr: 0 }); stage.focusKey(2.4, [14.5, .3, 1.5], { tr: 1.3 });
  return { dur: 4, frame: () => {}, times: [0, .8, 1.5, 2.0, 3.2] };
}
