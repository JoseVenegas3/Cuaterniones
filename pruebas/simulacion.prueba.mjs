import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as Q from '../web/js/nucleo/cuaternion.js';
import { ambiente, diagnostico, matrizOrbital, simular } from '../web/js/nucleo/simulacion.js';

const { satelite, orbita, escenarios } = JSON.parse(await readFile(new URL('../web/escenarios.json', import.meta.url)));
const correr = (id, cambios = {}) => {
  const s = simular({ ...escenarios[id], ...cambios }, satelite, orbita);
  s.diag = (k) => diagnostico(s.t.at(k), s.estados.at(k), s.esc, satelite, orbita);
  return s;
};

test('giro libre: conserva energía y momento angular inercial, y se da vuelta', () => {
  const s = correr('libre');
  const a = s.diag(0);
  let vuelta = false;
  for (let k = 0; k < s.t.length; k += 50) {
    const d = s.diag(k);
    assert.ok(Math.abs(d.energia / a.energia - 1) < 1e-7);
    assert.ok(Q.norma(Q.resta(d.Hinercial, a.Hinercial)) / Q.norma(a.Hinercial) < 1e-7);
    if (d.w[0] < -0.9) vuelta = true;
  }
  assert.ok(vuelta, 'el eje intermedio es inestable');
});
test('giro libre axisimétrico: precesión analítica a Ω = (Jz − Jt)/Jt · ωz', () => {
  const sat = { ...satelite, J: [0.1, 0.1, 0.04] };
  const s = simular({ ...escenarios.libre, w0: [0.1, 0, 0.5], duracion: 50 }, sat, orbita);
  const W = ((0.04 - 0.1) / 0.1) * 0.5;
  s.t.forEach((t, k) => {
    const [x, y, z] = s.estados[k].slice(4, 7);
    assert.ok(Math.hypot(x - 0.1 * Math.cos(W * t), y - 0.1 * Math.sin(W * t), z - 0.5) < 1e-9);
  });
});
test('RK4 converge con orden 4', () => {
  const fin = (paso) => correr('libre', { paso, duracion: 16 }).estados.at(-1);
  const ref = fin(0.0025);
  const e = [0.04, 0.02].map((p) => Q.norma(Q.resta(fin(p), ref)));
  const orden = Math.log2(e[0] / e[1]);
  assert.ok(orden > 3.7 && orden < 5.3, `orden ${orden}`);
});
test('frenado magnético: la energía nunca crece y el dipolo respeta su límite', () => {
  const s = correr('frenado');
  let antes = Infinity;
  for (let k = 0; k < s.t.length; k += 80) {
    const d = s.diag(k);
    assert.ok(d.energia <= antes * (1 + 1e-9));
    assert.ok(Q.norma(d.dipolo) <= satelite.dipoloMax * (1 + 1e-12));
    antes = d.energia;
  }
  assert.ok(Q.norma(s.diag(-1).w) < 0.05 * Q.norma(s.diag(0).w));
});
test('maniobra: llega al objetivo, respeta límites y no crea momento angular', () => {
  const s = correr('maniobra');
  for (let k = 0; k < s.t.length; k += 5) {
    const d = s.diag(k);
    assert.ok(Math.max(...d.rueda.map(Math.abs)) <= satelite.torqueMaxRueda);
    assert.ok(Q.norma(d.Hinercial) < 1e-9);
  }
  assert.ok(s.diag(-1).errorAngulo < 0.1 * Math.PI / 180);
});
test('maniobra: sin camino corto gira por el lado largo', () => {
  const recorrido = (c) => { const s = correr('maniobra', { caminoCorto: c }); return s.estados.reduce((a, x) => a + Q.norma(x.slice(4, 7)) * s.esc.paso, 0) * 180 / Math.PI; };
  const corto = recorrido(1), largo = recorrido(0);
  assert.ok(Math.abs(corto - 120) < 15, `corto ${corto}`);
  assert.ok(Math.abs(largo - 240) < 25, `largo ${largo}`);
});
test('marco orbital: propio y con o3 al nadir', () => {
  const amb = ambiente(1234, orbita), O = matrizOrbital(amb);
  assert.ok(Math.abs(Q.punto(O[0], Q.cruz(O[1], O[2])) - 1) < 1e-12);
  assert.ok(Math.abs(Q.punto(O[2], amb.rhat) + 1) < 1e-12);
  assert.ok(Math.abs(Q.punto(O[0], amb.vhat) - 1) < 1e-12);
});
test('gradiente de gravedad: la libración pequeña tiene el período analítico', () => {
  const s = correr('nadir', { desvioGrados: [0, 1, 0] });
  const [Jx, Jy, Jz] = satelite.J, n = ambiente(0, orbita).n;
  const T = (2 * Math.PI) / (n * Math.sqrt((3 * (Jx - Jz)) / Jy));
  const cruces = [];
  let previo = null;
  s.t.forEach((t, k) => {
    const c = s.diag(k).qOrbital, y = c[1] * Math.sign(c[3]);
    if (previo !== null && previo < 0 && y >= 0) cruces.push(t);
    previo = y;
  });
  const medido = cruces[1] - cruces[0];
  assert.ok(Math.abs(medido / T - 1) < 0.002, `${medido} vs ${T}`);
});
