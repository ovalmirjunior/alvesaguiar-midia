// Minimal glTF 2.0 reader on core three.js (the vendored copy has no GLTFLoader and nothing may be installed).
// loadGLTF(url) -> { scene: Group, animations: AnimationClip[], nodes: Object3D[], json }
// Supports: .glb (JSON chunk and BIN chunk) and .gltf with external .bin or data: URIs; accessors (strided, normalized, sparse);
// meshes with POSITION, NORMAL, TEXCOORD_0, COLOR_0, JOINTS_0, WEIGHTS_0 and indices (triangles); materials (baseColorFactor, baseColorTexture from an
// embedded image or an external file, emissiveFactor, alphaMode, doubleSided); the node hierarchy with TRS or matrix; skins to SkinnedMesh and Skeleton
// (joint nodes become THREE.Bone); animations (translation, rotation, scale; LINEAR and STEP; CUBICSPLINE keeps the value of each key and is read as LINEAR).
// Not supported (a clear error is thrown): Draco, meshopt, KTX2/basis. Morph targets, cameras and lights are ignored.
// Choices for the flat-lit toon use: materials are MeshStandardMaterial with metalness 0 and the glTF roughness (no environment map exists, so a metal would render black).
// Animation tracks are bound by node name (sanitized as THREE.PropertyBinding does), so a clip read from one file can drive the skeleton of another file with the same bone names.
import * as THREE from 'three';

const ARR = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const UNSUPPORTED = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu'];
const FILTER = { 9728: THREE.NearestFilter, 9729: THREE.LinearFilter, 9984: THREE.NearestMipmapNearestFilter, 9985: THREE.LinearMipmapNearestFilter, 9986: THREE.NearestMipmapLinearFilter, 9987: THREE.LinearMipmapLinearFilter };
const WRAP = { 33071: THREE.ClampToEdgeWrapping, 33648: THREE.MirroredRepeatWrapping, 10497: THREE.RepeatWrapping };

const resolve = (base, uri) => /^(data:|blob:|https?:|\/)/.test(uri) ? uri : base + uri;

async function readBuffers(json, glbBin, baseUrl) {
  return Promise.all((json.buffers || []).map(async (b, i) => {
    if (b.uri === undefined) { if (i === 0 && glbBin) return glbBin; throw new Error('glTF buffer ' + i + ' has no uri and no GLB binary chunk'); }
    const r = await fetch(resolve(baseUrl, b.uri));
    if (!r.ok) throw new Error('glTF buffer not found (' + r.status + '): ' + resolve(baseUrl, b.uri));
    return r.arrayBuffer();
  }));
}

// returns {array, size, count}; normalized integer data is returned as Float32Array
function readAccessor(g, bufs, i, keepInt = false) {
  const a = g.accessors[i], size = NCOMP[a.type], T = ARR[a.componentType];
  let out = new T(a.count * size);
  if (a.bufferView !== undefined) {
    const bv = g.bufferViews[a.bufferView], buf = bufs[bv.buffer], bytes = T.BYTES_PER_ELEMENT, elem = size * bytes;
    const stride = bv.byteStride || elem, start = (bv.byteOffset || 0) + (a.byteOffset || 0);
    if (stride === elem && start % bytes === 0) out.set(new T(buf, start, a.count * size));
    else {
      const dv = new DataView(buf), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
      for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) out[k * size + c] = dv[get](start + k * stride + c * bytes, true);
    }
  }
  if (a.sparse) {
    const sp = a.sparse, ib = g.bufferViews[sp.indices.bufferView], vb = g.bufferViews[sp.values.bufferView];
    const IT = ARR[sp.indices.componentType];
    const ind = new IT(bufs[ib.buffer].slice((ib.byteOffset || 0) + (sp.indices.byteOffset || 0), (ib.byteOffset || 0) + (sp.indices.byteOffset || 0) + sp.count * IT.BYTES_PER_ELEMENT));
    const val = new T(bufs[vb.buffer].slice((vb.byteOffset || 0) + (sp.values.byteOffset || 0), (vb.byteOffset || 0) + (sp.values.byteOffset || 0) + sp.count * size * T.BYTES_PER_ELEMENT));
    for (let k = 0; k < sp.count; k++) for (let c = 0; c < size; c++) out[ind[k] * size + c] = val[k * size + c];
  }
  if (a.normalized && !keepInt && a.componentType !== 5126) {
    const f = new Float32Array(out.length), d = NORM[a.componentType];
    for (let k = 0; k < out.length; k++) f[k] = Math.max(out[k] / d, -1);
    out = f;
  }
  return { array: out, size, count: a.count };
}

