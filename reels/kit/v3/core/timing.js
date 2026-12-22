// Time helpers. Everything here is pure: the same input always gives the same output.
export const D2R = Math.PI / 180;
export const sat = x => Math.min(1, Math.max(0, x));
export const ss = x => { x = sat(x); return x * x * x * (x * (6 * x - 15) + 10); };
// every value is a number (null, a missing value and a text are not); `most` with room for the last digit of a decimal limit
export const nums = (...a) => a.every(Number.isFinite);
export const upTo = (x, most) => x >= 0 && x <= most + 1e-9;
export const lerp = (a, b, k) => a + (b - a) * k;
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// GLSL float literal
export const fnum = x => { const s = String(+x.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };
export const fvec3 = a => `vec3(${a.map(fnum).join(',')})`;
