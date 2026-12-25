// Misión completa: del despliegue a la foto de Santiago, con modos de vuelo, vigilancia y fallas.
//
// El satélite verdadero es continuo (RK4). El software de vuelo corre cada Ts, conoce la
// órbita y la hora, y solo ve sensores. La actitud de referencia y su velocidad salen de la geometría.
import {
  cruz, derivada, error, escalar, matrizActitud, matvec, norma, punto,
  resta, suma, unitario,
} from './cuaternion.js';
import {
  actualizarMEKF, covarianzaVectores, direccion, errorActitud, generarRuido, medidaCuaternion, medidaVector, medir,
  metodoQ, propagarMEKF, radioTierra, rastreadorVe, triad,
} from './estimacion.js';

const GRADO = Math.PI / 180, SEGUNDO = GRADO / 3600, GIRO_TIERRA = 360.98564736629 * GRADO / 86400;
export const FRENAR = 0, SOL = 1, CHILE = 2, SEGURO = 3;
export const SIN_FALLA = 0, RUEDA_Y = 1, SESGO = 2, ESTRELLAS = 3, MAGNETORQUES = 4;

export function diaJuliano([a, m, d, h, mi, s]) {
  return 367 * a - Math.floor((7 * (a + Math.floor((m + 9) / 12))) / 4) + Math.floor((275 * m) / 9) + d + 1721013.5 + (h + (mi + s / 60) / 60) / 24;
}
/** Dirección al Sol en ejes ecuatoriales (fórmula de baja precisión, ~0,01°). */
export function direccionSol(jd) {
  const n = jd - 2451545, g = (357.528 + 0.9856003 * n) * GRADO, e = (23.439 - 4e-7 * n) * GRADO;
  const l = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * GRADO;
  return [Math.cos(l), Math.cos(e) * Math.sin(l), Math.sin(e) * Math.sin(l)];
}

/** Constantes de la misión que no cambian durante la simulación. */
export function preparar(cfg, orb) {
  const jd = diaJuliano(cfg.inicioUTC), sol = direccionSol(jd);
  const r = orb.radioTierra + orb.altura, n0 = Math.sqrt(orb.mu / r ** 3), i = orb.inclinacionGrados * GRADO;
  const j = 1.5 * cfg.J2 * n0 * (orb.radioTierra / r) ** 2, [la, lo] = cfg.sitioGrados.map((x) => x * GRADO);
  return {
    sol, r, i, orb, cfg,
    tierra0: (((280.46061837 + 360.98564736629 * (jd - 2451545)) % 360) + 360) % 360 * GRADO,
    nodo0: Math.atan2(sol[1], sol[0]) + (cfg.horaNodo - 12) * 15 * GRADO,
    dNodo: -j * Math.cos(i), n: n0 + j * (4 * Math.cos(i) ** 2 - 1), // efecto secular de J2
    sitio: [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)].map((x) => orb.radioTierra * x),
  };
}
const girarZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]; };

/** Posición, campo magnético, luz y vista del sitio en el instante t, en ejes inerciales. */
export function entorno(t, M) {
  const u = M.cfg.u0Grados * GRADO + M.n * t, O = M.nodo0 + M.dNodo * t;
  const rhat = girarZ([Math.cos(u), Math.sin(u) * Math.cos(M.i), Math.sin(u) * Math.sin(M.i)], O);
  const normal = girarZ([0, -Math.sin(M.i), Math.cos(M.i)], O);
  const tierra = M.tierra0 + GIRO_TIERRA * t;
  // Dipolo inclinado (términos de grado 1 del IGRF), que gira con la Tierra.
  const G = girarZ(M.cfg.dipoloTierra, tierra), f = (M.cfg.radioIGRF / M.r) ** 3;
  const B = resta(escalar(3 * f * punto(G, rhat), rhat), escalar(f, G));
  const pos = escalar(M.r, rhat), c = punto(pos, M.sol);
  const luz = !(c < 0 && norma(resta(pos, escalar(c, M.sol))) < M.orb.radioTierra); // sombra cilíndrica
  const sitio = girarZ(M.sitio, tierra), vista = resta(sitio, pos), distancia = norma(vista);
  return { rhat, normal, tierra, B, luz, vista: escalar(1 / distancia, vista), distancia, elevacion: Math.asin(-punto(vista, sitio) / distancia / M.orb.radioTierra) };
}

