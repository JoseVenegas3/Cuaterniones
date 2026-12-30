// Explicaciones paso a paso. Cada cuadro lleva los controles hasta `a` mientras se lee el texto.
// Los ejemplos nunca son la solución de la misión del mismo paso: eso lo revisan las pruebas.
import { giroSumando, mezclar, peorFranja } from './nucleo/ideas.js';

export const guiones = {
  satelite: { desde: { theta: 0, azimut: 0, elevacion: 90 }, cuadros: [
    { texto: 'Sin girar, el cuaternión es 1: toda la parte real y nada más.', a: { theta: 0 } },
    { texto: 'Al girar, la parte real baja y aparece una parte imaginaria.', a: { theta: 70 } },
    { texto: 'Inclina el eje sin cambiar el ángulo. La parte real no se entera.', a: { elevacion: 0 } },
    { texto: 'Los tres números imaginarios siguen al eje, como un vector.', a: { azimut: 90 } },
  ] },
  sombra: { desde: { sombra: 0 }, cuadros: [
    { texto: 'La luz está en −1. El rayo pasa por el punto y sigue hasta la recta roja.', a: { sombra: 40 } },
    { texto: 'En la mitad derecha del círculo, la sombra queda entre −i e i.', a: { sombra: 85 } },
    { texto: 'Al pasar de i, el rayo se va acostando y la sombra se aleja cada vez más rápido.', a: { sombra: 140 } },
  ] },
  vuelco: { desde: { vuelco: 0 }, cuadros: [
    { texto: 'Tres círculos sobre la esfera y sus tres sombras en el plano, también círculos.', a: { vuelco: 0 } },
    { texto: 'La esfera gira. Las sombras se corren y crecen, pero siguen siendo círculos.', a: { vuelco: 30 } },
    { texto: 'La curva verde se acerca a −1. Su sombra es enorme y casi no se le nota la curva.', a: { vuelco: 75 } },
    { texto: 'Falta poco. Sigue tú: arrastra el 1 o mueve el control.', a: { vuelco: 82 } },
  ] },
  punto: { desde: { alfa: 0, azimut: 0, elevacion: 0 }, cuadros: [
    { texto: 'Partimos en 1, que está en el centro.', a: { alfa: 0 } },
    { texto: 'Nos alejamos de 1 hacia i. La sombra sale del centro por el eje rojo.', a: { alfa: 60 } },
    { texto: 'A la misma distancia de 1, otra dirección: ahora entre i y j, y después hacia arriba.', a: { azimut: 60, elevacion: 45 } },
    { texto: 'Más lejos de 1, la sombra sale de la esfera celeste. La parte real ya es negativa.', a: { alfa: 125 } },
  ] },
  izq: { desde: { izq: 0 }, cuadros: [
    { texto: 'Sigue primero al 1: avanza por la recta roja hacia i.', a: { izq: 45 } },
    { texto: 'Ahora mira j. Mientras el 1 avanzaba, j giró el mismo ángulo por el círculo verde.', a: { izq: 70 } },
    { texto: 'Más allá de i, el 1 sigue hacia el infinito, y ahí está −1.', a: { izq: 170 } },
    { texto: 'Vuelve por el otro lado. En la hiperesfera fue un giro parejo; el estirón es de la sombra.', a: { izq: 300 } },
  ] },
  dos: { desde: { dos1: 0, dos2: 0 }, cuadros: [
    { texto: 'Primero, solo la mano izquierda: 60°. Gira j, pero también se mueve el 1.', a: { dos1: 60 } },
    { texto: 'Ahora la derecha, con la inversa. El 1 regresa…', a: { dos2: 30 } },
    { texto: '…hasta el centro, y j siguió avanzando en la misma dirección.', a: { dos2: 60 } },
    { texto: 'Con las dos manos iguales, 1 queda quieto y j gira la suma: 60° + 60° = 120°.', a: { dos1: 60, dos2: 60 } },
  ] },
  sol: { desde: { sol: 0 }, cuadros: [
    { texto: 'El Sol está hacia x. La cara x′ lo mira de frente y el sensor lee [1 0 0].', a: { sol: 0 } },
    { texto: 'Gira el satélite. El Sol no se movió, pero su lectura sí cambió.', a: { sol: 35 } },
    { texto: 'Hacia el otro lado, la lectura en z′ cambia de signo.', a: { sol: -50 } },
  ] },
  unvector: { desde: { giroSol: 0 }, cuadros: [
    { texto: 'El sensor solar da una dirección. El satélite la cumple: la flecha medida cae sobre el Sol.', a: { giroSol: 0 } },
    { texto: 'Ahora gíralo en torno al Sol. El sensor lee exactamente lo mismo.', a: { giroSol: 120 } },
    { texto: 'Cualquiera de estas actitudes explica la lectura. Falta un giro por conocer.', a: { giroSol: 330 } },
  ] },
  dosvectores: { desde: { giroSol: 60 }, cuadros: [
    { texto: 'La flecha clara es el campo magnético según el mapa de la órbita.', a: { giroSol: 60 } },
    { texto: 'La violeta es el campo que mide el satélite, dibujado en sus propios ejes.', a: { giroSol: 120 } },
    { texto: 'Al girar en torno al Sol, la violeta recorre un cono. En algún punto se cruzará con la clara.', a: { giroSol: 180 } },
  ] },
  nube: { desde: { sep: 90 }, cuadros: [
    { texto: 'Cada punto es la actitud que sale de una medición con ruido. Con 90° entre los vectores, las tres nubes son chicas.', a: { sep: 90 } },
    { texto: 'Acerca los vectores. Las nubes se estiran en arcos.', a: { sep: 30 } },
    { texto: 'Todos los arcos giran en torno a la misma dirección: la que comparten los dos vectores.', a: { sep: 16 } },
  ] },
  mezcla: { desde: { sigP: 1.5, sigM: 1.5, medida: 3 }, cuadros: [
    { texto: 'Dos opiniones sobre el mismo ángulo. Mientras más ancha la curva, menos segura.', a: { medida: 3 } },
    { texto: 'Igual de seguras, la mezcla queda al medio, y es más angosta que las dos.', a: { sigP: 1.5, sigM: 1.5 } },
    { texto: 'Si el sensor empeora, la mezcla se acerca a la predicción.', a: { sigM: 3.5 } },
    { texto: 'Si el sensor mejora, se acerca a la medida.', a: { sigM: 1 } },
  ] },
  filtro: { desde: { cada: 30, reloj: 0 }, cuadros: [
    { texto: 'Al principio solo hay giróscopo. Su sesgo desvía la estimación, y la franja crece hasta salirse del gráfico: el filtro sabe que se está perdiendo.', a: { reloj: 28 } },
    { texto: 'Llega el rastreador: la franja se cierra y el error cae.', a: { reloj: 34 } },
    { texto: 'Mira la pendiente. Antes subía rápido; ahora es casi plana, porque el filtro ya aprendió buena parte del sesgo.', a: { reloj: 59 } },
    { texto: 'Con otra medida, aprende el resto. La franja también crece más lento.', a: { reloj: 120 } },
  ] },
  sumar: { desde: { corr: 0 }, cuadros: [
    { texto: 'La estimación está sobre el círculo. Corregir es avanzar por él.', a: { corr: 0 } },
    { texto: 'Sumar avanza por la tangente, y el resultado se sale del círculo: ya no es un cuaternión unitario.', a: { corr: 100 } },
    { texto: 'Al normalizar vuelve al círculo, pero se queda corto.', a: { corr: 150 } },
    { texto: 'Con una corrección chica casi no hay diferencia.', a: { corr: 15 } },
  ] },
};

