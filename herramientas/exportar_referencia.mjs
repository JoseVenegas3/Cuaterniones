// Escribe matlab/referencia/<escenario>.csv con ~200 muestras de la simulación en JavaScript.
import { readFile, writeFile } from 'node:fs/promises';
import { simular } from '../web/js/nucleo/simulacion.js';

const base = new URL('../', import.meta.url);
const { satelite, orbita, escenarios } = JSON.parse(await readFile(new URL('web/escenarios.json', base)));
for (const [id, e] of Object.entries(escenarios)) {
  const { t, estados } = simular(e, satelite, orbita);
  const salto = Math.max(1, Math.round((t.length - 1) / 200));
  const filas = ['t,q1,q2,q3,q4,w1,w2,w3,h1,h2,h3'];
  for (let k = 0; k < t.length; k += salto) filas.push([t[k], ...estados[k]].map((x) => x.toPrecision(17)).join(','));
  await writeFile(new URL(`matlab/referencia/${id}.csv`, base), filas.join('\n') + '\n');
  console.log(id, filas.length - 1, 'muestras');
}
