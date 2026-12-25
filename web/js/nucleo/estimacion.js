// Sensores, determinación estática (TRIAD y método q) y filtro de Kalman multiplicativo.
//
// Convención de error, la de Markley y Crassidis:  A_real = (I − [δϑ×]) A_estimada,
// con δϑ en radianes y en ejes del cuerpo.  El estado del filtro es [δϑ; Δβ].
import {
  cruz, desdeEjeAngulo, desdeMatriz, error, escalar, matmul, matrizActitud,
  matvec, norma, producto, punto, resta, suma, transpuesta, unitario,
} from './cuaternion.js';
import { ambiente, dinamica, RUEDAS, torques } from './simulacion.js';

const GRADO = Math.PI / 180, SEGUNDO = GRADO / 3600;
export const EXACTA = 0, TRIAD = 1, METODO_Q = 2, MEKF = 3;
const eye = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
const skew = ([x, y, z]) => [[0, -z, y], [z, 0, -x], [-y, x, 0]];
const mas = (A, B, k = 1) => A.map((f, i) => f.map((v, j) => v + k * B[i][j]));

export function inversa3(M) {
  const c = [cruz(M[1], M[2]), cruz(M[2], M[0]), cruz(M[0], M[1])];
  const d = punto(M[0], c[0]);
  return transpuesta(c).map((f) => f.map((v) => v / d));
}

// ---- Ruido reproducible -------------------------------------------------------
/** N filas de 15 normales estándar: giróscopo (3), sesgo (3), magnetómetro (3), Sol (3), estrellas (3). */
export function generarRuido(N, semilla) {
  let a = semilla >>> 0;
  const u = () => { // mulberry32
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let guardado = null;
  const normal = () => {
    if (guardado !== null) { const g = guardado; guardado = null; return g; }
    const r = Math.sqrt(-2 * Math.log(1 - u())), f = 2 * Math.PI * u();
    guardado = r * Math.sin(f);
    return r * Math.cos(f);
  };
  return Array.from({ length: N }, () => Array.from({ length: 15 }, normal));
}

// ---- Determinación con dos vectores -------------------------------------------
/** TRIAD: confía por completo en el primer par (b1, r1) y usa el segundo solo para el giro restante. */
export function triad(b1, b2, r1, r2) {
  const base = (u, v) => { const x = unitario(u), y = unitario(cruz(u, v)); return [x, y, cruz(x, y)]; };
  return desdeMatriz(matmul(transpuesta(base(b1, b2)), base(r1, r2)));
}

const det3 = (m) => punto(m[0], cruz(m[1], m[2]));

/**
 * Método q de Davenport: minimiza la función de Wahba ½ Σ aᵢ |bᵢ − A rᵢ|².
 * El autovalor mayor de K se busca con Newton desde Σaᵢ, como en QUEST; el autovector
 * sale de la adjunta de K − λI, que no tiene la singularidad de QUEST en 180°.
 */
export function metodoQ(b, r, pesos) {
  const B = eye(3).map((f) => f.map(() => 0));
  b.forEach((bi, n) => bi.forEach((x, i) => r[n].forEach((y, j) => { B[i][j] += pesos[n] * x * y; })));
  const tr = B[0][0] + B[1][1] + B[2][2];
  const z = [B[1][2] - B[2][1], B[2][0] - B[0][2], B[0][1] - B[1][0]];
  const K = [0, 1, 2].map((i) => [...[0, 1, 2].map((j) => B[i][j] + B[j][i] - (i === j ? tr : 0)), z[i]]);
  K.push([...z, tr]);
  const menor = (M, i, j) => det3(M.filter((_, a) => a !== i).map((f) => f.filter((_, c) => c !== j)));
  const det4 = (M) => M[0].reduce((s, v, j) => s + (j % 2 ? -1 : 1) * v * menor(M, 0, j), 0);
  // Polinomio característico de K (traza nula): λ⁴ + c2 λ² + c1 λ + c0.
  let c2 = 0;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) c2 += K[i][i] * K[j][j] - K[i][j] ** 2;
  const c1 = -[0, 1, 2, 3].reduce((s, i) => s + menor(K, i, i), 0), c0 = det4(K);
  let l = pesos.reduce((s, a) => s + a, 0);
  for (let i = 0; i < 30; i++) {
    const paso = (((l * l + c2) * l + c1) * l + c0) / ((4 * l * l + 2 * c2) * l + c1);
    if (!Number.isFinite(paso)) break;
    l -= paso;
    if (Math.abs(paso) < 1e-15 * Math.abs(l)) break;
  }
  const M = K.map((f, i) => f.map((v, j) => v - (i === j ? l : 0)));
  const ad = M.map((_, i) => M.map((_, j) => ((i + j) % 2 ? -1 : 1) * menor(M, i, j)));
  return unitario(ad.reduce((m, f) => (norma(f) > norma(m) ? f : m)));
}

