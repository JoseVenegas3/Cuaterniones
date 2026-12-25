// Álgebra de actitud. Sin dependencias: se usa igual en el navegador y en Node.
//
// CONVENCIÓN DEL NÚCLEO (Markley y Crassidis)
//   q = [q1, q2, q3, q4], con el ESCALAR AL FINAL.
//   q = [e·sen(θ/2); cos(θ/2)]
//   A(q) lleva componentes del marco de referencia al marco del cuerpo: v_B = A(q) v_R.
//   producto(p, q) es p ⊗ q, y cumple A(p ⊗ q) = A(p) A(q).
//
// El producto de Hamilton (el de i² = j² = k² = ijk = −1, usado en las lecciones y
// en MATLAB) es el mismo con los factores al revés: hamilton(p, q) = q ⊗ p.

export const punto = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export const norma = (a) => Math.sqrt(punto(a, a));
export const escalar = (k, a) => { const r = new Array(a.length); for (let i = 0; i < a.length; i++) r[i] = k * a[i]; return r; };
export const suma = (a, b) => { const r = new Array(a.length); for (let i = 0; i < a.length; i++) r[i] = a[i] + b[i]; return r; };
export const resta = (a, b) => { const r = new Array(a.length); for (let i = 0; i < a.length; i++) r[i] = a[i] - b[i]; return r; };
export const cruz = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const matvec = (M, v) => M.map((f) => punto(f, v));
export const transpuesta = (M) => M[0].map((_, j) => M.map((f) => f[j]));
export function matmul(A, B) {
  const n = A.length, m = B.length, p = B[0].length, C = new Array(n);
  for (let i = 0; i < n; i++) {
    const f = A[i], g = new Array(p);
    for (let j = 0; j < p; j++) { let s = 0; for (let k = 0; k < m; k++) s += f[k] * B[k][j]; g[j] = s; }
    C[i] = g;
  }
  return C;
}

export function unitario(a) {
  const n = norma(a);
  if (n === 0) throw new RangeError('No se puede normalizar un vector nulo');
  return escalar(1 / n, a);
}

/** p ⊗ q en el orden de Markley y Crassidis: A(p ⊗ q) = A(p) A(q). */
export function producto(p, q) {
  const [p1, p2, p3, p4] = p;
  const [q1, q2, q3, q4] = q;
  // vector: p4·qv + q4·pv − pv × qv ;  escalar: p4·q4 − pv·qv
  return [
    p4 * q1 + q4 * p1 - (p2 * q3 - p3 * q2),
    p4 * q2 + q4 * p2 - (p3 * q1 - p1 * q3),
    p4 * q3 + q4 * p3 - (p1 * q2 - p2 * q1),
    p4 * q4 - p1 * q1 - p2 * q2 - p3 * q3,
  ];
}

/** Producto de Hamilton, el de quatmultiply en MATLAB (salvo el orden de los datos). */
export const hamilton = (p, q) => producto(q, p);

export const conjugado = ([a, b, c, d]) => [-a, -b, -c, d];

export function desdeEjeAngulo(eje, angulo) {
  const e = unitario(eje);
  return [...escalar(Math.sin(angulo / 2), e), Math.cos(angulo / 2)];
}

/** Ángulo principal en [0, π] y su eje. q y −q dan el mismo resultado. */
export function aEjeAngulo(q) {
  const u = unitario(q);
  const s = u[3] < 0 ? -1 : 1;
  const v = escalar(s, u.slice(0, 3));
  const n = norma(v);
  const angulo = 2 * Math.atan2(n, s * u[3]);
  return { eje: n < 1e-12 ? [0, 0, 1] : escalar(1 / n, v), angulo };
}

/** Matriz de actitud A(q) = (q4² − |qv|²) I − 2 q4 [qv×] + 2 qv qvᵀ. */
export function matrizActitud([x, y, z, w]) {
  return [
    [x * x - y * y - z * z + w * w, 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), -x * x + y * y - z * z + w * w, 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), -x * x - y * y + z * z + w * w],
  ];
}

/** Matriz de actitud → cuaternión, por el elemento de mayor módulo (método de Shepperd). */
export function desdeMatriz(A) {
  const t = A[0][0] + A[1][1] + A[2][2];
  const c = [A[0][0], A[1][1], A[2][2], t];
  const m = c.indexOf(Math.max(...c));
  let q;
  if (m === 3) q = [A[1][2] - A[2][1], A[2][0] - A[0][2], A[0][1] - A[1][0], 1 + t];
  else if (m === 0) q = [1 + 2 * A[0][0] - t, A[0][1] + A[1][0], A[0][2] + A[2][0], A[1][2] - A[2][1]];
  else if (m === 1) q = [A[1][0] + A[0][1], 1 + 2 * A[1][1] - t, A[1][2] + A[2][1], A[2][0] - A[0][2]];
  else q = [A[2][0] + A[0][2], A[2][1] + A[1][2], 1 + 2 * A[2][2] - t, A[0][1] - A[1][0]];
  return unitario(q);
}

/** Secuencia 3-2-1 (ZYX) → cuaternión. Equivale a angle2quat(guiñada, cabeceo, alabeo). */
export function desdeEuler321(guinada, cabeceo, alabeo) {
  const qz = desdeEjeAngulo([0, 0, 1], guinada);
  const qy = desdeEjeAngulo([0, 1, 0], cabeceo);
  const qx = desdeEjeAngulo([1, 0, 0], alabeo);
  return producto(qx, producto(qy, qz)); // A = A1(alabeo) A2(cabeceo) A3(guiñada)
}

/** Cuaternión → 3-2-1. Cerca de ±90° de cabeceo la guiñada y el alabeo dejan de ser únicos. */
export function aEuler321(q) {
  const A = matrizActitud(unitario(q));
  const s = Math.max(-1, Math.min(1, -A[0][2]));
  const cabeceo = Math.asin(s);
  const singular = Math.abs(s) > 0.99999;
  if (singular) return { guinada: Math.atan2(-A[1][0], A[1][1]), cabeceo, alabeo: 0, singular };
  return {
    guinada: Math.atan2(A[0][1], A[0][0]),
    cabeceo,
    alabeo: Math.atan2(A[1][2], A[2][2]),
    singular,
  };
}

/** Cinemática: q̇ = ½ [ω; 0] ⊗ q, con ω en ejes del cuerpo. */
export const derivada = (q, w) => escalar(0.5, producto([w[0], w[1], w[2], 0], q));

/** Error δq = q ⊗ q_ref⁻¹: la rotación que lleva de la actitud deseada a la actual. */
export const error = (q, ref) => producto(q, conjugado(ref));

// Orden de los datos: MATLAB pone el escalar primero.
export const aMatlab = ([x, y, z, w]) => [w, x, y, z];
export const desdeMatlab = ([w, x, y, z]) => [x, y, z, w];

/** Proyección estereográfica de S³ desde −1 al espacio de los imaginarios puros. */
export function estereografica([x, y, z, w]) {
  const d = 1 + w;
  return d < 1e-9 ? null : [x / d, y / d, z / d];
}