/** Actitud deseada: paneles (+x) al Sol, o cámara (+z) al sitio. El segundo eje sigue la normal orbital. */
export function apuntar(modo, amb, sol) {
  return modo === CHILE ? triad([0, 0, 1], [1, 0, 0], amb.vista, amb.normal) : triad([1, 0, 0], [0, 1, 0], sol, amb.normal);
}
const velocidad = (a, b, Ts) => { const d = error(b, a); return escalar((d[3] < 0 ? -2 : 2) / Ts, d.slice(0, 3)); };
/** Referencia con su velocidad y aceleración, por diferencias entre instantes que el software ya puede calcular. */
export function referencia(modo, t, Ts, M) {
  const [a, b, c] = [-Ts, 0, Ts].map((d) => apuntar(modo, entorno(t + d, M), M.sol));
  const w1 = velocidad(a, b, Ts), w2 = velocidad(b, c, Ts);
  return { q: b, w: escalar(0.5, suma(w1, w2)), a: escalar(1 / Ts, resta(w2, w1)) };
}

export function simularMision(cfg, sensores, sat, orb, ruido) {
  const M = preparar(cfg, orb), { Ts } = cfg, N = Math.round(cfg.duracion / Ts), J = sat.J, s = sensores;
  ruido ??= generarRuido(N + 1, cfg.semilla);
  const sSol = s.solSigmaGrados * GRADO, sEst = s.estrellasSigmaSegundos.map((v) => v * SEGUNDO);
  const mRes = cfg.dipoloResidual;
  const eje = direccion(cfg.montajeGrados), rho = radioTierra(M.r, orb.radioTierra), exclusion = { sol: cfg.exclusionSolGrados, tierra: cfg.exclusionTierraGrados };
  let x = [...unitario(cfg.q0), ...cfg.w0Grados.map((v) => v * GRADO), 0, 0, 0, 0, 0, 0];
  let beta = [0, 0, 0], salto = [0, 0, 0];
  let modo = FRENAR, tModo = 0, filtro = null, malos = 0, perdidos = 0;
  const filas = [], eventos = [{ t: 0, tipo: 'despliegue' }];

  for (let k = 0; k <= N; k++) {
    const t = k * Ts, falla = t >= cfg.tFalla ? cfg.falla : SIN_FALLA, amb = entorno(t, M);
    const q = x.slice(0, 4), w = x.slice(4, 7), h = x.slice(7, 10);
    // ---- Sensores
    const Aq = matrizActitud(q);
    const encandilado = cfg.encandila && !rastreadorVe(eje, matvec(Aq, M.sol), matvec(Aq, escalar(-1, amb.rhat)), amb.luz, rho, exclusion).ve;
    const med = medir(k, q, w, x.slice(10, 13), beta, ruido[k], amb.B, M.sol, falla !== ESTRELLAS && !encandilado, Ts, s);
    beta = med.beta;
    if (falla === SESGO) salto = [0, cfg.saltoSesgoGrados * GRADO, 0];
    const wGiro = suma(med.wGiro, salto), { bMag, bSol, qEst, hayEst } = med;
    const nB = norma(amb.B), rB = escalar(1 / nB, amb.B), sMag = s.magSigma / nB;

    // ---- Estimador: arranca al terminar el frenado
    let reinicio = false;
    if (filtro) {
      filtro = propagarMEKF(filtro, wGiro, Ts, s);
      const m = [medidaVector(filtro.q, bMag, rB, sMag)];
      if (amb.luz) m.push(medidaVector(filtro.q, bSol, M.sol, sSol));
      if (hayEst) m.push(medidaCuaternion(filtro.q, qEst, sEst));
      filtro = actualizarMEKF(filtro, m);
      malos = filtro.nis > 40 ? malos + 1 : 0;
      if (cfg.vigilancia && malos >= 5) { // los residuos no calzan: el filtro deja de creerse
        filtro = { ...filtro, P: diagonal((10 * GRADO) ** 2, GRADO ** 2) };
        malos = 0; reinicio = true;
      }
    }

    // ---- Modos de vuelo
    const antes = modo;
    if (modo === FRENAR && norma(wGiro) < cfg.umbralFrenadoGrados * GRADO && amb.luz) {
      const u = unitario(bMag), C = covarianzaVectores([bSol, u], [sSol, sMag]);
      const P = diagonal(0, GRADO ** 2 * s.sesgoInicialGrados ** 2);
      C.forEach((f, i) => f.forEach((v, j) => { P[i][j] = v; }));
      filtro = { q: metodoQ([bSol, u], [M.sol, rB], [1 / sSol ** 2, 1 / sMag ** 2]), beta: [0, 0, 0], P, w: wGiro, nis: 0 };
      modo = SOL;
    } else if (modo === SOL && amb.elevacion > 0) modo = CHILE;
    else if (modo === CHILE && amb.elevacion <= 0) modo = SOL;
    let ref = modo === SOL || modo === CHILE ? referencia(modo, t, Ts, M) : null;
    if (modo !== antes) { tModo = t; perdidos = 0; }
    if (ref) {
      const e = 2 * Math.acos(Math.min(1, Math.abs(error(filtro.q, ref.q)[3])));
      perdidos = t - tModo > 180 && e > 10 * GRADO ? perdidos + 1 : 0;
      if (cfg.vigilancia && perdidos >= 60) { modo = SEGURO; tModo = t; ref = null; }
    }

    // ---- Control
    const Bm = escalar(nB, bMag), b = unitario(bMag);
    let m = [0, 0, 0], L = [0, 0, 0];
    if (ref) {
      const dq = error(filtro.q, ref.q), sg = dq[3] < 0 ? -1 : 1;
      let wc = escalar((sg * cfg.wn) / cfg.zeta, dq.slice(0, 3));
      const nw = norma(wc), tope = cfg.giroMaxGrados * GRADO;
      if (nw > tope) wc = escalar(tope / nw, wc); // reorienta sin pasar de giroMax
      if (cfg.descarga) m = escalar(cfg.kDescarga / nB, cruz(h, b));
      m = limitar(m, sat.dipoloMax);
      const giro = cruz(filtro.w, J.map((Ji, i) => Ji * filtro.w[i] + h[i])), Lm = cruz(m, Bm);
      L = J.map((Ji, i) => Ji * (ref.a[i] - 2 * cfg.zeta * cfg.wn * (filtro.w[i] - ref.w[i] + wc[i])) + giro[i] - Lm[i]);
    } else m = limitar(escalar(cfg.kFrenado / nB, cruz(filtro ? filtro.w : wGiro, b)), sat.dipoloMax);

    // ---- Actuadores, con sus límites y fallas
    if (falla === MAGNETORQUES) m = [0, 0, 0];
    L = L.map((v, i) => {
      if (falla === RUEDA_Y && i === 1) return 0;
      const l = Math.max(-sat.torqueMaxRueda, Math.min(sat.torqueMaxRueda, v));
      return Math.abs(h[i]) >= sat.momentoMaxRueda && -l * h[i] > 0 ? 0 : l;
    });

    // ---- Registro. Lo que sigue usa la verdad: el satélite no lo conoce.
    const A = Aq, prev = filas.at(-1);
    const camara = Math.acos(Math.max(-1, Math.min(1, punto(A[2], amb.vista))));
    const panel = Math.acos(Math.max(-1, Math.min(1, punto(A[0], M.sol))));
    const fila = {
      t, q, w, h, m, L, modo, luz: amb.luz, elevacion: amb.elevacion, distancia: amb.distancia, hayEst,
      camara, panel, mira: matvec(A, amb.vista), nis: filtro?.nis ?? null, qEst: filtro?.q ?? null, betaEst: filtro?.beta ?? null, beta: suma(beta, salto),
      sigma: filtro ? filtro.P.map((f, i) => Math.sqrt(f[i])) : null, eEst: filtro ? errorActitud(q, filtro.q) : null,
    };
    filas.push(fila);
    if (falla && prev && prev.t < cfg.tFalla) eventos.push({ t, tipo: 'falla' });
    if (prev && prev.luz !== fila.luz) eventos.push({ t, tipo: fila.luz ? 'luz' : 'sombra' });
    if (reinicio) eventos.push({ t, tipo: 'reinicio' });
    if (modo !== antes) eventos.push({ t, tipo: 'modo', modo });
    if (k === N) break;

    // ---- Satélite verdadero
    const f = (tt, y) => {
      const qq = y.slice(0, 4), ww = y.slice(4, 7), Aq = matrizActitud(qq), e = entorno2(tt, M);
      const nadir = matvec(Aq, escalar(-1, e.rhat)), gg = escalar((3 * orb.mu) / M.r ** 3, cruz(nadir, nadir.map((v, i) => J[i] * v)));
      const ext = suma(gg, cruz(suma(m, mRes), matvec(Aq, e.B)));
      const g = cruz(ww, J.map((Ji, i) => Ji * ww[i] + y[7 + i]));
      return [...derivada(qq, ww), ...J.map((Ji, i) => (ext[i] + L[i] - g[i]) / Ji), ...escalar(-1, L), ...ww];
    };
    const dt = Ts / cfg.subpasos;
    x = [...x.slice(0, 10), 0, 0, 0];
    for (let i = 0; i < cfg.subpasos; i++) x = rk4(f, t + i * dt, x, dt);
  }
  return { filas, eventos, M, pasadas: pasadas(filas) };
}

