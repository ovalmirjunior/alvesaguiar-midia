// The tablet (kit v2): a generic slate in 9th-generation iPad proportions, no brand, no mark on the body. Space grey brushed aluminium frame and back, black glass with soft reflections, even bezels, a round home button without an icon, an emissive display under the glass (model: parts/phone.js).
// The screen is a dark checklist: rows are typed in from left to right (a clip with a caret), each row's box fills and its tick draws. The Reel gives the row words; the kit holds none.
// Call every method you use on every frame (the methods are stateless: the pose is a pure function of t and the cue times).
import { clamp, sm, lerp } from '../core/timing.js';
import { dyn, txt, rr, measure } from '../core/text.js';
import { NOITE, CLARO, ramp as getRamp } from '../core/palette.js';
import { tick } from './slip.js';

const PW = 2.0, PH = 2.8, PT = .09, PR = .16, BEV = .02, BT = .02, BZX = .13, BZY = .24, DW = PW - 2 * BZX, DH = PH - 2 * BZY, DR = .012;
const CW = 1300, CH = Math.round(1300 * DH / DW), MUTE = '#8B93A1', CARD = '#161B22', TX = 300, TXW = 900;
const ROW_Y = [330, 680], ROW_H = 280;
const r30 = v => Math.round(v * 30) / 30;

