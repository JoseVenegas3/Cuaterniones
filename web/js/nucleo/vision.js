// Qué ve el rastreador de estrellas según la cara del satélite donde se monta.
//
// La regla que decide si ve está en estimacion.js, con los demás sensores.
import { escalar, matrizActitud, matvec } from './cuaternion.js';
import { direccion, rastreadorVe } from './estimacion.js';
import { apuntar, CHILE, entorno, SOL } from './mision.js';

export const AL_SOL = 0, AL_SUELO = 1, MISION = 2;

/** Recorre una órbita (o la misión entera) con la actitud ideal del modo elegido. */
export function recorrer(modo, M, n = 240) {
  const T = modo === MISION ? M.cfg.duracion : (2 * Math.PI) / M.n;
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = (k / n) * T, amb = entorno(t, M), foto = modo === MISION && amb.elevacion > 0;
    // Mirar el suelo es apuntar la cámara al nadir en vez de a Santiago.
    const q = modo === AL_SUELO ? apuntar(CHILE, { ...amb, vista: escalar(-1, amb.rhat) }, M.sol) : apuntar(foto ? CHILE : SOL, amb, M.sol);
    const A = matrizActitud(q);
    return { t, q, amb, foto, luz: amb.luz, sol: matvec(A, M.sol), nadir: matvec(A, escalar(-1, amb.rhat)) };
  });
}
/** Fracción del tiempo en que un rastreador montado en esa dirección ve estrellas. */
export function disponibilidad(eje, muestras, rho, exclusion) {
  let n = 0;
  for (let k = 1; k < muestras.length; k++) { const m = muestras[k]; if (rastreadorVe(eje, m.sol, m.nadir, m.luz, rho, exclusion).ve) n++; }
  return n / (muestras.length - 1);
}
/** Mapa de disponibilidad: filas de elevación +90 a −90, columnas de azimut −180 a 180. Celdas de `paso` grados. */
export function mapa(muestras, rho, exclusion, paso = 5) {
  const nx = 360 / paso, ny = 180 / paso;
  return Array.from({ length: ny }, (_, i) => Array.from({ length: nx }, (_, j) => disponibilidad(direccion([-180 + (j + 0.5) * paso, 90 - (i + 0.5) * paso]), muestras, rho, exclusion)));
}
