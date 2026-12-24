// Diagrama del lazo de control con valores en vivo. Cada bloque existe con el mismo
// nombre en matlab/actitud_satelite.slx.
import { norma } from './nucleo/cuaternion.js';
import { sig, vec } from './formato.js';

export const BLOQUES = {
  ambiente: {
    nombre: 'Ambiente', x: 20,
    que: 'Dice dónde está el satélite y qué campo magnético lo rodea. Aquí la órbita es circular y el campo es un dipolo alineado con el eje de la Tierra.',
    ecuacion: '<b>B</b> = B₀ (R/r)³ [ẑ − 3(ẑ·r̂) r̂]',
    libro: 'Markley y Crassidis: los capítulos finales, sobre órbitas y modelos del ambiente.',
    simulink: 'Bloque <b>Ambiente</b>, un MATLAB Function. Para subir la fidelidad, el Aerospace Blockset ofrece <b>Orbit Propagator</b> e <b>International Geomagnetic Reference Field</b>.',
    codigo: 'B = P.B0*(P.radioTierra/r)^3 * (polo - 3*(polo\'*rhat)*rhat);\nB_b = matriz_actitud(q) * B;',
  },
  controlador: {
    nombre: 'Controlador', x: 205,
    que: 'Es el software de vuelo: compara la actitud actual con la deseada y decide qué torque pedir. Aquí recibe la actitud exacta; en un satélite real recibe una estimación hecha con sensores ruidosos, que puedes probar en la página Estimación.',
    ecuacion: '<b>L</b> = −k<sub>p</sub> sgn(δq₄) δ<b>q</b><sub>1:3</sub> − k<sub>d</sub> <b>ω</b>',
    libro: 'Markley y Crassidis: capítulo 7 (control de actitud, regulación, frenado magnético). La estimación está en los capítulos 5 y 6.',
    simulink: 'Bloque <b>Controlador</b>, un MATLAB Function que llama a <code>ley_control.m</code>. El error usa δq = q ⊗ q<sub>ref</sub>⁻¹.',
    codigo: 'dq = producto_q(q, [-P.qRef(1:3); P.qRef(4)]);\nif P.caminoCorto ~= 0 && dq(4) < 0, signo = -1; end\nL_pedido = -P.kp*signo*dq(1:3) - P.kd*w;',
  },
  actuadores: {
    nombre: 'Actuadores', x: 390,
    que: 'Convierte lo pedido en lo posible. Las ruedas tienen torque y velocidad máximos; los magnetorques, un dipolo máximo.',
    ecuacion: '|L<sub>i</sub>| ≤ L<sub>máx</sub>,&ensp; |h<sub>i</sub>| ≤ h<sub>máx</sub>,&ensp; <b>L</b><sub>mag</sub> = <b>m</b> × <b>B</b>',
    libro: 'Markley y Crassidis: capítulo 4 (sensores y actuadores).',
    simulink: 'Bloque <b>Actuadores</b>. También podrías armarlo con el bloque nativo <b>Saturation</b> y un producto cruz.',
    codigo: 'L_rueda = min(max(L_pedido, -P.torqueMaxRueda), P.torqueMaxRueda);\nllena = abs(h) >= P.momentoMaxRueda & -L_rueda.*h > 0;\nL_rueda(llena) = 0;',
  },
  dinamica: {
    nombre: 'Dinámica', x: 575,
    que: 'La ecuación de Euler: cómo cambia la velocidad angular cuando actúan torques. El término cruzado explica por qué un cuerpo sin torques puede darse vuelta solo.',
    ecuacion: 'J <b>ω̇</b> = <b>L</b> − <b>ω</b> × (J<b>ω</b> + <b>h</b>),&ensp; <b>ḣ</b> = −<b>L</b><sub>rueda</sub>',
    libro: 'Markley y Crassidis: capítulo 3 (cinemática y dinámica de actitud).',
    simulink: 'Subsistema <b>Dinámica</b>, armado con bloques nativos: suma, ganancia <code>inv(P.J)</code> e integradores. Su gemelo es <b>Attitude Dynamics</b>, del Aerospace Blockset.',
    codigo: '% Suma de torques -> J inversa -> Integra w\ndw = P.J \\ (L_ext + L_rueda - cross(w, P.J*w + h));\ndh = -L_rueda;',
  },
  cinematica: {
    nombre: 'Cinemática', x: 760,
    que: 'Traduce velocidad angular en actitud. Aquí el cuaternión se luce: la ecuación es lineal, no tiene senos ni singularidades y basta normalizar.',
    ecuacion: '<i>q̇</i> = ½ [<b>ω</b>; 0] ⊗ <i>q</i>',
    libro: 'Markley y Crassidis: capítulo 2 (representaciones) y capítulo 3 (cinemática).',
    simulink: 'Subsistema <b>Cinemática</b>: <b>Quaternion Multiplication</b>, ganancia de ½, integrador y <b>Quaternion Normalize</b>. Ojo: aquí el escalar va primero y los factores van al revés.',
    codigo: '% Escalar primero, producto de Hamilton\nqdot = 0.5*quatmultiply(q, [0 w]);\nq    = q / norm(q);',
  },
};

