// startPage('a' | 'b'): loads the inputs, builds room and creatures for the style, installs the page contract on window.
// The frame at time t depends only on t: setT poses everything from t and the cue file, then renders; there is no clock and no accumulated state.
import * as THREE from 'three';
import { loadJSON, showError, createStage, BASE } from './common.js';
import { createBeats, NO_CONTACT_RADIUS } from './beats.js';
import { createLipSync } from './lipsync.js';
import { buildRoom } from './room.js';
import { buildStyleA } from './creature_a.js';

const WHO = ['capybara', 'tortoise'];

export async function startPage(style) {
  window.READY = false;
  try {
    const Q = new URLSearchParams(location.search);
    const shot = await loadJSON(Q.get('shot') || 'shot.json');
    const cues = await loadJSON(Q.get('cues') || 'cues.json');
    const roomJson = await loadJSON(Q.get('room') || 'room.json');
    const stage = createStage(shot);
    const lip = createLipSync(cues), beats = createBeats(shot, cues);
    const R = await buildRoom(shot, roomJson, BASE);
    stage.scene.add(R.group);

    const creatures = {};
    if (style === 'a') {
      const def = await loadJSON(Q.get('stylea') || 'style-a.json');
      for (const who of WHO) creatures[who] = buildStyleA(who, def.creatures[who], shot);
    } else {
      const { buildStyleB, toonify } = await import('./style_b.js');
      const sb = await loadJSON(Q.get('style') || 'style-b.json');
      for (const who of WHO) creatures[who] = await buildStyleB(who, sb.creatures[who], shot, BASE);
      toonify(R.furniture, 0.008);                                            // furniture gets the same toon look and outline
    }
    for (const who of WHO) stage.scene.add(creatures[who].root);

    window.DUR = shot.dur;
    window.MOUTH = t => lip.MOUTH(t);
    window.setT = t => {
      stage.setCamera(t);
      const m = lip.MOUTH(t);
      for (const who of WHO) creatures[who].pose(t, beats.state(who, t), m[who]);
      stage.render();
    };
    // development helpers (read only; they change no state that setT depends on)
    window.INFO = { style, room: R.info, bones: Object.fromEntries(WHO.map(w => [w, creatures[w].bones || null])), clip: Object.fromEntries(WHO.map(w => [w, creatures[w].clip || null])), mouth: Object.fromEntries(WHO.map(w => [w, creatures[w].mouthInfo || null])), fit: Object.fromEntries(WHO.map(w => [w, creatures[w].fitScale || null])) };
    window.CREATURES = creatures; window.SCENE = stage.scene; window.CAMERA = stage.camera; window.RENDER = stage.render;
    // largest horizontal distance of any part of a creature from its mark at time t (the no-contact cylinder of shot.json, radius NO_CONTACT_RADIUS)
    window.REACH = (who, t) => {
      window.setT(t);
      const c = creatures[who].root, mark = new THREE.Vector3(c.position.x, 0, c.position.z), box = new THREE.Box3(), p = new THREE.Vector3();
      let far = 0, near = Infinity;
      c.updateMatrixWorld(true);
      c.traverse(o => {
        if (!o.isMesh || o.userData.isOutline) return;
        if (o.isSkinnedMesh) {                                   // skinned vertices (every 3rd one) in the current pose
          const P = o.geometry.attributes.position;
          for (let i = 0; i < P.count; i += 3) { o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld); far = Math.max(far, Math.hypot(p.x - mark.x, p.z - mark.z)); }
          return;
        }
        const P = o.geometry.attributes.position;                // plain meshes: every vertex
        for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); far = Math.max(far, Math.hypot(p.x - mark.x, p.z - mark.z)); }
      });
      return far;
    };
    window.NO_CONTACT_RADIUS = NO_CONTACT_RADIUS;
    window.setT(0);
    window.READY = true;
  } catch (e) { showError(e); }
}