/** Covarianza del error de actitud del estimador óptimo de Wahba: [Σ (I − b bᵀ)/σ²]⁻¹. */
export function covarianzaVectores(b, sigmas) {
  const F = eye(3).map((f) => f.map(() => 0));
  b.forEach((v, n) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) F[i][j] += ((i === j ? 1 : 0) - v[i] * v[j]) / sigmas[n] ** 2; });
  return inversa3(F);
}

// ---- Filtro de Kalman multiplicativo --------------------------------------------
/** Matriz de transición de [δϑ; Δβ] para velocidad angular constante durante dt. */
export function transicion(w, dt) {
  const W = skew(w), W2 = matmul(W, W), n = norma(w), a = n * dt;
  const [s, c, d] = a > 1e-4
    ? [Math.sin(a) / n, (1 - Math.cos(a)) / n ** 2, (a - Math.sin(a)) / n ** 3]
    : [dt * (1 - a * a / 6), (dt * dt / 2) * (1 - a * a / 12), (dt ** 3 / 6) * (1 - a * a / 20)];
  const I = eye(3);
  const F11 = mas(mas(I, W, -s), W2, c), F12 = mas(mas(W.map((f) => f.map((v) => c * v)), I, -dt), W2, -d);
  return [...F11.map((f, i) => [...f, ...F12[i]]), ...I.map((f) => [0, 0, 0, ...f])];
}

export function propagarMEKF(f, wMedida, dt, s) {
  const w = resta(wMedida, f.beta), a = norma(w) * dt;
  const q = a > 0 ? unitario(producto(desdeEjeAngulo(w, a), f.q)) : f.q;
  const F = transicion(w, dt), P = matmul(matmul(F, f.P), transpuesta(F));
  const v = s.giroSigmaV ** 2, u = s.giroSigmaU ** 2;
  for (let i = 0; i < 3; i++) {
    P[i][i] += v * dt + (u * dt ** 3) / 3;
    P[i][i + 3] -= (u * dt ** 2) / 2;
    P[i + 3][i] -= (u * dt ** 2) / 2;
    P[i + 3][i + 3] += u * dt;
  }
  return { q, beta: f.beta, P, w };
}

/** Cada medida trae H (3×3, respecto de δϑ), el residuo y, y sus varianzas R (3). */
export function actualizarMEKF(f, medidas) {
  let P = f.P, dx = [0, 0, 0, 0, 0, 0], nis = 0;
  for (const { H, y, R } of medidas) {
    const H6 = H.map((h) => [...h, 0, 0, 0]), PHt = matmul(P, transpuesta(H6));
    const S = matmul(H6, PHt).map((h, i) => h.map((v, j) => v + (i === j ? R[i] : 0)));
    const Si = inversa3(S), K = matmul(PHt, Si), v = resta(y, matvec(H6, dx));
    nis += punto(v, matvec(Si, v)); // residuo en unidades de lo esperado
    dx = suma(dx, matvec(K, v));
    const M = mas(eye(6), matmul(K, H6), -1);
    // Forma de Joseph: mantiene P simétrica y positiva.
    P = mas(matmul(matmul(M, P), transpuesta(M)), matmul(K.map((k) => k.map((v, j) => v * R[j])), transpuesta(K)));
  }
  // Reinicio: el error estimado pasa al cuaternión y δϑ vuelve a cero.
  const q = unitario(suma(f.q, escalar(0.5, producto([dx[0], dx[1], dx[2], 0], f.q))));
  const beta = suma(f.beta, dx.slice(3));
  return { ...f, q, beta, P, nis, w: suma(f.w ?? [0, 0, 0], resta(f.beta, beta)) };
}

export const medidaVector = (q, b, r, sigma) => {
  const h = matvec(matrizActitud(q), r);
  return { H: skew(h), y: resta(b, h), R: [sigma ** 2, sigma ** 2, sigma ** 2] };
};
export function medidaCuaternion(q, qMedido, sigmas) {
  const d = error(qMedido, q), s = d[3] < 0 ? -2 : 2;
  return { H: eye(3), y: escalar(s, d.slice(0, 3)), R: sigmas.map((x) => x ** 2) };
}
/** δϑ entre la actitud real y la estimada, en radianes. */
export const errorActitud = (real, estimada) => {
  const d = error(real, estimada), n = norma(d.slice(0, 3));
  return n < 1e-15 ? [0, 0, 0] : escalar((2 * Math.atan2(n, Math.abs(d[3])) * (d[3] < 0 ? -1 : 1)) / n, d.slice(0, 3));
};

