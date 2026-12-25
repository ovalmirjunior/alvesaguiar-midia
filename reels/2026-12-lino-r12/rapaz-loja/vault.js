// The outer form of a real brain case as 45 numbers: the distance from one centre to the surface for each direction (even spherical harmonics up to degree 8).
// Measured on BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0, and changed to the mean size of Brazilian men: 180.5 mm long, 136 mm wide (Table 5 of doi 10.33448/rsd-v10i10.18760).
// The same left and right; the small differences of a person stand in head.js (asym).
export const C = [0, 2.95, -0.45];
const K = [      // one row for each order m, with the degrees l = m .. 8
  [1.24828, -0.150568, -0.0560829, -0.000865769, -0.0116787, 0.0120599, -0.01665, 0.00182456, 0.00618773],
  [0.0408521, -0.0242436, 0.0202715, -0.000998217, -0.00478312, -0.000570414, 0.00188922, -0.000228744],
  [0.0628252, -0.00454211, -0.00148613, 0.000648269, 0.000116511, -0.000409378, -0],
  [-0.00364254, -3.91115e-05, -0.000150033, 3.73161e-05, 3.5762e-07, 1.56004e-05],
  [8.69018e-05, -4.30727e-05, -8.63901e-06, 2.81547e-06, -3.1922e-06],
  [3.96608e-06, 2.75479e-07, -3.76395e-07, -1.27647e-08],
  [-1.29933e-06, -1.95801e-10, 3.71867e-08],
  [1.20359e-09, -3.06383e-09],
  [-3.57447e-09]];
export function radius(ux, uy, uz) {      // u: a direction of length 1
  let s = 0, re = 1, im = 0, pm = 1;       // re + i im = (uz + i ux)^m; pm: the first Legendre value of the row, without its sine
  for (let m = 0; m <= 8; m++) {
    let a = 0, b = pm, t = K[m][0] * b;
    for (let l = m + 1; l <= 8; l++) { const c = (uy * (2 * l - 1) * b - (l + m - 1) * a) / (l - m); a = b; b = c; t += K[m][l - m] * c; }
    s += t * re; const r1 = re * uz - im * ux; im = re * ux + im * uz; re = r1; pm *= -(2 * m + 1);
  }
  return s;
}
export function brain(x, y, z) { const a = x - C[0], b = y - C[1], c = z - C[2], r = Math.sqrt(a * a + b * b + c * c); return r < 0.05 ? -1 : r - radius(a / r, b / r, c / r); }      // under 0 inside
