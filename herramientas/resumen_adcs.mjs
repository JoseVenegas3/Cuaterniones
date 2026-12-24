// Compara estimadores y escenarios del lazo con sensores: node herramientas/resumen_adcs.mjs
import { readFile } from 'node:fs/promises';
import { simularADCS } from '../web/js/nucleo/estimacion.js';
const D = JSON.parse(await readFile(new URL('../web/escenarios.json', import.meta.url)));
const n = (v) => Math.hypot(...v) * 180 / Math.PI;
const casos = {
  'MEKF, todos los sensores': {}, 'MEKF, sin estrellas': { usarEstrellas: 0 }, 'Control con TRIAD': { fuente: 1 }, 'Control con método q': { fuente: 2 },
  'MEKF, sin estrellas, eclipse 200-500 s': { usarEstrellas: 0, eclipseDesde: 200, eclipseHasta: 500 },
  'TRIAD, eclipse 200-500 s': { fuente: 1, eclipseDesde: 200, eclipseHasta: 500 },
  'TRIAD, eclipse 10-300 s': { fuente: 1, eclipseDesde: 10, eclipseHasta: 300 },
};
for (const [k, c] of Object.entries(casos)) {
  const f = simularADCS({ ...D.adcs, ...c }, D.satelite, D.orbita);
  const r = (g, a, b) => Math.sqrt(f.slice(a, b).reduce((s, x) => s + g(x) ** 2, 0) / (b - a)).toFixed(4);
  console.log(k.padEnd(42), 'RMS 400-600 s [°]: TRIAD', r((x) => n(x.eTriad), 800, 1200), ' q', r((x) => n(x.eQ), 800, 1200), ' MEKF', r((x) => n(x.eMekf), 800, 1200),
    ' actitud del satélite', r((x) => x.apuntamiento * 57.29578, 800, 1200), '| en 300-495 s: MEKF', r((x) => n(x.eMekf), 600, 990), ' actitud del satélite', r((x) => x.apuntamiento * 57.29578, 600, 990));
}
