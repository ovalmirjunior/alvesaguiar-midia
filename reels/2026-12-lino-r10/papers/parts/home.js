// The lights of the kit in a plain warm room, not in the bar: same as home() in objects/main.js, so that all scenes share one place.
// pool: centre [x, z] in cm of the lit circle. wide: below 1 makes the circle wider.
import * as THREE from 'three';
import { sat, bar } from 'kit3/kit.js';

export function home({ pool: at = [.5, 8], wide = 1 } = {}) {
  const b = bar({ pool: at });
  const sky = () => { const w = 256, h = 128, f = new Uint16Array(w * h * 4), g = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const az = (x / w - .5) * 80, el = (y / h - .5) * 40, fade = sat(Math.min(x, w - 1 - x) / 24) * sat(Math.min(y, h - 1 - y) / 16), l = .42 * g(az, el, -19, 9, 13, 8), c = .45 * g(az, el, 27, 8, 11, 13), i = (y * w + x) * 4;
      [l * 1 + c * .9 + .030, l * .56 + c * .72 + .020, l * .22 + c * .48 + .011].forEach((v, k) => { f[i + k] = THREE.DataUtils.toHalfFloat(v * fade); }); f[i + 3] = 15360; }
    const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const pool = `${b.pool})*float(${wide.toFixed(3)}`, decl = b.decl.replace('vec3(.74,.86,1.)*3.6', 'vec3(.80,.87,1.)*2.0'); if (decl === b.decl) throw new Error('the kit light changed');
  return { ...b, pool, decl, uniforms: () => ({ ...b.uniforms(), tEnv: sky() }) };
}
