import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as Q from '../web/js/nucleo/cuaternion.js';
import * as X from '../web/js/nucleo/mision.js';
const D = JSON.parse(await readFile(new URL('../web/escenarios.json', import.meta.url)));
const GRADO = Math.PI / 180, M = X.preparar(D.mision, D.orbita);
const volar = (c = {}) => X.simularMision({ ...D.mision, ...c }, D.adcs.sensores, D.satelite, D.orbita);
const foto = (r) => r.pasadas.reduce((a, b) => (b.elevacion > a.elevacion ? b : a));

test('fecha juliana y Sol: J2000, equinoccio y solsticio', () => {
  assert.equal(X.diaJuliano([2000, 1, 1, 12, 0, 0]), 2451545);
  const s = X.direccionSol(X.diaJuliano([2000, 3, 20, 7, 35, 0])); // equinoccio de marzo de 2000
  assert.ok(Math.abs(s[2]) < 3e-4 && s[0] > 0.9999);
  assert.ok(Math.abs(Math.asin(X.direccionSol(X.diaJuliano([2000, 6, 21, 1, 48, 0]))[2]) / GRADO - 23.44) < 0.01);
});
test('J2: la órbita secular coincide con integrar el movimiento con achatamiento', () => {
  const { mu, radioTierra: Re } = D.orbita, J2 = D.mision.J2, r0 = M.r, i = M.i, dt = 5, N = 11400; // diez órbitas
  const ac = ([x, y, z]) => { const r2 = x * x + y * y + z * z, r = Math.sqrt(r2), k = (1.5 * J2 * Re * Re) / r2, s = (5 * z * z) / r2; return [x * (1 - k * (s - 1)), y * (1 - k * (s - 1)), z * (1 - k * (s - 3))].map((v) => (-mu / r ** 3) * v); };
  let x = [r0, 0, 0], v = [0, Math.cos(i), Math.sin(i)].map((c) => c * Math.sqrt(mu / r0));
  const nodos = []; // cruces ascendentes del ecuador: miden el giro del plano
  for (let k = 0; k < N; k++) {
    const a = ac(x), xm = Q.suma(x, Q.escalar(dt / 2, v)), vm = Q.suma(v, Q.escalar(dt / 2, a)), a2 = ac(xm), xm2 = Q.suma(x, Q.escalar(dt / 2, vm)), vm2 = Q.suma(v, Q.escalar(dt / 2, a2)), a3 = ac(xm2), x3 = Q.suma(x, Q.escalar(dt, vm2)), v3 = Q.suma(v, Q.escalar(dt, a3)), a4 = ac(x3);
    const n = x.map((q, j) => q + (dt / 6) * (v[j] + 2 * vm[j] + 2 * vm2[j] + v3[j]));
    v = v.map((q, j) => q + (dt / 6) * (a[j] + 2 * a2[j] + 2 * a3[j] + a4[j]));
    if (x[2] < 0 && n[2] >= 0) { const f = -x[2] / (n[2] - x[2]); nodos.push([(k + f) * dt, Math.atan2(x[1] + f * (n[1] - x[1]), x[0] + f * (n[0] - x[0]))]); }
    x = n;
  }
  const giro = (nodos.at(-1)[1] - nodos[0][1]) / (nodos.at(-1)[0] - nodos[0][0]);
  assert.ok(Math.abs(giro / M.dNodo - 1) < 0.01, `${giro} vs ${M.dNodo}`);
  assert.ok(Math.abs((M.dNodo * 86400) / GRADO - 0.98) < 0.01); // casi heliosíncrona
});
test('la referencia es consistente: integrar su velocidad reproduce la actitud', () => {
  for (const modo of [X.SOL, X.CHILE]) {
    let q = X.referencia(modo, 12950, 1, M).q;
    for (let t = 12950; t < 13150; t++) { const r = X.referencia(modo, t + 0.5, 0.01, M); q = Q.producto(Q.desdeEjeAngulo(Q.norma(r.w) > 0 ? r.w : [1, 0, 0], Q.norma(r.w)), q); }
    const f = X.referencia(modo, 13150, 1, M).q;
    assert.ok(Q.aEjeAngulo(Q.error(q, f)).angulo < 2e-4);
  }
});
test('misión nominal: frena, apunta al Sol, sobrevive a la sombra y logra la foto', () => {
  const r = volar(), modos = r.eventos.filter((e) => e.tipo === 'modo').map((e) => e.modo);
  assert.deepEqual(modos, [X.SOL, X.CHILE, X.SOL, X.CHILE, X.SOL]);
  assert.ok(foto(r).luz && foto(r).corrimiento < 1000);
  // En régimen, el error se queda dentro de 3σ por eje casi siempre.
  const f = r.filas.filter((x) => x.t > 4000), fuera = f.filter((x) => x.eEst.some((e, i) => Math.abs(e) > 3 * x.sigma[i])).length / f.length;
  assert.ok(fuera < 0.03, `fuera de 3σ: ${fuera}`);
});
test('rueda trabada: la vigilancia pasa a modo seguro y el satélite termina casi quieto', () => {
  const r = volar({ falla: X.RUEDA_Y });
  assert.equal(r.eventos.at(-1).modo ?? r.filas.at(-1).modo, X.SEGURO);
  assert.ok(Q.norma(r.filas.at(-1).w) < 0.5 * GRADO);
});
test('salto del sesgo antes de la foto: solo se salva con vigilancia', () => {
  const c = { falla: X.SESGO, tFalla: 13000 };
  assert.ok(foto(volar(c)).corrimiento < 1000);
  assert.ok(foto(volar({ ...c, vigilancia: 0 })).corrimiento > 50000);
});
test('satélite magnetizado: sin descarga las ruedas se llenan; con descarga hay foto', () => {
  const c = { dipoloResidual: [0.2, -0.2, 0.2] };
  const sin = volar({ ...c, descarga: 0 }), con = volar(c);
  assert.equal(sin.filas.at(-1).modo, X.SEGURO);
  assert.ok(foto(con).corrimiento < 2000);
});