export function dibujarDiagrama(caja, alAbrir) {
  const an = 130, y = 60, al = 64, ids = Object.keys(BLOQUES);
  const cable = (d) => `<path class="cable" marker-end="url(#punta)" d="${d}"/>`;
  const senal = (id, x, yy, s) => `<text class="senal" x="${x}" y="${yy}">${s}</text><text class="valor" data-v="${id}" x="${x}" y="${yy + 19}"></text>`;
  const fila = (id, x, yy, s) => `<text class="senal" x="${x}" y="${yy}">${s} = <tspan class="valor" data-v="${id}"></tspan></text>`;
  let s = `<svg viewBox="0 0 990 262" aria-label="Diagrama del lazo de control de actitud"><defs><marker id="punta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" fill="#16213f"/></marker></defs>`;
  for (const [a, b] of [['ambiente', 'controlador'], ['controlador', 'actuadores'], ['actuadores', 'dinamica'], ['dinamica', 'cinematica']])
    s += cable(`M${BLOQUES[a].x + an} ${y + al / 2}H${BLOQUES[b].x - 1}`);
  s += cable(`M${760 + an} ${y + al / 2}H970`);
  // Realimentaciones: ω y q vuelven al controlador; q también al ambiente.
  s += cable(`M732 ${y + al / 2}V184H290V${y + al + 1}`) + cable(`M925 ${y + al / 2}V226H250V${y + al + 1}`) + cable(`M250 226H85V${y + al + 1}`);
  s += senal('B', 177, 28, 'B') + senal('Lp', 362, 28, 'L pedido') + senal('L', 547, 28, 'L aplicado') + fila('w', 510, 176, 'ω') + fila('q', 590, 218, 'q');
  for (const id of ids) {
    const b = BLOQUES[id];
    s += `<g class="bloque" role="button" tabindex="0" data-b="${id}" aria-pressed="false"><rect x="${b.x}" y="${y}" width="${an}" height="${al}" rx="3"/><text x="${b.x + an / 2}" y="${y + al / 2 + 5}">${b.nombre}</text></g>`;
  }
  caja.innerHTML = s + '</svg>';
  const bloques = [...caja.querySelectorAll('.bloque')];
  for (const g of bloques) {
    g.addEventListener('click', () => alAbrir(g.dataset.b));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alAbrir(g.dataset.b); } });
  }
  const poner = (k, t) => { caja.querySelector(`[data-v="${k}"]`).textContent = t; };
  return {
    marcar(id) { for (const g of bloques) g.setAttribute('aria-pressed', g.dataset.b === id); },
    valores(d) {
      poner('B', `${sig(norma(d.B) * 1e6)} µT`);
      poner('Lp', `${sig(norma(d.pedido) * 1e6)} µN·m`);
      poner('L', `${sig(norma(d.externo.map((x, i) => x + d.rueda[i])) * 1e6)} µN·m`);
      poner('w', `${vec(d.w.map((x) => (x * 180) / Math.PI), 2)} °/s`);
      poner('q', vec(d.q, 3));
    },
  };
}
