// El modelo de Capella y las simulaciones deben contar la misma historia: mismos números y requisitos que se cumplen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as Q from '../web/js/nucleo/cuaternion.js';
import * as S from '../web/js/nucleo/simulacion.js';
import * as X from '../web/js/nucleo/mision.js';
const leer = (r) => readFile(new URL(r, import.meta.url), 'utf8');
const D = JSON.parse(await leer('../web/escenarios.json')), xml = await leer('../capella/ADCS_6U/ADCS_6U.capella');
const G = 180 / Math.PI, atributo = (s, n) => s.match(new RegExp(`\\s${n}="([^"]*)"`))?.[1];

test('Capella: cada valor físico es el de escenarios.json', () => {
  const v = [...xml.matchAll(/<ownedPropertyValues xsi:type="[^"]*:FloatPropertyValue"[^>]*>/g)].map(([s]) => s).filter((s) => atributo(s, 'description'));
  assert.equal(v.length, 12);
  for (const s of v) {
    const clave = atributo(s, 'description'), real = clave.split('.').reduce((o, k) => o[k], D);
    assert.ok(Math.abs(Number(atributo(s, 'value')) / real - 1) < 1e-6, `${clave}: ${atributo(s, 'value')} en Capella, ${real} en el archivo`);
  }
});

const limites = Object.fromEntries([...xml.matchAll(/<ownedConstraints[^>]*name="(R\d)\.[\s\S]*?<\/ownedConstraints>/g)].map(([s, id]) => [id, Number(s.match(/name="límite"[^>]*value="([^"]*)"/)[1])]));
const correr = (id) => S.simular(D.escenarios[id], D.satelite, D.orbita);
const volar = (c = {}) => X.simularMision({ ...D.mision, ...c }, D.adcs.sensores, D.satelite, D.orbita);

test('Capella: los requisitos R1 y R2 se cumplen en el laboratorio', () => {
  assert.deepEqual(Object.keys(limites).sort(), ['R1', 'R2', 'R3', 'R4', 'R5', 'R6']);
  const f = correr('frenado'), giro = f.estados.map((x) => Q.norma(x.slice(4, 7)) * G);
  assert.ok(giro[0] > 9.5);
  assert.ok(f.t[giro.findLastIndex((w) => w >= 0.5) + 1] / 3600 <= limites.R1);
  const m = correr('maniobra'), e = m.t.map((t, i) => S.diagnostico(t, m.estados[i], m.esc, D.satelite, D.orbita).errorAngulo * G);
  assert.ok(Math.abs(e[0] - 120) < 0.1);
  assert.ok(m.t[e.findLastIndex((a) => a >= 1) + 1] <= limites.R2);
});

test('Capella: los requisitos R3 a R6 se cumplen en la misión', () => {
  const r = volar();
  assert.ok(1e3 * Math.max(...r.filas.flatMap((f) => f.h.map(Math.abs))) <= limites.R3);
  assert.ok(r.pasadas.length > 0 && r.pasadas.every((p) => p.corrimiento / 1000 <= limites.R4));
  const e = r.filas.filter((f) => f.eEst && f.t > 4000).map((f) => Math.hypot(...f.eEst) * G);
  assert.ok(Math.sqrt(e.reduce((s, x) => s + x * x, 0) / e.length) <= limites.R5);
  const seguro = volar({ falla: X.RUEDA_Y }).eventos.find((q) => q.modo === 3);
  assert.ok(seguro && (seguro.t - D.mision.tFalla) / 60 <= limites.R6);
});
