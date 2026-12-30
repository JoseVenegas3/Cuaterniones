import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { desdeEjeAngulo, matrizActitud, matvec, norma, resta, unitario, producto } from '../web/js/nucleo/cuaternion.js';
import { errorActitud, generarRuido } from '../web/js/nucleo/estimacion.js';
import * as I from '../web/js/nucleo/ideas.js';
import { enEsfera, enPlano, enRecta } from '../web/js/nucleo/rayo.js';
import { guiones, misiones } from '../web/js/guiones.js';

const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const GRADO = Math.PI / 180, junto = (a, b, tol = 1e-9) => assert.ok(norma(resta(a, b)) < tol, `${a} vs ${b}`);
const rangos = {};
for (const [c] of html.matchAll(/<div class="control"[^>]*>/g)) {
  const d = Object.fromEntries([...c.matchAll(/data-(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  rangos[d.var] = [Number(d.min), Number(d.max)];
}
const pasos = html.split('<section class="paso"').slice(1);

test('cada explicación y cada misión de la página existe, y todas se usan', () => {
  const usados = (re) => [...html.matchAll(re)].map((m) => m[1]).sort();
  assert.deepEqual(usados(/data-guia="(\w+)"/g), Object.keys(guiones).sort());
  assert.deepEqual(usados(/data-mision="(\w+)"/g), Object.keys(misiones).sort());
});
test('las respuestas cumplen su misión y caben en los controles', () => {
  for (const [n, m] of Object.entries(misiones)) {
    assert.ok(m.ok(m.resolver), n);
    for (const [k, v] of Object.entries(m.resolver)) assert.ok(v >= rangos[k][0] && v <= rangos[k][1], `${n}: ${k}`);
  }
});
test('las explicaciones no salen de los controles ni se detienen en la solución', () => {
  for (const [n, g] of Object.entries(guiones)) {
    const S = { ...g.desde }, mision = pasos.find((p) => p.includes(`data-guia="${n}"`)).match(/data-mision="(\w+)"/)?.[1];
    for (const c of g.cuadros) {
      Object.assign(S, c.a);
      for (const [k, v] of Object.entries(S)) assert.ok(v >= rangos[k][0] && v <= rangos[k][1], `${n}: ${k} = ${v}`);
      if (mision) assert.ok(!misiones[mision].ok(S), `${n} se detiene en la solución de ${mision}`);
    }
  }
});
test('girar en torno al Sol no cambia su lectura, pero sí la del campo', () => {
  const sol = unitario([0.7, -0.4, 0.5]), campo = unitario([-0.5, -0.3, 0.8]), q = desdeEjeAngulo([1, 2, 3], 1);
  const ve = (p, v) => matvec(matrizActitud(p), v);
  for (const a of [40, 170, 300]) {
    junto(ve(I.familia(q, sol, a), sol), ve(q, sol));
    assert.ok(norma(resta(ve(I.familia(q, sol, a), campo), ve(q, campo))) > 0.1);
  }
  junto(ve(I.familia(q, sol, 360), campo), ve(q, campo));
});
test('la mezcla es la de menor varianza y es simétrica', () => {
  const m = I.mezclar(0, 1, 3, 2), var2 = (k) => (1 - k) ** 2 * 1 + k ** 2 * 4;
  assert.ok(Math.abs(m.s ** 2 - var2(m.K)) < 1e-12);
  for (const k of [m.K - 0.05, m.K + 0.05, 0.5]) assert.ok(var2(k) > m.s ** 2);
  const n = I.mezclar(3, 2, 0, 1);
  assert.ok(Math.abs(n.x - m.x) < 1e-12 && Math.abs(n.s - m.s) < 1e-12);
});
test('la nube tiene el tamaño que predice la covarianza', () => {
  const ruido = generarRuido(3000, 5), q = desdeEjeAngulo([1, -1, 2], 0.8), r1 = [1, 0, 0];
  for (const s of [90, 45, 20]) {
    const r2 = [Math.cos(s * GRADO), 0, Math.sin(s * GRADO)], e = I.errorTipico(q, r1, r2, 2, I.nube(q, r1, r2, 2, ruido));
    assert.ok(Math.abs(e.muestra / e.teoria - 1) < 0.05, `${s}°: ${e.muestra} vs ${e.teoria}`);
  }
});
test('el filtro de un eje es honesto y aprende el sesgo', () => {
  // Con el sesgo y el ángulo iniciales sorteados según lo que el filtro cree, el error normalizado debe tener varianza 1.
  const c = I.UN_EJE, N = 400, azar = generarRuido(N, 3);
  let s = 0, n = 0;
  for (let i = 0; i < N; i++) {
    const { filas } = I.filtroUnEje(20, { ...c, angulo0: c.sigma0 * azar[i][0], sesgo: c.sigmaSesgo0 * azar[i][1] }, generarRuido(c.T / c.dt + 1, 100 + i));
    for (const t of [10, 45, 70, 119]) { const f = filas.findLast((x) => x.t === t); s += (f.error / f.sigma) ** 2; n++; }
  }
  assert.ok(Math.abs(s / n - 1) < 0.12, `${s / n}`);
  assert.ok(Math.abs(I.filtroUnEje(20).filas.at(-1).sesgo - c.sesgo) < 0.02);
});
test('la misión de ahorro tiene su límite en 29 s', () => {
  const sirven = Array.from({ length: 59 }, (_, i) => i + 2).filter((x) => I.peorFranja(x) <= 1.5);
  assert.equal(Math.max(...sirven), 29);
  assert.equal(sirven.length, 28); // todo intervalo más corto también sirve
});
test('sumar y normalizar equivale a la fórmula que muestra la lección', () => {
  const q = desdeEjeAngulo([2, 1, -1], 1.1), e = unitario([1, 2, 2]);
  for (const d of [5, 35, 100]) {
    const x = e.map((v) => v * d * GRADO), r = unitario(q.map((v, i) => v + 0.5 * producto([...x, 0], q)[i]));
    junto(errorActitud(r, q), e.map((v) => v * I.giroSumando(d) * GRADO));
  }
});
test('el puntero cae donde corresponde', () => {
  const o = [4, -5, 3], hacia = (p) => ({ o, d: unitario(resta(p, o)) }), p = unitario([1, -1, 0.5]), lejos = unitario([-1, 1, 0.2]);
  junto(enPlano(hacia([1, 2, 0]), [0, 0, 1]), [1, 2, 0]);
  assert.equal(enPlano({ o, d: [1, 0, 0] }, [0, 0, 1]), null);
  assert.equal(enPlano({ o, d: [0, 0, 1] }, [0, 0, 1]), null);
  junto(enEsfera(hacia(p), 1), p);
  junto(enEsfera(hacia(lejos), 1, true), lejos);
  assert.ok(Math.abs(norma(enEsfera(hacia([0, 0, 9]), 1)) - 1) < 1e-12);
  assert.ok(Math.abs(enRecta(hacia([0.7, 0, 0]), [1, 0, 0]) - 0.7) < 1e-9);
});