/** Hacia dónde mira la cámara (+z del cuerpo) respecto de la referencia: desvío exacto y dirección en x, y. */
export function miraCamara(q, qRef) {
  const [x, y, z] = matrizActitud(error(q, qRef))[2], r = Math.hypot(x, y);
  return { angulo: Math.atan2(r, z), direccion: r < 1e-15 ? [0, 0] : [x / r, y / r] };
}

// ---- Sensores ----------------------------------------------------------------------
/** Mediciones de la muestra k. giro: integral de ω en el último intervalo; z: 15 normales estándar. */
export function medir(k, q, w, giro, beta, z, Bi, sol, usarEstrellas, Ts, s) {
  let wGiro;
  if (k === 0) {
    beta = escalar(s.sesgoInicialGrados * GRADO, z.slice(0, 3));
    wGiro = suma(w, beta);
  } else {
    // Giróscopo integrador con sesgo de camino aleatorio (modelo de Farrenkopf).
    const previa = beta;
    beta = suma(beta, escalar(s.giroSigmaU * Math.sqrt(Ts), z.slice(3, 6)));
    const sg = Math.sqrt(s.giroSigmaV ** 2 / Ts + (s.giroSigmaU ** 2 * Ts) / 12);
    wGiro = [0, 1, 2].map((i) => giro[i] / Ts + (previa[i] + beta[i]) / 2 + sg * z[i]);
  }
  const A = matrizActitud(q), B = norma(Bi);
  const bMag = suma(matvec(A, escalar(1 / B, Bi)), escalar(s.magSigma / B, z.slice(6, 9)));
  const bSol = unitario(suma(matvec(A, sol), escalar(s.solSigmaGrados * GRADO, z.slice(9, 12))));
  const dE = [0, 1, 2].map((i) => s.estrellasSigmaSegundos[i] * SEGUNDO * z[12 + i]);
  const qEst = unitario(producto([...escalar(0.5, dE), 1], q));
  const hayEst = !!usarEstrellas && norma(w) < s.estrellasGiroMaxGrados * GRADO && k > 0;
  return { beta, wGiro, bMag, bSol, qEst, hayEst };
}

// ---- Campo de visión del rastreador ------------------------------------------------
const angulo = (a, b) => Math.acos(Math.max(-1, Math.min(1, punto(a, b))));
/** Dirección en ejes del cuerpo: azimut desde x′ hacia y′, elevación hacia z′. En grados. */
export const direccion = ([az, el]) => [Math.cos(el * GRADO) * Math.cos(az * GRADO), Math.cos(el * GRADO) * Math.sin(az * GRADO), Math.sin(el * GRADO)];
/** Radio angular de la Tierra visto desde una distancia r a su centro. */
export const radioTierra = (r, Re) => Math.asin(Re / r);

/**
 * Se encandila si el Sol queda a menos de exclusion.sol de su eje, o si el borde de la Tierra queda a
 * menos de exclusion.tierra (grados). En la sombra el Sol no molesta; la Tierra tapa siempre.
 * sol y nadir: unitarios, en los mismos ejes que eje. Los ángulos se devuelven en radianes.
 */
export function rastreadorVe(eje, sol, nadir, luz, rho, exclusion) {
  const aSol = angulo(eje, sol), aBorde = angulo(eje, nadir) - rho;
  const tapaSol = luz && aSol < exclusion.sol * GRADO, tapaTierra = aBorde < exclusion.tierra * GRADO;
  return { ve: !tapaSol && !tapaTierra, tapaSol, tapaTierra, aSol, aBorde };
}

