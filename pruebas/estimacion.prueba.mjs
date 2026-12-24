import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as Q from '../web/js/nucleo/cuaternion.js';
import * as E from '../web/js/nucleo/estimacion.js';

const { satelite, orbita, adcs } = JSON.parse(await readFile(new URL('../web/escenarios.json', import.meta.url)));
const GRADO = Math.PI / 180;
const correr = (cambios = {}) => E.simularADCS({ ...adcs, ...cambios }, satelite, orbita);
const Z = E.generarRuido(4000, 11);
const dirs = (z) => [Q.unitario(z.slice(4, 7)), Q.unitario(z.slice(7, 10))];
const rms = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);

test('el generador entrega normales estándar', () => {
  const v = Z.flat(), m = v.reduce((a, b) => a + b) / v.length;
  assert.ok(Math.abs(m) < 0.015);
  assert.ok(Math.abs(rms(v) - 1) < 0.015);
  assert.ok(Math.abs(v.filter((x) => Math.abs(x) < 1).length / v.length - 0.6827) < 0.01);
});
test('TRIAD y método q recuperan la actitud exacta, también en giros de 180°', () => {
  const casos = Z.slice(0, 300).map((z) => [Q.unitario(z.slice(0, 4)), z]);
  for (const e of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) casos.push([[...e, 0], Z[5]]);
  for (const [q, z] of casos) {
    const [r1, r2] = dirs(z), A = Q.matrizActitud(q), b1 = Q.matvec(A, r1), b2 = Q.matvec(A, r2);
    assert.ok(Q.norma(E.errorActitud(q, E.triad(b1, b2, r1, r2))) < 1e-6);
    assert.ok(Q.norma(E.errorActitud(q, E.metodoQ([b1, b2], [r1, r2], [3, 1]))) < 1e-6);
  }
});
test('método q: el error medido tiene la covarianza teórica', () => {
  const q = Q.unitario([0.3, -0.2, 0.5, 0.7]), A = Q.matrizActitud(q), r = [[1, 0, 0], Q.unitario([0.4, 1, 0.2])], s = [0.002, 0.01];
  const b = r.map((v) => Q.matvec(A, v)), C = E.covarianzaVectores(b, s);
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const z of Z) {
    const m = b.map((v, n) => Q.unitario(Q.suma(v, Q.escalar(s[n], z.slice(3 * n, 3 * n + 3)))));
    const e = E.errorActitud(q, E.metodoQ(m, r, s.map((x) => 1 / x ** 2)));
    e.forEach((x, i) => e.forEach((y, j) => { M[i][j] += (x * y) / Z.length; }));
  }
  const escala = Math.max(...C.map((f, i) => f[i]));
  M.forEach((f, i) => f.forEach((v, j) => assert.ok(Math.abs(v - C[i][j]) < 0.07 * escala, `${i}${j}: ${v} vs ${C[i][j]}`)));
});
test('la matriz de transición coincide con la integración numérica', () => {
  for (const w of [[0.3, -0.5, 0.2], [1e-7, 0, 2e-7], [0, 0, 0]]) {
    const dt = 0.5, n = 2000, F = E.transicion(w, dt);
    for (let c = 0; c < 6; c++) {
      let x = Array.from({ length: 6 }, (_, i) => (i === c ? 1 : 0));
      const f = (v) => [...Q.resta(Q.escalar(-1, Q.cruz(w, v.slice(0, 3))), v.slice(3)), 0, 0, 0];
      for (let i = 0; i < n; i++) { const m = Q.suma(x, Q.escalar(dt / n / 2, f(x))); x = Q.suma(x, Q.escalar(dt / n, f(m))); }
      x.forEach((v, i) => assert.ok(Math.abs(v - F[i][c]) < 1e-7));
    }
  }
});
test('filtro honesto: el NEES promedio de 60 vuelos es 6 (con y sin rastreador de estrellas)', () => {
  for (const usarEstrellas of [1, 0]) {
    const suma = new Map();
    for (let i = 0; i < 60; i++) {
      const f = correr({ semilla: 100 + i, usarEstrellas, duracion: 200 });
      for (const k of [20, 60, 120, 240, 400]) suma.set(k, (suma.get(k) ?? 0) + E.nees(f[k]) / 60);
    }
    // Para 60 vuelos y 6 estados, el 99,9 % de los promedios cae en 6 ± 3,29·√(12/60).
    for (const [k, v] of suma) assert.ok(Math.abs(v - 6) < 1.47, `estrellas ${usarEstrellas}, k = ${k}: ${v.toFixed(2)}`);
  }
});
test('un filtro sobreconfiado queda en evidencia', () => {
  const f = correr({ confianza: 5, duracion: 300, usarEstrellas: 0 });
  const m = f.slice(100).reduce((s, x) => s + E.nees(x), 0) / (f.length - 100);
  assert.ok(m > 15, `NEES ${m}`);
});
test('el MEKF estima el sesgo y supera a los métodos estáticos', () => {
  const f = correr({ usarEstrellas: 0 }).slice(-400);
  const r = (k) => rms(f.map((x) => Q.norma(x[k])));
  assert.ok(r('eMekf') < 0.5 * r('eQ'));
  assert.ok(Q.norma(Q.resta(f.at(-1).beta, f.at(-1).betaMekf)) < 0.1 * Q.norma(f.at(-1).beta));
});
test('sin estimar el sesgo queda un error de apuntamiento de 2·kd·β/kp', () => {
  const f = correr({ fuente: E.METODO_Q }).slice(-600);
  const media = [0, 1, 2].map((i) => f.reduce((s, x) => s + E.errorActitud(x.q, adcs.qRef)[i], 0) / f.length);
  const teoria = Q.escalar((-2 * adcs.kd) / adcs.kp, f.at(-1).beta);
  assert.ok(Q.norma(Q.resta(media, teoria)) < 0.05 * Q.norma(teoria), `${media} vs ${teoria}`);
  const m = correr().slice(-200);
  assert.ok(rms(m.map((x) => x.apuntamiento)) < 0.02 * GRADO);
});
test('NEES finito cuando el giróscopo no tiene sesgo', () => {
  const f = correr({ duracion: 5, sensores: { ...adcs.sensores, sesgoInicialGrados: 0 } });
  assert.ok(f.every((x) => Number.isFinite(E.nees(x))));
});
test('sin Sol en t = 0 avisa en vez de inventar una actitud', () => {
  assert.throws(() => correr({ duracion: 5, eclipseDesde: 0, eclipseHasta: 9 }), RangeError);
});
test('la mira de la cámara es exacta también en giros grandes', () => {
  const r = (e, g) => E.miraCamara(Q.desdeEjeAngulo(e, g * GRADO), [0, 0, 0, 1]);
  assert.ok(Math.abs(r([1, 1, 1], 120).angulo - 90 * GRADO) < 1e-12);
  assert.ok(r([0, 0, 1], 70).angulo < 1e-12); // girar sobre su eje no mueve la mira
  const m = r([0, 1, 0], 1); // giro positivo en y: la cámara se va hacia +x
  assert.ok(Math.abs(m.angulo - GRADO) < 1e-12 && m.direccion[0] > 0.999);
});
