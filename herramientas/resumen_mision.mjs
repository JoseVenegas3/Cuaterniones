// Corre la misión con cada falla: node herramientas/resumen_mision.mjs [caso]
import { readFile } from 'node:fs/promises';
import * as X from '../web/js/nucleo/mision.js';
import { nees } from '../web/js/nucleo/estimacion.js';
const D = JSON.parse(await readFile(new URL('../web/escenarios.json', import.meta.url)));
const casos = {
  nominal: {}, rueda: { falla: X.RUEDA_Y }, sesgo: { falla: X.SESGO }, sesgoSin: { falla: X.SESGO, vigilancia: 0 },
  ruedaSin: { falla: X.RUEDA_Y, vigilancia: 0 }, estrellas: { falla: X.ESTRELLAS }, magneto: { falla: X.MAGNETORQUES, tFalla: 600 }, dipolo: { dipoloResidual: [0.1, -0.1, 0.1] }, dipoloSin: { dipoloResidual: [0.1, -0.1, 0.1], descarga: 0 },
};
const modos = ['frenar', 'al Sol', 'a Chile', 'seguro'], g = 180 / Math.PI;
for (const [n, c] of Object.entries(casos).filter(([k]) => !process.argv[2] || k === process.argv[2])) {
  const t0 = performance.now(), r = X.simularMision({ ...D.mision, ...c }, D.adcs.sensores, D.satelite, D.orbita), ms = performance.now() - t0, F = r.filas;
  console.log(`\n${n} (${ms.toFixed(0)} ms):`, r.eventos.map((e) => `${e.t}s ${e.modo !== undefined ? modos[e.modo] : e.tipo}`).join(', '));
  for (const p of r.pasadas) console.log(`  pasada ${p.desde}-${p.hasta} s, elev ${(p.elevacion * g).toFixed(0)}°, cámara a ${(p.camara * g).toFixed(4)}°, corrida ${(p.corrimiento / 1000).toFixed(3)} km`);
  const rms = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / Math.max(1, v.length));
  const est = F.filter((f) => f.modo === 1 && f.t > 6000);
  const con = F.filter((f) => f.eEst && f.t > 4000);
  console.log('  estimación RMS °', (rms(con.map((f) => Math.hypot(...f.eEst))) * g).toFixed(4), ' panel RMS °', (rms(est.map((f) => f.panel)) * g).toFixed(3), ' h máx mN·m·s', (1e3 * Math.max(...F.flatMap((f) => f.h.map(Math.abs)))).toFixed(1), ' h final', (1e3 * Math.hypot(...F.at(-1).h)).toFixed(2), ' ω final °/s', (Math.hypot(...F.at(-1).w) * g).toFixed(3), ' nis máx', Math.max(...F.map((f) => f.nis ?? 0)).toFixed(0));
}
