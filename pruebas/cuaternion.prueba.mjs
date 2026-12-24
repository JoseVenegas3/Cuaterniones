import test from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../web/js/nucleo/cuaternion.js';

const cerca = (a, b, tol = 1e-12) => a.flat().forEach((x, i) => assert.ok(Math.abs(x - b.flat()[i]) < tol, `${a} ≠ ${b}`));
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;
const alguno = () => Q.unitario([azar(), azar(), azar(), azar()]);
const vector = () => [azar(), azar(), azar()];
const repetir = (f) => { for (let i = 0; i < 200; i++) f(); };

test('Hamilton: i² = j² = k² = ijk = −1', () => {
  const i = [1, 0, 0, 0], j = [0, 1, 0, 0], k = [0, 0, 1, 0], menos1 = [0, 0, 0, -1];
  for (const u of [i, j, k]) cerca(Q.hamilton(u, u), menos1);
  cerca(Q.hamilton(Q.hamilton(i, j), k), menos1);
  cerca(Q.hamilton(i, j), k);
  cerca(Q.hamilton(j, i), [0, 0, -1, 0]);
});
test('A(p ⊗ q) = A(p) A(q)', () => repetir(() => {
  const p = alguno(), q = alguno();
  cerca(Q.matrizActitud(Q.producto(p, q)), Q.matmul(Q.matrizActitud(p), Q.matrizActitud(q)));
}));
test('A(q) es ortogonal y propia', () => repetir(() => {
  const A = Q.matrizActitud(alguno());
  cerca(Q.matmul(A, Q.transpuesta(A)), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
  cerca([Q.punto(A[0], Q.cruz(A[1], A[2]))], [1]);
}));
test('A(q) coincide con la fórmula de Euler cos θ I − sen θ [e×] + (1 − cos θ) e eᵀ', () => repetir(() => {
  const e = Q.unitario(vector()), th = azar() * Math.PI, v = vector();
  const esperado = Q.suma(Q.suma(Q.escalar(Math.cos(th), v), Q.escalar(-Math.sin(th), Q.cruz(e, v))),
    Q.escalar((1 - Math.cos(th)) * Q.punto(e, v), e));
  cerca(Q.matvec(Q.matrizActitud(Q.desdeEjeAngulo(e, th)), v), esperado);
}));
test('q v q⁻¹ (Hamilton) rota el vector: es A(q)ᵀ v', () => repetir(() => {
  const q = alguno(), v = vector();
  const r = Q.hamilton(Q.hamilton(q, [...v, 0]), Q.conjugado(q));
  cerca(r.slice(0, 3), Q.matvec(Q.transpuesta(Q.matrizActitud(q)), v));
  cerca([r[3]], [0]);
}));
test('q y −q son la misma actitud', () => repetir(() => {
  const q = alguno();
  cerca(Q.matrizActitud(q), Q.matrizActitud(Q.escalar(-1, q)));
}));
test('matriz → cuaternión → matriz, en las cuatro ramas de Shepperd', () => {
  repetir(() => { const A = Q.matrizActitud(alguno()); cerca(Q.matrizActitud(Q.desdeMatriz(A)), A); });
  for (const e of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    const A = Q.matrizActitud(Q.desdeEjeAngulo(e, Math.PI));
    cerca(Q.matrizActitud(Q.desdeMatriz(A)), A);
  }
});
test('Euler 3-2-1 de ida y vuelta, también en la singularidad', () => {
  repetir(() => {
    const [a, b, c] = [azar() * 3.1, azar() * 1.5, azar() * 3.1];
    const r = Q.aEuler321(Q.desdeEuler321(a, b, c));
    cerca([r.guinada, r.cabeceo, r.alabeo], [a, b, c], 1e-8);
  });
  for (const s of [1, -1]) {
    const q = Q.desdeEuler321(0.7, s * Math.PI / 2, 0.2), r = Q.aEuler321(q);
    assert.ok(r.singular);
    cerca(Q.matrizActitud(Q.desdeEuler321(r.guinada, r.cabeceo, r.alabeo)), Q.matrizActitud(q), 1e-7);
  }
});
test('la derivada coincide con diferencias finitas: A(t+dt) = A(ω dt) A(t)', () => repetir(() => {
  const q = alguno(), w = vector(), dt = 1e-5;
  const paso = (s) => Q.producto(Q.desdeEjeAngulo(w, s * Q.norma(w) * dt), q);
  cerca(Q.escalar(1 / (2 * dt), Q.resta(paso(1), paso(-1))), Q.derivada(q, w), 1e-8);
}));
test('estereográfica: 1 va al origen, los imaginarios puros quedan fijos y −1 no tiene imagen', () => {
  cerca(Q.estereografica([0, 0, 0, 1]), [0, 0, 0]);
  cerca(Q.estereografica([0.6, 0, 0.8, 0]), [0.6, 0, 0.8]);
  assert.equal(Q.estereografica([0, 0, 0, -1]), null);
});
