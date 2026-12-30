// Las cuentas de las lecciones de estimación. Un solo eje cuando basta con uno; ángulos en grados.
import { desdeEjeAngulo, hamilton, matrizActitud, matvec, norma, suma, unitario } from './cuaternion.js';
import { covarianzaVectores, errorActitud, generarRuido, metodoQ } from './estimacion.js';

const GRADO = Math.PI / 180;

/** Mezcla óptima de dos opiniones independientes sobre el mismo ángulo. K es el peso de la medida. */
export function mezclar(x, sx, y, sy) {
  const K = sx ** 2 / (sx ** 2 + sy ** 2);
  return { K, x: x + K * (y - x), s: Math.sqrt(1 - K) * sx };
}

/** Todas las actitudes que ven el vector `eje` igual que `q`: basta girar en torno a él. */
export const familia = (q, eje, giro) => hamilton(desdeEjeAngulo(eje, giro * GRADO), q);

/** Actitudes estimadas con dos vectores ruidosos (método q), partiendo de la actitud real `q`. */
export function nube(q, r1, r2, sigma, ruido) {
  const A = matrizActitud(q), b1 = matvec(A, r1), b2 = matvec(A, r2), s = sigma * GRADO;
  return ruido.map((n) => metodoQ(
    [unitario(suma(b1, n.slice(0, 3).map((x) => s * x))), unitario(suma(b2, n.slice(3, 6).map((x) => s * x)))], [r1, r2], [0.5, 0.5]));
}
export const ruidoNube = generarRuido(120, 7);
/** Error típico (raíz de la varianza total) que predice la teoría, y el que muestra la nube. */
export function errorTipico(q, r1, r2, sigma, qs) {
  const A = matrizActitud(q), P = covarianzaVectores([matvec(A, r1), matvec(A, r2)], [sigma, sigma]);
  return {
    teoria: Math.sqrt(P[0][0] + P[1][1] + P[2][2]),
    muestra: Math.sqrt(qs.reduce((s, e) => s + norma(errorActitud(q, e)) ** 2, 0) / qs.length) / GRADO,
  };
}

/** Filtro de un eje. El satélite está quieto; el giróscopo tiene sesgo y ruido; el rastreador mide cada `cada` segundos. */
export const UN_EJE = { T: 120, dt: 0.5, sesgo: 0.12, sigmaGiro: 0.03, sigmaMedida: 0.25, angulo0: 0.3, sigma0: 0.3, sigmaSesgo0: 0.1 };
const ruidoEje = generarRuido(UN_EJE.T / UN_EJE.dt + 1, 11);
export function filtroUnEje(cada, c = UN_EJE, ruido = ruidoEje) {
  let e = c.angulo0, b = 0, p11 = c.sigma0 ** 2, p12 = 0, p22 = c.sigmaSesgo0 ** 2;
  const filas = [{ t: 0, error: e, sigma: c.sigma0, sesgo: b }], medidas = [], paso = Math.round(cada / c.dt);
  for (let k = 1; k <= Math.round(c.T / c.dt); k++) {
    // Predecir: el ángulo avanza con lo que marca el giróscopo menos el sesgo que se le conoce.
    const giro = c.sesgo + (c.sigmaGiro / Math.sqrt(c.dt)) * ruido[k][0];
    e += (giro - b) * c.dt;
    p11 += -2 * c.dt * p12 + c.dt ** 2 * p22 + c.sigmaGiro ** 2 * c.dt;
    p12 -= c.dt * p22;
    if (k % paso === 0) {
      filas.push({ t: k * c.dt, error: e, sigma: Math.sqrt(p11), sesgo: b });
      const m = c.sigmaMedida * ruido[k][1], S = p11 + c.sigmaMedida ** 2, K1 = p11 / S, K2 = p12 / S;
      medidas.push({ t: k * c.dt, valor: m });
      const y = m - e;
      e += K1 * y; b += K2 * y;
      p22 -= K2 * p12; p12 *= 1 - K1; p11 *= 1 - K1;
    }
    filas.push({ t: k * c.dt, error: e, sigma: Math.sqrt(p11), sesgo: b });
  }
  return { filas, medidas };
}
/** Lo más ancha que llega a ser la franja de ±3σ en la segunda mitad. */
export const peorFranja = (cada) => Math.max(...filtroUnEje(cada).filas.filter((f) => f.t >= UN_EJE.T / 2).map((f) => 3 * f.sigma));

/** Corregir sumando ½ δϑ ⊗ q y normalizando, en vez de multiplicar: giro que de verdad se obtiene. */
export const giroSumando = (d) => (2 * Math.atan((d * GRADO) / 2)) / GRADO;