export function createTablet(stage, { home = { x: 13.15, z: 1.35 }, yaw = -.035, ramp = 'verde', rows = [], stylus = false, stylusHome = { x: 11.92, z: .90, yaw: .06 } } = {}) {
  const T = stage.THREE, R = getRamp(ramp);
  if (rows.length > 2) throw new Error('a tablet has at most two rows');
  // each row: the largest font from 132 down to 96 canvas px that fits the text column; a row that does not fit at 96 throws
  const L = rows.map((s, i) => { let fs = 132; while (fs > 96 && measure('700 ' + fs + 'px P', s) > TXW) fs -= 4;
    const w = measure('700 ' + fs + 'px P', s); if (w > TXW) throw new Error('tablet row "' + s + '" does not fit at 96 canvas px'); return { s, fs, w, y: ROW_Y[i] + ROW_H / 2 } });
  const group = new T.Group(); group.position.copy(stage.at(home)); group.rotation.y = yaw; stage.scene.add(group);
  const glass = new T.MeshPhysicalMaterial({ color: 0x050608, roughness: .16, metalness: 0, clearcoat: 0, specularIntensity: .45 }), metal = stage.alu(.55, { rough: .42 });   // space grey brushed aluminium
  {
    const g = new T.ExtrudeGeometry(stage.rrShape(PW - 2 * BEV, PH - 2 * BEV, PR - BEV), { depth: PT - 2 * BT, bevelEnabled: true, bevelThickness: BT, bevelSize: BEV, bevelSegments: 6, curveSegments: 28 }); g.rotateX(-Math.PI / 2); g.translate(0, BT, 0);
    const b = new T.Mesh(g, [glass, metal]); b.castShadow = true; b.receiveShadow = true; group.add(b);
    const btn = (x, z, l, rotZ) => { const m = new T.Mesh(new T.CapsuleGeometry(.012, l, 4, 10), metal); if (rotZ) m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2; m.position.set(x, PT * .5, z); m.castShadow = true; group.add(m) };
    btn(PW / 2 + .004, -.80, .22, false); btn(PW / 2 + .004, -.50, .22, false); btn(.55, -PH / 2 - .004, .26, true);
    // the camera: one dot in the top bezel, centred
    const cz = -PH / 2 + BZY / 2 + .004;
    const dot = new T.Mesh(new T.CircleGeometry(.018, 24), new T.MeshBasicMaterial({ color: 0x11151c })); dot.rotation.x = -Math.PI / 2; dot.position.set(0, PT + .0009, cz); group.add(dot);
    const ring = new T.Mesh(new T.RingGeometry(.02, .026, 28), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .25, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, PT + .0010, cz); group.add(ring);
    // the home button: a black glass disc (a different roughness from the bezel) inside a thin brushed aluminium ring, centred in the +z short bezel; no icon, no text
    const hz = PH / 2 - BZY / 2;
    const hd = new T.Mesh(new T.CircleGeometry(.065 - .010, 40), new T.MeshStandardMaterial({ color: 0x020203, roughness: .34, metalness: 0 })); hd.rotation.x = -Math.PI / 2; hd.position.set(0, PT + .0009, hz); group.add(hd);
    const hr = new T.Mesh(new T.RingGeometry(.065 - .010, .065, 40), metal); hr.rotation.x = -Math.PI / 2; hr.position.set(0, PT + .0010, hz); group.add(hr);
  }
  group.userData.rest = 0; stage.contact(group, PW, PH, PR, { th: PT, blur: [.16, .03], alpha: [.6, .85], grow: .03 });

  // the screen: a dyn canvas, the UI as emission
  const S = { rows: L.map(() => 0), checks: L.map(() => 0) };
  const draw = (g, w, h, st) => {
    g.fillStyle = NOITE; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(139,147,161,.6)'; [1160, 1200, 1240].forEach(x => { g.beginPath(); g.arc(x, 55, 9, 0, Math.PI * 2); g.fill() });   // top strip: three dots
    [[300, 180], [220, 220], [260, 260]].forEach(([bw, y]) => { g.fillStyle = R[4]; g.beginPath(); g.arc(94, y, 13, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(139,147,161,.45)'; rr(g, 130, y - 9, bw, 18, 9); g.fill() });   // wordless list icon
    L.forEach((ln, i) => {
      const y0 = ROW_Y[i], k = st.rows[i], c = st.checks[i], my = y0 + ROW_H / 2;
      g.fillStyle = CARD; rr(g, 60, y0, 1180, ROW_H, 36); g.fill();
      if (c > 0) { g.globalAlpha = c; g.fillStyle = R[3]; rr(g, 100, my - 75, 150, 150, 30); g.fill(); g.globalAlpha = 1 }
      g.strokeStyle = c >= 1 ? R[3] : MUTE; g.lineWidth = 8; rr(g, 104, my - 71, 142, 142, 28); g.stroke();
      if (c > 0) tick(g, 175, my, c, CLARO, 20);
      if (k < 1) { g.fillStyle = 'rgba(139,147,161,' + (.25 * (1 - k)) + ')'; rr(g, TX, my - 20, 520, 40, 20); g.fill() }   // the grey bar where the text will be; it leaves as the clip advances
      if (k > 0) {
        const edge = TX - 10 + k * (ln.w + 20);
        g.save(); g.beginPath(); g.rect(TX - 10, my - 110, k * (ln.w + 20), 220); g.clip(); txt(g, ln.s, TX, my, '700 ' + ln.fs + 'px P', '#F2F4F7'); g.restore();
        const bx = g.canvas.__boxes[g.canvas.__boxes.length - 1]; bx[2] = Math.min(bx[2], edge);   // while k < 1 the text box ends at the clip edge
        if (k < 1) { g.fillStyle = R[4]; g.fillRect(edge - 3, my - 55, 6, 110) }   // the caret
      }
    });
    const prog = (st.checks.reduce((a, b) => a + b, 0)) / Math.max(1, L.length);
    g.fillStyle = CARD; rr(g, 60, 1060, 1180, 30, 15); g.fill();
    if (prog > 0) { g.fillStyle = R[3]; rr(g, 60, 1060, Math.max(30, 1180 * prog), 30, 15); g.fill() }
  };
  const screen = dyn(CW, CH, draw);
  const apply = () => { const st = { rows: S.rows.map(r30), checks: S.checks.map(r30) }; screen.upd(st.rows.join(',') + '|' + st.checks.join(','), st) };
  apply();
  const disp = stage.face(stage.rrShape(DW, DH, DR), DW, DH, screen.t, new T.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: screen.t, emissiveIntensity: 0, roughness: .18, metalness: 0 }));
  disp.position.y = PT + .0006; group.add(disp);
  let level = 0; disp.userData.tm.active = () => level >= .05;   // a dark glass reports no text boxes

  // the stylus (optional): graphite barrel, aluminium cone tip toward -z; it lies flat and never moves
  let sty = null;
  if (stylus) {
    sty = new T.Group(); sty.position.set(stylusHome.x, 0, stylusHome.z); sty.rotation.y = stylusHome.yaw ?? .06; stage.scene.add(sty);
    const body = new T.Mesh(new T.CylinderGeometry(.035, .035, 1.38, 20), new T.MeshStandardMaterial({ color: 0x2B2E34, roughness: .4, metalness: .6 })); body.rotation.x = Math.PI / 2; body.position.set(0, .035, .06); body.castShadow = true; body.receiveShadow = true; sty.add(body);
    const tip = new T.Mesh(new T.ConeGeometry(.035, .12, 20), stage.alu()); tip.rotation.x = -Math.PI / 2; tip.position.set(0, .035, -.69); tip.castShadow = true; sty.add(tip);
  }

  const tab = {
    name: 'tablet', group, screen, stylus: sty, DW, DH, home,
    // events: [{on: t0, d} | {off: t0, d}, ...] in time order; level 0..1 scales emissiveIntensity (.90 at 1)
    power(t, events) {
      let prev = 0, lvl = 0;
      for (const e of events) { const on = e.on !== undefined, s = on ? e.on : e.off, to = on ? 1 : 0; if (t < s) break; lvl = lerp(prev, to, sm((t - s) / e.d)); prev = to }
      level = lvl; disp.material.emissiveIntensity = .90 * lvl; return lvl;
    },
    // the text of row i is revealed from left to right (a clip) with a caret at the clip edge while it runs
    row(t, i, t0, d = .45) { if (!L[i]) throw new Error('no row ' + i); S.rows[i] = clamp((t - t0) / d); apply() },
    // the box of row i fills and its tick draws
    check(t, i, t0, d = .30) { if (!L[i]) throw new Error('no row ' + i); S.checks[i] = clamp((t - t0) / d); apply() },
    get level() { return level },
  };
  return stage.register(tab);
}

// 4 s timeline of the component alone on shot C (13.4, 1.3, R 12, tilt 36, lens 28)
export function selfTest(stage) {
  stage.camKey(0, stage.shot(13.4, 1.3, 12, 36, { fov: 28 }), { cut: true });
  const t = createTablet(stage, { rows: ['Só o produto', 'Não assine'], stylus: true });
  const frame = x => { t.power(x, [{ on: .4, d: .2 }]); t.row(x, 0, .8, .45); t.check(x, 0, 1.5, .30); t.row(x, 1, 2.0, .30); t.check(x, 1, 2.7, .28) };
  return { dur: 4, frame, times: [.3, .6, 1.1, 1.7, 2.3, 3.0, 3.8] };
}
