// Escribe matlab/referencia/<escenario>.csv con ~200 muestras de la simulación en JavaScript.
import { readFile, writeFile } from 'node:fs/promises';
import { generarRuido, simularADCS } from '../web/js/nucleo/estimacion.js';
import { simular } from '../web/js/nucleo/simulacion.js';
import { simularMision } from '../web/js/nucleo/mision.js';

const base = new URL('../', import.meta.url);
const { satelite, orbita, escenarios, adcs } = JSON.parse(await readFile(new URL('web/escenarios.json', base)));
for (const [id, e] of Object.entries(escenarios)) {
  const { t, estados } = simular(e, satelite, orbita);
  const salto = Math.max(1, Math.round((t.length - 1) / 200));
  const filas = ['t,q1,q2,q3,q4,w1,w2,w3,h1,h2,h3'];
  for (let k = 0; k < t.length; k += salto) filas.push([t[k], ...estados[k]].map((x) => x.toPrecision(17)).join(','));
  await writeFile(new URL(`matlab/referencia/${id}.csv`, base), filas.join('\n') + '\n');
  console.log(id, filas.length - 1, 'muestras');
}

// Lazo con sensores: el ruido va aparte, para que MATLAB y Simulink usen exactamente el mismo.
const ruido = generarRuido(Math.round(adcs.duracion / adcs.Ts) + 1, adcs.semilla);
const texto = (m, d) => m.map((f) => f.map((x) => Number(x).toPrecision(d)).join(',')).join('\n') + '\n';
await writeFile(new URL('matlab/referencia/adcs_ruido.csv', base), texto(ruido, 17));
const filas = simularADCS(adcs, satelite, orbita, ruido).filter((_, k) => k % 5 === 0)
  .map((f) => [f.t, ...f.q, ...f.w, ...f.h, ...f.qMekf, ...f.betaMekf, ...f.sigma, ...f.qTriad, ...f.qQ]);
await writeFile(new URL('matlab/referencia/adcs.csv', base),
  't,q1,q2,q3,q4,w1,w2,w3,h1,h2,h3,qe1,qe2,qe3,qe4,b1,b2,b3,s1,s2,s3,s4,s5,s6,qt1,qt2,qt3,qt4,qq1,qq2,qq3,qq4\n' + texto(filas, 17));
console.log('adcs', filas.length, 'muestras');

// Los otros experimentos de la página Estimación, muestreados cada 10 s.
const variantes = [{ fuente: 1 }, { usarEstrellas: 0, eclipseDesde: 200, eclipseHasta: 500 },
  { fuente: 1, eclipseDesde: 10, eclipseHasta: 300 }, { usarEstrellas: 0, confianza: 5 }];
const muestras = variantes.flatMap((v, i) => simularADCS({ ...adcs, ...v }, satelite, orbita, ruido)
  .filter((_, k) => k % 20 === 0).map((f) => [i + 1, f.t, ...f.q, ...f.qMekf, ...f.sigma]));
await writeFile(new URL('matlab/referencia/adcs_variantes.csv', base),
  'caso,t,q1,q2,q3,q4,qe1,qe2,qe3,qe4,s1,s2,s3,s4,s5,s6\n' + texto(muestras, 17));
console.log('variantes', muestras.length, 'muestras');

// Misión completa, nominal y con cada falla, cada 100 s.
const { mision } = JSON.parse(await readFile(new URL('web/escenarios.json', base)));
const zM = generarRuido(mision.duracion / mision.Ts + 1, mision.semilla);
const tFalla = [7000, 7000, 12800, 7000, 600];
// El caso 5 es el vuelo sin fallas con un rastreador que se encandila.
const casosM = [...tFalla.map((tf, falla) => ({ falla, tFalla: tf })), { encandila: 1 }];
const vuelos = casosM.flatMap((c, falla) => simularMision({ ...mision, ...c }, adcs.sensores, satelite, orbita, zM).filas
  .filter((_, k) => k % 100 === 0).map((f) => [falla, f.t, ...f.q, ...f.w, ...f.h, f.modo, f.qEst ? 1 : 0, ...(f.qEst ?? [0, 0, 0, 1]), c.tFalla ?? mision.tFalla]));
await writeFile(new URL('matlab/referencia/mision.csv', base),
  'falla,t,q1,q2,q3,q4,w1,w2,w3,h1,h2,h3,modo,listo,qe1,qe2,qe3,qe4,tFalla\n' + texto(vuelos, 17));
console.log('mision', vuelos.length, 'muestras');
