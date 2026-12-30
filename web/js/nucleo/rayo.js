// Del puntero a la escena: dónde toca un rayo {o, d} (d unitario) a un plano, una esfera o una recta.
import { escalar, punto, resta, suma, unitario } from './cuaternion.js';

const en = ({ o, d }, t) => suma(o, escalar(t, d));
/** Corte con el plano que pasa por p. null si el rayo va paralelo o el plano queda detrás. */
export function enPlano(rayo, normal, p = [0, 0, 0]) {
  const c = punto(rayo.d, normal);
  if (Math.abs(c) < 1e-6) return null;
  const t = punto(resta(p, rayo.o), normal) / c;
  return t > 0 ? en(rayo, t) : null;
}
/** Dirección unitaria hacia el punto tocado de una esfera centrada en el origen; si no la toca, su borde.
 *  detras: elige la cara oculta, para no saltar cuando el punto que se arrastra estaba allí. */
export function enEsfera(rayo, radio, detras = false) {
  const b = punto(rayo.o, rayo.d), h = b * b - punto(rayo.o, rayo.o) + radio * radio;
  return unitario(en(rayo, h <= 0 ? -b : -b + (detras ? 1 : -1) * Math.sqrt(h)));
}
/** Posición a lo largo de la recta s·u (u unitario) más cercana al rayo. */
export function enRecta(rayo, u) {
  const c = punto(rayo.d, u), k = 1 - c * c;
  return k < 1e-6 ? null : (punto(rayo.o, u) - c * punto(rayo.o, rayo.d)) / k;
}
