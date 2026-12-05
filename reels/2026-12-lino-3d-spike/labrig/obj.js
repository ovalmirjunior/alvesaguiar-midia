// Minimal OBJ reader (core three.js only; no MTL is read, the OP excluded .mtl files).
// Reads v, vt, vn and f (triangles or polygons, fan-triangulated; negative indices allowed). o, g, s, mtllib and comments are ignored.
// usemtl splits the faces into groups: one BufferGeometry with one group per material name (a name that returns later joins its first group),
// and the result carries `materialNames` (the usemtl names in group order) so a caller maps each name to a colour.
import * as THREE from 'three';

export function parseOBJ(text) {
  const V = [], VT = [], VN = [];
  const mats = new Map();                 // name -> {pos: [], nor: [], uv: []}
  let cur = null;
  const bucket = name => { if (!mats.has(name)) mats.set(name, { pos: [], nor: [], uv: [] }); return mats.get(name); };
  cur = bucket('default');
  let usedDefault = false;
  const idx = (s, n) => { const i = parseInt(s, 10); return i < 0 ? n + i : i - 1; };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line[0] === '#') continue;
    const p = line.split(/\s+/);
    switch (p[0]) {
      case 'v': V.push([+p[1], +p[2], +p[3]]); break;
      case 'vt': VT.push([+p[1], +p[2]]); break;
      case 'vn': VN.push([+p[1], +p[2], +p[3]]); break;
      case 'usemtl': cur = bucket(p.slice(1).join(' ')); break;
      case 'f': {
        usedDefault = usedDefault || cur === mats.get('default');
        const corners = p.slice(1).map(tok => {
          const [a, b, c] = tok.split('/');
          return { v: idx(a, V.length), t: b ? idx(b, VT.length) : -1, n: c ? idx(c, VN.length) : -1 };
        });
        for (let k = 1; k + 1 < corners.length; k++) {
          const tri = [corners[0], corners[k], corners[k + 1]];
          // flat normal for a corner without vn
          const a = V[tri[0].v], b = V[tri[1].v], c = V[tri[2].v];
          const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
          let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
          for (const q of tri) {
            cur.pos.push(...V[q.v]);
            if (q.n >= 0) cur.nor.push(...VN[q.n]); else cur.nor.push(nx, ny, nz);
            if (q.t >= 0) cur.uv.push(...VT[q.t]); else cur.uv.push(0, 0);
          }
        }
        break;
      }
      default: break;                      // o, g, s, mtllib, ...
    }
  }
  if (!usedDefault) mats.delete('default');
  const pos = [], nor = [], uv = [], groups = [], names = [];
  let start = 0;
  for (const [name, b] of mats) {
    if (!b.pos.length) continue;
    pos.push(...b.pos); nor.push(...b.nor); uv.push(...b.uv);
    const count = b.pos.length / 3;
    groups.push({ start, count, materialIndex: names.length }); names.push(name); start += count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (const gr of groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return { geometry: g, materialNames: names };
}

// Returns a Group holding one Mesh whose materials are MeshStandardMaterial (roughness 1, metalness 0, flat shading) named after the usemtl names.
export async function loadOBJ(url, { flatShading = true } = {}) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('OBJ not found (' + r.status + '): ' + url);
  const { geometry, materialNames } = parseOBJ(await r.text());
  const materials = materialNames.map(n => new THREE.MeshStandardMaterial({ name: n, color: 0xcccccc, roughness: 1, metalness: 0, flatShading }));
  const mesh = new THREE.Mesh(geometry, materials); mesh.name = url.split('/').pop();
  const g = new THREE.Group(); g.add(mesh);
  return { scene: g, materialNames };
}
