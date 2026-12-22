// Canvas helpers for printed paper.
import * as THREE from 'three';
import { rng } from './timing.js';

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
export const ctex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; return t; };
// name of a row or a line: the given name (0 is a name), or its number when it has none
export const label = (name, i) => String(name ?? '') || String(i);
// texture of a mark layer: redrawn each frame, no mipmaps
export const marktex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
export const spaced = (g, s, x, y, sp) => { g.letterSpacing = sp + 'px'; g.fillText(s, x + sp / 2, y); g.letterSpacing = '0px'; };
export function speck(g, w, h, seed, a) { const im = g.getImageData(0, 0, w, h), d = im.data, r = rng(seed); for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); }
export function fibres(g, w, h, seed, n, len, al) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = len * (.4 + r()); g.strokeStyle = r() < .5 ? `rgba(255,252,244,${al})` : `rgba(120,95,66,${al * .8})`; g.lineWidth = .8 + r(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + (r() - .5) * l * .4, y + Math.sin(a) * l * .5 + (r() - .5) * l * .4, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
// uneven thermal print: only dark pixels change
export function thermal(g, w, h, seed) { const r = rng(seed), im = g.getImageData(0, 0, w, h), d = im.data; for (let y = 0; y < h; y++) { const b = (r() - .5) * 16; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] < 150) { const n = b + (r() - .5) * 22 + 5; d[i] += n; d[i + 1] += n; d[i + 2] += n; } } } g.putImageData(im, 0, 0); }
// largest size, going down from `size` in steps of .5 to exactly `min`, at which width(size) <= max; an error when `min` is still too wide.
// A size that starts below `min` does not shrink.
export function fitSize(width, size, max, what = 'text', min = 8) { let f = size; while (f > min && width(f) > max) f = Math.max(min, f - .5); if (width(f) > max) throw new Error(`${what} does not fit: ${Math.ceil(width(f))} px at size ${f}, the limit is ${Math.floor(max)} px`); return f; }