// Solo lo que necesita la dinámica: ahorra la mitad del tiempo de cálculo.
function entorno2(t, M) {
  const u = M.cfg.u0Grados * GRADO + M.n * t;
  const rhat = girarZ([Math.cos(u), Math.sin(u) * Math.cos(M.i), Math.sin(u) * Math.sin(M.i)], M.nodo0 + M.dNodo * t);
  const G = girarZ(M.cfg.dipoloTierra, M.tierra0 + GIRO_TIERRA * t), f = (M.cfg.radioIGRF / M.r) ** 3;
  return { rhat, B: resta(escalar(3 * f * punto(G, rhat), rhat), escalar(f, G)) };
}
const limitar = (v, max) => { const n = norma(v); return n > max ? escalar(max / n, v) : v; };
const diagonal = (a, b) => Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => (i !== j ? 0 : i < 3 ? a : b)));
function rk4(f, t, x, dt) {
  const mover = (k, a) => x.map((v, i) => v + a * k[i]);
  const k1 = f(t, x), k2 = f(t + dt / 2, mover(k1, dt / 2)), k3 = f(t + dt / 2, mover(k2, dt / 2)), k4 = f(t + dt, mover(k3, dt));
  const y = x.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  return [...unitario(y.slice(0, 4)), ...y.slice(4)];
}

/** Pasadas sobre el sitio y la foto tomada en el punto más alto de cada una. */
function pasadas(filas) {
  const r = []; let p = null;
  for (const f of filas) {
    if (f.elevacion > 0) { p ??= { desde: f.t, foto: f }; p.hasta = f.t; if (f.elevacion > p.foto.elevacion) p.foto = f; }
    else if (p) { r.push(p); p = null; }
  }
  if (p) r.push(p);
  // Corrimiento medido perpendicular a la línea de vista; sobre 60° deja de tener sentido.
  return r.map(({ desde, hasta, foto }) => ({ desde, hasta, t: foto.t, elevacion: foto.elevacion, luz: foto.luz, camara: foto.camara, mira: foto.mira, distancia: foto.distancia, corrimiento: foto.camara < 60 * GRADO ? foto.distancia * Math.tan(foto.camara) : Infinity }));
}