// ---- Lazo completo ---------------------------------------------------------------
/** Planta continua (RK4) + sensores, estimador y control muestreados cada Ts. */
export function simularADCS(cfg, sat, orb, ruido) {
  const { Ts } = cfg, N = Math.round(cfg.duracion / Ts), s = cfg.sensores;
  if (cfg.eclipseDesde <= 0 && cfg.eclipseHasta > 0) throw new RangeError('El eclipse no puede empezar en t = 0: sin Sol no hay actitud inicial');
  ruido ??= generarRuido(N + 1, cfg.semilla);
  const planta = { modo: RUEDAS, gradiente: 1, kp: cfg.kp, kd: cfg.kd, k: 0, caminoCorto: 1, qRef: unitario(cfg.qRef) };
  const sol = unitario(cfg.sol), sSol = s.solSigmaGrados * GRADO, sEst = s.estrellasSigmaSegundos.map((x) => x * SEGUNDO);
  const kR = 1 / cfg.confianza; // confianza > 1: el filtro cree que los sensores son mejores de lo que son

  let x = [...unitario(cfg.q0), ...cfg.w0, 0, 0, 0, 0, 0, 0]; // q, ω, h, ∫ω dt
  let beta = [0, 0, 0], filtro = null, wGiro, qTriad = null, qQ = null;
  const filas = [];

  for (let k = 0; k <= N; k++) {
    const t = k * Ts, z = ruido[k], amb = ambiente(t, orb);
    const q = x.slice(0, 4), w = x.slice(4, 7);
    const B = norma(amb.B), rB = escalar(1 / B, amb.B), sMag = s.magSigma / B;
    const haySol = !(t >= cfg.eclipseDesde && t < cfg.eclipseHasta);
    const med = medir(k, q, w, x.slice(10, 13), beta, z, amb.B, sol, cfg.usarEstrellas, Ts, s);
    const { bMag, bSol, qEst, hayEst } = med;
    beta = med.beta; wGiro = med.wGiro;

    if (haySol) {
      const uMag = unitario(bMag);
      qTriad = triad(bSol, uMag, sol, rB);
      qQ = metodoQ([bSol, uMag], [sol, rB], [1 / sSol ** 2, 1 / sMag ** 2]);
    }
    if (k === 0) {
      const C = covarianzaVectores([bSol, unitario(bMag)], [sSol, sMag]);
      const P = eye(6).map((f, i) => f.map((_, j) => (i < 3 && j < 3 ? C[i][j] : i === j ? (s.sesgoInicialGrados * GRADO) ** 2 : 0)));
      filtro = { q: qQ, beta: [0, 0, 0], P, w: wGiro };
    } else {
      filtro = propagarMEKF(filtro, wGiro, Ts, s);
      const m = [medidaVector(filtro.q, bMag, rB, sMag * kR)];
      if (haySol) m.push(medidaVector(filtro.q, bSol, sol, sSol * kR));
      if (hayEst) m.push(medidaCuaternion(filtro.q, qEst, sEst.map((v) => v * kR)));
      filtro = actualizarMEKF(filtro, m);
    }

    // El software de vuelo solo ve la estimación elegida.
    const [qc, wc] = cfg.fuente === EXACTA ? [q, w] : cfg.fuente === TRIAD ? [qTriad, wGiro]
      : cfg.fuente === METODO_Q ? [qQ, wGiro] : [filtro.q, filtro.w];
    const { rueda, pedido } = torques(t, [...qc, ...wc, ...x.slice(7, 10)], { ...planta, gradiente: 0 }, sat, orb);

    filas.push({
      t, q, w, h: x.slice(7, 10), beta, qMekf: filtro.q, betaMekf: filtro.beta,
      sigma: filtro.P.map((f, i) => Math.sqrt(f[i])), P: filtro.P, qTriad, qQ,
      eMekf: errorActitud(q, filtro.q), eTriad: errorActitud(q, qTriad), eQ: errorActitud(q, qQ),
      apuntamiento: norma(errorActitud(q, planta.qRef)), haySol, hayEst, bSol, bMag, rB, sol, rueda, pedido,
    });
    if (k === N) break;

    const dt = Ts / cfg.subpasos;
    x = [...x.slice(0, 10), 0, 0, 0];
    const f = (tt, y) => [...dinamica(tt, y, planta, sat, orb, rueda), y[4], y[5], y[6]];
    for (let i = 0; i < cfg.subpasos; i++) x = rk4(f, t + i * dt, x, dt);
  }
  return filas;
}

function rk4(f, t, x, dt) {
  const mover = (k, a) => x.map((v, i) => v + a * k[i]);
  const k1 = f(t, x), k2 = f(t + dt / 2, mover(k1, dt / 2)), k3 = f(t + dt / 2, mover(k2, dt / 2)), k4 = f(t + dt, mover(k3, dt));
  const y = x.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  return [...unitario(y.slice(0, 4)), ...y.slice(4)];
}

/** NEES: eᵀ P⁻¹ e con los seis estados. Si el filtro es honesto, su promedio es 6. */
export function nees(fila) {
  const e = [...fila.eMekf, ...resta(fila.beta, fila.betaMekf)];
  const M = fila.P.map((f, i) => [...f, e[i]]);
  // P es definida positiva: no hace falta pivotear. Un estado con varianza cero (sesgo conocido) no aporta.
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    if (M[i][i] === 0) continue;
    const k = M[j][i] / M[i][i];
    for (let c = i; c < 7; c++) M[j][c] -= k * M[i][c];
  }
  const y = Array(6);
  for (let i = 5; i >= 0; i--) { let v = M[i][6]; for (let c = i + 1; c < 6; c++) v -= M[i][c] * y[c]; y[i] = M[i][i] === 0 ? 0 : v / M[i][i]; }
  return punto(e, y);
}
