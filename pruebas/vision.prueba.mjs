import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as Q from '../web/js/nucleo/cuaternion.js';
import { direccion, generarRuido, radioTierra, rastreadorVe } from '../web/js/nucleo/estimacion.js';
import * as X from '../web/js/nucleo/mision.js';
import * as V from '../web/js/nucleo/vision.js';
const D = JSON.parse(await readFile(new URL('../web/escenarios.json', import.meta.url)));
const GRADO = Math.PI / 180, M = X.preparar(D.mision, D.orbita), Re = D.orbita.radioTierra, rho = radioTierra(M.r, Re), exc = { sol: 45, tierra: 20 };
const frac = (montaje, F) => V.disponibilidad(direccion(montaje), F, rho, exc);

test('el borde de la Tierra coincide con trazar rayos contra una esfera', () => {
  for (const [a, b, c] of generarRuido(2000, 5)) {
    const d = Q.unitario([a, b, c]), pos = [0, 0, M.r], s = Q.punto(pos, d); // satélite en +z, nadir en −z
    const toca = s < 0 && s * s - (M.r ** 2 - Re ** 2) > 0;
    const { aBorde } = rastreadorVe(d, [1, 0, 0], [0, 0, -1], false, rho, exc);
    assert.equal(aBorde < 0, toca);
  }
});
test('el Sol solo encandila de día y la Tierra, siempre', () => {
  const x = [1, 0, 0], z = [0, 0, 1];
  assert.equal(rastreadorVe(x, x, [-1, 0, 0], true, rho, exc).ve, false);
  assert.equal(rastreadorVe(x, x, [-1, 0, 0], false, rho, exc).ve, true);
  assert.equal(rastreadorVe(z, x, z, false, rho, exc).ve, false);
});
test('la actitud ideal hace lo que dice: paneles al Sol o cámara al suelo', () => {
  for (const f of V.recorrer(V.AL_SOL, M, 50)) assert.ok(Math.abs(f.sol[0] - 1) < 1e-12);
  for (const f of V.recorrer(V.AL_SUELO, M, 50)) assert.ok(Math.abs(f.nadir[2] - 1) < 1e-12);
});
test('lo que enseña la página es cierto', () => {
  const [sol, suelo, mision] = [V.AL_SOL, V.AL_SUELO, V.MISION].map((m) => V.recorrer(m, M, 480));
  const mejor = (F) => Math.max(...V.mapa(F, rho, exc, 2).flat());
  assert.ok(Math.abs(frac([180, 0], sol) - 0.5) < 0.05);
  // Con los paneles al Sol solo sirve la perpendicular a la órbita, con 2° de margen.
  const n = Q.matvec(Q.matrizActitud(sol[0].q), sol[0].amb.normal), az = Math.atan2(-n[1], -n[0]) / GRADO, el = -Math.asin(n[2]) / GRADO;
  assert.ok(frac([az, el], sol) === 1 && frac([az, el + 4], sol) < 1);
  assert.ok(frac([0, 0], suelo) === 1 && frac([180, 0], suelo) === 1);
  assert.ok(frac([0, -90], suelo) < 0.85 && frac([90, 0], suelo) < 0.9);
  assert.ok(mejor(mision) >= 0.9 && mejor(mision) < 0.97);
});
test('en la misión, un rastreador mal montado se ciega y aun así hay foto', () => {
  const r = X.simularMision({ ...D.mision, encandila: 1 }, D.adcs.sensores, D.satelite, D.orbita), foto = r.pasadas.at(-1);
  const F = r.filas.filter((f) => f.t > 4000 && f.modo === X.SOL), ve = F.filter((f) => f.hayEst).length / F.length;
  assert.ok(ve > 0.2 && ve < 0.8, `ve ${ve}`);
  assert.ok(foto.corrimiento < 3000, `corrimiento ${foto.corrimiento}`);
});
