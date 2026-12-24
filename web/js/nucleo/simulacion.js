// Dinámica de actitud de un cuerpo rígido con ruedas de reacción.
//
// Estado x = [q1 q2 q3 q4 | ω1 ω2 ω3 | h1 h2 h3]  (SI; ω y h en ejes del cuerpo)
//   q̇ = ½ [ω; 0] ⊗ q
//   J ω̇ = L_ext + L_ruedas − ω × (J ω + h)
//   ḣ = −L_ruedas
// El momento angular total en ejes inerciales, Aᵀ(Jω + h), solo cambia por L_ext.
import {
  aEjeAngulo, conjugado, cruz, derivada, desdeEjeAngulo, desdeMatriz, error, escalar,
  matrizActitud, matvec, norma, producto, punto, resta, suma, transpuesta, unitario,
} from './cuaternion.js';

const GRADO = Math.PI / 180;
export const SIN_CONTROL = 0, MAGNETICO = 1, RUEDAS = 2;

/** Órbita circular kepleriana y campo magnético de dipolo centrado, alineado con el eje polar. */
export function ambiente(t, orb) {
  const r = orb.radioTierra + orb.altura;
  const n = Math.sqrt(orb.mu / r ** 3);
  const i = orb.inclinacionGrados * GRADO;
  const c = Math.cos(n * t), s = Math.sin(n * t);
  const rhat = [c, s * Math.cos(i), s * Math.sin(i)];
  const vhat = [-s, c * Math.cos(i), c * Math.sin(i)];
  const f = orb.B0 * (orb.radioTierra / r) ** 3;
  const B = [-3 * rhat[2] * rhat[0], -3 * rhat[2] * rhat[1], 1 - 3 * rhat[2] * rhat[2]].map((x) => f * x);
  return { r, n, rhat, vhat, B };
}

/** A_OI: inercial → orbital (LVLH), con o3 al nadir y o2 contraria a la normal orbital. */
export function matrizOrbital(amb) {
  const o3 = escalar(-1, amb.rhat);
  const o2 = escalar(-1, cruz(amb.rhat, amb.vhat));
  return [cruz(o2, o3), o2, o3];
}

/** Reemplaza las condiciones iniciales "orbital" por números. */
export function resolver(esc, orb) {
  const e = structuredClone(esc);
  if (e.q0 === 'orbital') {
    const amb = ambiente(0, orb);
    const d = e.desvioGrados.map((x) => x * GRADO);
    const giro = norma(d) === 0 ? [0, 0, 0, 1] : desdeEjeAngulo(d, norma(d));
    e.q0 = producto(giro, desdeMatriz(matrizOrbital(amb)));
    // En reposo respecto del marco orbital: ω = −n·o2, escrita en ejes del cuerpo.
    e.w0 = matvec(matrizActitud(giro), [0, -amb.n, 0]);
  }
  e.q0 = unitario(e.q0);
  e.qRef = unitario(e.qRef);
  return e;
}

/** Torques en ejes del cuerpo para un estado dado. Es el "Controlador + Actuadores" del diagrama. */
export function torques(t, x, esc, sat, orb) {
  const q = x.slice(0, 4), w = x.slice(4, 7), h = x.slice(7, 10);
  const cero = [0, 0, 0];
  let externo = cero, rueda = cero, pedido = cero, dipolo = cero;
  const amb = ambiente(t, orb);
  const A = matrizActitud(q);
  const dq = error(q, esc.qRef);

  if (esc.modo === MAGNETICO) {
    const B = matvec(A, amb.B);
    const b = unitario(B);
    dipolo = escalar(esc.k / norma(B), cruz(w, b));
    // Se satura el módulo del dipolo: conserva la dirección y así el torque nunca acelera.
    const m = norma(dipolo);
    if (m > sat.dipoloMax) dipolo = escalar(sat.dipoloMax / m, dipolo);
    pedido = escalar(-esc.k, resta(w, escalar(punto(w, b), b)));
    externo = cruz(dipolo, B);
  } else if (esc.modo === RUEDAS) {
    const s = esc.caminoCorto && dq[3] < 0 ? -1 : 1;
    pedido = w.map((wi, i) => -esc.kp * s * dq[i] - esc.kd * wi);
    rueda = pedido.map((L, i) => {
      const lim = Math.max(-sat.torqueMaxRueda, Math.min(sat.torqueMaxRueda, L));
      // ḣ = −L: una rueda llena no puede absorber más momento en ese sentido.
      return Math.abs(h[i]) >= sat.momentoMaxRueda && -lim * h[i] > 0 ? 0 : lim;
    });
  }
  if (esc.gradiente) {
    const nadir = matvec(A, escalar(-1, amb.rhat));
    const Jn = nadir.map((v, i) => sat.J[i] * v);
    externo = suma(externo, escalar((3 * orb.mu) / amb.r ** 3, cruz(nadir, Jn)));
  }
  return { externo, rueda, pedido, dipolo, dq, B: amb.B };
}

/** ruedaFija: torque de ruedas retenido por un control muestreado, en vez del continuo. */
export function dinamica(t, x, esc, sat, orb, ruedaFija) {
  const q = x.slice(0, 4), w = x.slice(4, 7), h = x.slice(7, 10);
  const T = torques(t, x, esc, sat, orb), externo = T.externo, rueda = ruedaFija ?? T.rueda;
  const H = w.map((wi, i) => sat.J[i] * wi + h[i]);
  const giro = cruz(w, H);
  const dw = w.map((_, i) => (externo[i] + rueda[i] - giro[i]) / sat.J[i]);
  return [...derivada(q, w), ...dw, ...escalar(-1, rueda)];
}

function pasoRK4(f, t, x, dt) {
  const mover = (k, a) => x.map((v, i) => v + a * k[i]);
  const k1 = f(t, x);
  const k2 = f(t + dt / 2, mover(k1, dt / 2));
  const k3 = f(t + dt / 2, mover(k2, dt / 2));
  const k4 = f(t + dt, mover(k3, dt));
  const y = x.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  // RK4 no conserva |q| = 1; se corrige la deriva en cada paso.
  return [...unitario(y.slice(0, 4)), ...y.slice(4)];
}

/** Simula el escenario completo. Devuelve los instantes y los estados. */
export function simular(escenario, sat, orb) {
  const esc = resolver(escenario, orb);
  const N = Math.round(esc.duracion / esc.paso);
  const f = (t, x) => dinamica(t, x, esc, sat, orb);
  let x = [...esc.q0, ...esc.w0, 0, 0, 0];
  const t = [0], estados = [x];
  for (let k = 0; k < N; k++) {
    x = pasoRK4(f, k * esc.paso, x, esc.paso);
    t.push((k + 1) * esc.paso);
    estados.push(x);
  }
  return { t, estados, esc };
}

/** Magnitudes derivadas de un estado: lo que muestran los paneles y las pruebas. */
export function diagnostico(t, x, esc, sat, orb) {
  const q = x.slice(0, 4), w = x.slice(4, 7), h = x.slice(7, 10);
  const A = matrizActitud(q);
  const Hb = w.map((wi, i) => sat.J[i] * wi + h[i]);
  const Aoi = matrizOrbital(ambiente(t, orb));
  return {
    q, w, h, A,
    ...torques(t, x, esc, sat, orb),
    Hinercial: matvec(transpuesta(A), Hb),
    energia: 0.5 * w.reduce((s, wi, i) => s + sat.J[i] * wi * wi, 0),
    errorAngulo: aEjeAngulo(error(q, esc.qRef)).angulo,
    qOrbital: producto(q, conjugado(desdeMatriz(Aoi))),
  };
}