const cerca = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;
/** Misiones: ok dice si los controles S la cumplen; resolver es la respuesta. */
export const misiones = {
  medio: { ok: (S) => cerca(S.theta, 180) && S.elevacion >= 88, resolver: { theta: 180, elevacion: 90 } },
  menosuno: { ok: (S) => cerca(S.theta, 360), resolver: { theta: 360 } },
  girar: { ok: (S) => cerca(S.z, 90), resolver: { z: 90 } },
  lejos: { ok: (S) => S.sombra > 152 && S.sombra < 180, resolver: { sombra: 156 } },
  ecuador: { ok: (S) => cerca(S.colat, 90, 1), resolver: { colat: 90 } },
  recta: { ok: (S) => cerca(S.vuelco, 90, 1), resolver: { vuelco: 90 } },
  superficie: { ok: (S) => cerca(S.alfa, 90, 1), resolver: { alfa: 90 } },
  jk: { ok: (S) => cerca(S.izq, 90), resolver: { izq: 90 } },
  sandwich: { ok: (S) => cerca(S.dos1, S.dos2, 1) && cerca(S.dos1, 45, 2), resolver: { dos1: 45, dos2: 45 } },
  panel: { ok: (S) => cerca(((S.sol % 360) + 360) % 360, 90, 2), resolver: { sol: 90 } },
  campo: { ok: (S) => cerca(S.giroSol, 215, 2), resolver: { giroSol: 215 } },
  alineados: { ok: (S) => S.sep < 11 || S.sep > 169, resolver: { sep: 9 } },
  ochenta: { ok: (S) => cerca(mezclar(0, S.sigP, 0, S.sigM).K, 0.8, 0.02), resolver: { sigP: 2, sigM: 1 } },
  ahorro: { ok: (S) => S.cada >= 27 && peorFranja(S.cada) <= 1.5, resolver: { cada: 29, reloj: 120 } },
  atajo: { ok: (S) => cerca(S.corr - giroSumando(S.corr), 1, 0.09), resolver: { corr: 35 } },
};
