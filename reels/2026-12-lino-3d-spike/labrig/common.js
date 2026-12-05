// Shared page code of a.html and b.html: renderer, light, camera keys, the page contract.
// Page contract (as the desk kit): window.DUR (10.0), window.setT(t) (poses and renders the frame for time t; the frame depends only on t),
// window.READY (true after every asset loaded and the first frame rendered), window.MOUTH(t) -> {capybara, tortoise} (0 to 1).
import * as THREE from 'three';
import { sm } from './beats.js';

export const BASE = '/2026-12-lino-3d-spike/';          // the spike folder as served (root = reels/)
export const W = 1080, H = 1920;

export async function loadJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('missing file (' + r.status + '): ' + url);
  return r.json();
}

// a clear on-page error text; READY stays false
export function showError(err) {
  const msg = (err && err.message) ? err.message : String(err);
  console.error('PAGE ERROR: ' + msg);
  window.ERROR = msg;
  let d = document.getElementById('err');
  if (!d) { d = document.createElement('pre'); d.id = 'err'; document.body.appendChild(d); }
  d.textContent = 'ERROR\n' + msg;
}

export function createStage(shot) {
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x0A0C10, 1);
  const scene = new THREE.Scene();

  // ---------- light (shot.json "light": starting values; ?k= ?f= ?a= scale the three intensities while tuning)
  const Q = new URLSearchParams(location.search), L = shot.light;
  const key = new THREE.DirectionalLight(L.key.color, L.key.intensity * +(Q.get('k') || 1));
  key.position.fromArray(L.key.pos); key.target.position.set(0, 1.0, -1.2);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  const sc = key.shadow.camera; sc.left = -4.2; sc.right = 4.2; sc.top = 4.2; sc.bottom = -4.2; sc.near = 0.5; sc.far = 16;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  const fill = new THREE.DirectionalLight(L.fill.color, L.fill.intensity * +(Q.get('f') || 1));
  fill.position.fromArray(L.fill.pos); fill.target.position.set(0, 1.0, -1.2);
  const amb = new THREE.AmbientLight(L.ambient.color, L.ambient.intensity * +(Q.get('a') || 1));
  scene.add(key, key.target, fill, fill.target, amb);

  // ---------- camera: two keys, one eased move over the whole shot (smoothstep), no cut, no shake
  const camera = new THREE.PerspectiveCamera(shot.camera[0].fov_deg, W / H, 0.1, 40);
  const [c0, c1] = shot.camera;
  function setCamera(t) {
    const k = sm((t - c0.t) / (c1.t - c0.t));
    const lerp3 = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
    camera.position.fromArray(lerp3(c0.pos, c1.pos));
    camera.fov = c0.fov_deg + (c1.fov_deg - c0.fov_deg) * k; camera.updateProjectionMatrix();
    camera.lookAt(new THREE.Vector3().fromArray(lerp3(c0.look, c1.look)));
  }
  return { renderer, scene, camera, setCamera, render: () => renderer.render(scene, camera) };
}