async function readImage(g, bufs, baseUrl, i) {
  const im = g.images[i]; let blob;
  if (im.bufferView !== undefined) {
    const bv = g.bufferViews[im.bufferView];
    blob = new Blob([new Uint8Array(bufs[bv.buffer], bv.byteOffset || 0, bv.byteLength)], { type: im.mimeType || 'image/png' });
  } else {
    const r = await fetch(resolve(baseUrl, im.uri));
    if (!r.ok) throw new Error('glTF image not found (' + r.status + '): ' + resolve(baseUrl, im.uri));
    blob = await r.blob();
  }
  return createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

export async function loadGLTF(url) {
  const baseUrl = url.slice(0, url.lastIndexOf('/') + 1);
  const res = await fetch(url);
  if (!res.ok) throw new Error('glTF file not found (' + res.status + '): ' + url);
  let json, glbBin = null;
  const raw = await res.arrayBuffer();
  const head = new DataView(raw);
  if (raw.byteLength >= 12 && head.getUint32(0, true) === 0x46546C67) {            // 'glTF'
    if (head.getUint32(4, true) !== 2) throw new Error('GLB version is not 2: ' + url);
    let off = 12;
    while (off + 8 <= raw.byteLength) {
      const len = head.getUint32(off, true), type = head.getUint32(off + 4, true), data = off + 8;
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, data, len)));
      else if (type === 0x004E4942 && !glbBin) glbBin = raw.slice(data, data + len);
      off = data + len;                                                           // chunk lengths are already 4-byte padded
    }
    if (!json) throw new Error('GLB has no JSON chunk: ' + url);
  } else json = JSON.parse(new TextDecoder().decode(raw));
  if ((json.asset || {}).version !== '2.0') throw new Error('not a glTF 2.0 file: ' + url);
  for (const e of json.extensionsRequired || []) if (UNSUPPORTED.includes(e)) throw new Error('glTF extension not supported by this reader: ' + e);

  const bufs = await readBuffers(json, glbBin, baseUrl);

  // ---------- textures (cached per texture index and colour space)
  const texCache = new Map();
  const bitmaps = new Map();
  async function texture(ti, srgb) {
    const key = ti + (srgb ? 's' : 'l');
    if (texCache.has(key)) return texCache.get(key);
    const t = json.textures[ti];
    if (t.source === undefined) throw new Error('glTF texture ' + ti + ' has no image source (an extension image is not supported)');
    if (!bitmaps.has(t.source)) bitmaps.set(t.source, await readImage(json, bufs, baseUrl, t.source));
    const tex = new THREE.Texture(bitmaps.get(t.source));
    const s = t.sampler !== undefined ? json.samplers[t.sampler] : {};
    tex.flipY = false; tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.magFilter = FILTER[s.magFilter] || THREE.LinearFilter; tex.minFilter = FILTER[s.minFilter] || THREE.LinearMipmapLinearFilter;
    tex.wrapS = WRAP[s.wrapS] || THREE.RepeatWrapping; tex.wrapT = WRAP[s.wrapT] || THREE.RepeatWrapping;
    tex.anisotropy = 4; tex.needsUpdate = true;
    texCache.set(key, tex); return tex;
  }

  // ---------- materials
  const matCache = new Map();
  async function material(mi, vertexColors) {
    const key = mi + (vertexColors ? 'c' : '');
    if (matCache.has(key)) return matCache.get(key);
    let mat;
    if (mi === undefined) mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    else {
      const m = json.materials[mi], p = m.pbrMetallicRoughness || {};
      mat = new THREE.MeshStandardMaterial({ name: m.name || '', roughness: p.roughnessFactor ?? 1, metalness: 0 });
      const f = p.baseColorFactor || [1, 1, 1, 1];
      mat.color.setRGB(f[0], f[1], f[2], THREE.LinearSRGBColorSpace); mat.opacity = f[3];
      if (p.baseColorTexture) mat.map = await texture(p.baseColorTexture.index, true);
      if (m.emissiveFactor) mat.emissive.setRGB(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2], THREE.LinearSRGBColorSpace);
      if (m.emissiveTexture) { mat.emissiveMap = await texture(m.emissiveTexture.index, true); if (!m.emissiveFactor) mat.emissive.set(0xffffff); }
      if (m.alphaMode === 'BLEND') mat.transparent = true;
      if (m.alphaMode === 'MASK') mat.alphaTest = m.alphaCutoff ?? 0.5;
      if (m.doubleSided) mat.side = THREE.DoubleSide;
    }
    if (vertexColors) mat.vertexColors = true;
    matCache.set(key, mat); return mat;
  }

  // ---------- nodes (a joint node becomes a THREE.Bone)
  const joints = new Set();
  for (const s of json.skins || []) for (const j of s.joints) joints.add(j);
  const nodes = (json.nodes || []).map((n, i) => {
    const o = joints.has(i) ? new THREE.Bone() : new THREE.Object3D();
    o.name = THREE.PropertyBinding.sanitizeNodeName(n.name || '');
    o.userData.gltfName = n.name || '';
    if (n.matrix) { o.matrix.fromArray(n.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); }
    else {
      if (n.translation) o.position.fromArray(n.translation);
      if (n.rotation) o.quaternion.fromArray(n.rotation);
      if (n.scale) o.scale.fromArray(n.scale);
    }
    return o;
  });
  (json.nodes || []).forEach((n, i) => (n.children || []).forEach(c => nodes[i].add(nodes[c])));

  // ---------- meshes
  async function primitive(prim, skinned, name) {
    if ((prim.mode ?? 4) !== 4) throw new Error('glTF primitive mode ' + prim.mode + ' is not supported (triangles only)');
    const A = prim.attributes, geo = new THREE.BufferGeometry();
    const pos = readAccessor(json, bufs, A.POSITION); geo.setAttribute('position', new THREE.BufferAttribute(pos.array, 3));
    if (A.NORMAL !== undefined) geo.setAttribute('normal', new THREE.BufferAttribute(readAccessor(json, bufs, A.NORMAL).array, 3));
    if (A.TEXCOORD_0 !== undefined) geo.setAttribute('uv', new THREE.BufferAttribute(readAccessor(json, bufs, A.TEXCOORD_0).array, 2));
    let colors = false;
    if (A.COLOR_0 !== undefined) { const c = readAccessor(json, bufs, A.COLOR_0); geo.setAttribute('color', new THREE.BufferAttribute(c.array, c.size)); colors = true; }
    if (prim.indices !== undefined) {
      const ix = readAccessor(json, bufs, prim.indices, true).array;
      geo.setIndex(new THREE.BufferAttribute(ix instanceof Uint32Array ? ix : new Uint16Array(ix), 1));
    }
    if (A.NORMAL === undefined) geo.computeVertexNormals();
    if (skinned && A.JOINTS_0 !== undefined && A.WEIGHTS_0 !== undefined) {
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(readAccessor(json, bufs, A.JOINTS_0, true).array), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(readAccessor(json, bufs, A.WEIGHTS_0).array, 4));
    }
    const mat = await material(prim.material, colors);
    const mesh = (skinned && geo.attributes.skinIndex) ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
    mesh.name = name; if (mesh.isSkinnedMesh) { mesh.normalizeSkinWeights(); mesh.frustumCulled = false; }
    return mesh;
  }
  const skinnedMeshes = [];
  for (let i = 0; i < (json.nodes || []).length; i++) {
    const n = json.nodes[i];
    if (n.mesh === undefined) continue;
    const m = json.meshes[n.mesh];
    for (let k = 0; k < m.primitives.length; k++) {
      const mesh = await primitive(m.primitives[k], n.skin !== undefined, (m.name || 'mesh' + n.mesh) + (m.primitives.length > 1 ? '_' + k : ''));
      nodes[i].add(mesh);
      if (mesh.isSkinnedMesh) skinnedMeshes.push({ mesh, skin: n.skin });
    }
  }

  // ---------- scene
  const scene = new THREE.Group(); scene.name = 'gltf';
  const sc = (json.scenes || [])[json.scene ?? 0];
  let roots = sc ? sc.nodes : (json.nodes || []).map((_, i) => i).filter(i => !(json.nodes || []).some(n => (n.children || []).includes(i)));
  for (const r of roots) scene.add(nodes[r]);
  scene.updateMatrixWorld(true);

  // ---------- skins
  const skeletons = new Map();
  for (const { mesh, skin } of skinnedMeshes) {
    if (!skeletons.has(skin)) {
      const s = json.skins[skin], bones = s.joints.map(j => nodes[j]), inv = [];
      const ibm = s.inverseBindMatrices !== undefined ? readAccessor(json, bufs, s.inverseBindMatrices).array : null;
      for (let k = 0; k < bones.length; k++) inv.push(ibm ? new THREE.Matrix4().fromArray(ibm, k * 16) : new THREE.Matrix4());
      skeletons.set(skin, new THREE.Skeleton(bones, inv));
    }
    mesh.bind(skeletons.get(skin), mesh.matrixWorld);
  }

  // ---------- animations
  const animations = (json.animations || []).map((an, ai) => {
    const tracks = [];
    for (const ch of an.channels) {
      const sampler = an.samplers[ch.sampler], node = nodes[ch.target.node], path = ch.target.path;
      if (!node || path === 'weights') continue;
      const times = readAccessor(json, bufs, sampler.input).array;
      let vals = readAccessor(json, bufs, sampler.output).array;
      const interp = sampler.interpolation || 'LINEAR', comp = path === 'rotation' ? 4 : 3;
      if (interp === 'CUBICSPLINE') {                                              // keep the value of each key (the middle of in-tangent, value, out-tangent)
        const v = new Float32Array(times.length * comp);
        for (let k = 0; k < times.length; k++) for (let c = 0; c < comp; c++) v[k * comp + c] = vals[(k * 3 + 1) * comp + c];
        vals = v;
      }
      const target = node.name || node.uuid;
      const mode = interp === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear;
      if (path === 'rotation') tracks.push(new THREE.QuaternionKeyframeTrack(target + '.quaternion', times, vals, mode));
      else tracks.push(new THREE.VectorKeyframeTrack(target + (path === 'translation' ? '.position' : '.scale'), times, vals, mode));
    }
    return new THREE.AnimationClip(an.name || 'clip' + ai, -1, tracks);
  });

  return { scene, animations, nodes, json };
}
