// Calcula la misión fuera del hilo principal, para que la página no se congele.
import { simularMision } from './nucleo/mision.js';
let datos;
onmessage = async ({ data: { id, cambios } }) => {
  try {
    datos ??= await (await fetch(new URL('../escenarios.json', import.meta.url))).json();
    const cfg = { ...datos.mision, ...cambios };
    const { filas, eventos, pasadas } = simularMision(cfg, datos.adcs.sensores, datos.satelite, datos.orbita);
    postMessage({ id, cfg, eventos, pasadas, filas: filas.filter((_, k) => k % 5 === 0) }); // una fila cada 5 s
  } catch (e) { postMessage({ id, error: e.message }); }
};
