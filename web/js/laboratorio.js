import { aEjeAngulo, aEuler321, aMatlab, conjugado, matrizActitud, matvec, norma, resta, unitario } from './nucleo/cuaternion.js';
import { ambiente, diagnostico, simular } from './nucleo/simulacion.js';
import { COLOR, T, Visor } from './escena3d.js';
import { cuaternionHTML, GRADO, num, sig, vec } from './formato.js';
import { Grafico } from './grafico.js';
import { BLOQUES, dibujarDiagrama } from './diagrama.js';

const $ = (s) => document.querySelector(s);
const { satelite, orbita, escenarios } = await (await fetch('escenarios.json')).json();
const EJES = [{ nombre: 'x', color: '#c2183c' }, { nombre: 'y', color: '#12a07a' }, { nombre: 'z', color: '#2b5fd0' }];
const [Jx, Jy, Jz] = satelite.J;

// Cada parámetro sabe leer y escribir el escenario (e) o el satélite (s), y cómo se dice en MATLAB.
const CASOS = {
  libre: {
    texto: 'Sin torques. El satélite gira en torno a un eje principal, con una perturbación del 1 %. Prueba los tres ejes: solo uno es inestable.',
    parametros: [
      { tipo: 'opcion', id: 'eje', etiqueta: 'Eje de giro', valor: 0, opciones: [`x, inercia intermedia (${num(Jx, 3)} kg·m²)`, `y, inercia mayor (${num(Jy, 3)} kg·m²)`, `z, inercia menor (${num(Jz, 3)} kg·m²)`],
        aplicar: (v, e) => { e.w0 = [0.01, 0.01, 0.01]; e.w0[v] = 1; }, matlab: (v) => `P.w0 = 0.01*ones(3,1); P.w0(${v + 1}) = 1;` },
    ],
  },
  frenado: {
    texto: 'Recién desplegado, el satélite gira sin control. Los magnetorques solo producen torque perpendicular al campo terrestre, por eso el frenado toma horas.',
    parametros: [
      { id: 'w', etiqueta: 'Velocidad inicial', unidad: ' °/s', min: 1, max: 20, paso: 0.5, valor: 10, aplicar: (v, e) => { e.w0 = unitario([0.1, -0.08, 0.12]).map((x) => x * v * GRADO); }, matlab: (v) => `P.w0 = deg2rad(${v})*[0.10;-0.08;0.12]/norm([0.10 -0.08 0.12]);` },
      { id: 'k', etiqueta: 'Ganancia k', unidad: '·10⁻⁴ N·m·s', min: 0.2, max: 6, paso: 0.2, valor: 1.8, dec: 1, aplicar: (v, e) => { e.k = v * 1e-4; }, matlab: (v) => `P.k = ${v}e-4;` },
      { id: 'm', etiqueta: 'Dipolo máximo', unidad: ' A·m²', min: 0.05, max: 0.5, paso: 0.05, valor: 0.2, dec: 2, aplicar: (v, e, s) => { s.dipoloMax = v; }, matlab: (v) => `P.dipoloMax = ${v};` },
    ],
  },
  maniobra: {
    texto: 'Hay que girar 120° y quedar quieto. Las ruedas aceleran hacia un lado y el satélite reacciona hacia el otro. La actitud inicial tiene parte escalar negativa.',
    parametros: [
      { id: 'kp', etiqueta: 'Ganancia proporcional kp', unidad: '·10⁻³ N·m', min: 0.5, max: 20, paso: 0.5, valor: 10, dec: 1, aplicar: (v, e) => { e.kp = v * 1e-3; }, matlab: (v) => `P.kp = ${v}e-3;` },
      { id: 'kd', etiqueta: 'Ganancia derivativa kd', unidad: '·10⁻³ N·m·s', min: 0, max: 120, paso: 1, valor: 45, aplicar: (v, e) => { e.kd = v * 1e-3; }, matlab: (v) => `P.kd = ${v}e-3;` },
      { id: 'L', etiqueta: 'Torque máximo por rueda', unidad: ' mN·m', min: 0.1, max: 5, paso: 0.1, valor: 2, dec: 1, aplicar: (v, e, s) => { s.torqueMaxRueda = v * 1e-3; }, matlab: (v) => `P.torqueMaxRueda = ${v}e-3;` },
      { tipo: 'casilla', id: 'corto', etiqueta: 'Elegir el camino corto (signo de q₄)', valor: true, aplicar: (v, e) => { e.caminoCorto = v ? 1 : 0; }, matlab: (v) => `P.caminoCorto = ${v ? 1 : 0};` },
    ],
  },
  nadir: {
    texto: 'Sin motores. La parte más baja del satélite siente un poco más de gravedad, y eso lo hace oscilar como un péndulo en torno a la vertical. La vista gira con la órbita.',
    parametros: [
      { id: 'd', etiqueta: 'Desvío inicial en cabeceo', unidad: '°', min: 0, max: 80, paso: 1, valor: 10, aplicar: (v, e) => { e.desvioGrados = [0, v, 0]; },
        matlab: (v) => `% Desvío inicial de ${v}° en cabeceo:\nd = deg2rad(${v}); P0 = P; n = sqrt(P.mu/(P.radioTierra+P.altura)^3);\nq10 = [0; sin(deg2rad(5)); 0; cos(deg2rad(5))];   % desvío que trae el archivo\nqO = producto_q([-q10(1:3); q10(4)], P0.q0);\nP.q0 = producto_q([0; sin(d/2); 0; cos(d/2)], qO); P.w0 = [0; -n; 0];` },
    ],
  },
};

// ---- Escena -----------------------------------------------------------------
const visor = new Visor($('.visor'));
const marco = new T.Group(); visor.escena.add(marco);
visor.triada(marco, 1.9, false, '', 0.012);
const cuerpo = new T.Group(); visor.escena.add(cuerpo);
visor.satelite(cuerpo); visor.triada(cuerpo, 1.45, true, '′', 0.022);
const flecha = visor.flecha(visor.escena, COLOR.w, 0.03);
const rotFlecha = visor.rotulo(visor.escena, '', [0, 0, 0], 'r');
visor.mirar([4.6, -5, 3]);

// ---- Estado -----------------------------------------------------------------
let id = 'maniobra', sim, sat, serie, indice = 0, bloque = 'controlador', graficos = [];
const valores = Object.fromEntries(Object.entries(CASOS).map(([k, c]) => [k, Object.fromEntries(c.parametros.map((p) => [p.id, p.valor]))]));
const LATERAL = {
  libre: { titulo: 'Momento angular del cuerpo', unidad: 'N·m·s', series: EJES, f: (d) => d.w.map((w, i) => sat.J[i] * w) },
  frenado: { titulo: 'Energía cinética', unidad: 'mJ', series: [{ nombre: 'T', color: '#c27a00' }], f: (d) => [d.energia * 1e3] },
  maniobra: { titulo: 'Error de apuntamiento', unidad: '°', series: [{ nombre: 'error', color: '#c27a00' }], f: (d) => [d.errorAngulo / GRADO] },
  nadir: { titulo: 'Ángulos respecto de la órbita', unidad: '°', series: [{ ...EJES[0], nombre: 'alabeo' }, { ...EJES[1], nombre: 'cabeceo' }, { ...EJES[2], nombre: 'guiñada' }], f: (d) => { const a = aEuler321(d.qOrbital); return [a.alabeo / GRADO, a.cabeceo / GRADO, a.guinada / GRADO]; } },
};
const TORQUE = { titulo: 'Torque sobre el satélite', series: EJES };

const diag = (k) => diagnostico(sim.t[k], sim.estados[k], sim.esc, sat, orbita);

function calcular() {
  const e = structuredClone(escenarios[id]);
  sat = structuredClone(satelite);
  for (const p of CASOS[id].parametros) p.aplicar(valores[id][p.id], e, sat);
  sim = simular(e, sat, orbita);
  // El cálculo usa el paso fino; para dibujar bastan ~1500 muestras.
  const salto = Math.max(1, Math.floor(sim.t.length / 1500));
  serie = { k: [], t: [], d: [] };
  for (let k = 0; k < sim.t.length; k += salto) { serie.k.push(k); serie.t.push(sim.t[k]); serie.d.push(diag(k)); }
  $('#tiempo').max = serie.t.length - 1;
  indice = Math.min(indice, serie.t.length - 1);
  const lat = LATERAL[id], micro = id === 'maniobra' ? 1e3 : 1e6;
  graficos[0].datos(serie.t, [0, 1, 2].map((i) => serie.d.map((d) => d.w[i] / GRADO)));
  const v = serie.d.map(lat.f);
  graficos[1].datos(serie.t, lat.series.map((_, n) => v.map((x) => x[n])));
  graficos[2].datos(serie.t, [0, 1, 2].map((i) => serie.d.map((d) => (d.externo[i] + d.rueda[i]) * micro)));
  resumen();
  codigo();
  mostrar();
}

function resumen() {
  const D = serie.d, ini = D[0], fin = D.at(-1);
  let texto;
  if (id === 'libre') {
    const v = valores.libre.eje, vuelta = D.some((d) => d.w[v] < 0);
    texto = vuelta ? 'El eje se da vuelta una y otra vez, sin ningún torque: es el efecto Dzhanibekov.' : 'El giro es estable: el eje solo se bambolea un poco.';
  } else if (id === 'frenado') {
    texto = `En ${num(serie.t.at(-1) / 3600, 1)} h la velocidad bajó de ${num(norma(ini.w) / GRADO, 1)} a ${num(norma(fin.w) / GRADO, 2)} °/s.`;
  } else if (id === 'maniobra') {
    let ultimo = -1, giro = 0;
    D.forEach((d, i) => { if (d.errorAngulo > GRADO) ultimo = i; if (i) giro += norma(d.w) * (serie.t[i] - serie.t[i - 1]) / GRADO; });
    texto = (ultimo === D.length - 1 ? 'No alcanza a quedar a menos de 1° del objetivo.' : `Queda a menos de 1° del objetivo en ${num(serie.t[ultimo + 1], 0)} s.`) + ` En total giró ${num(giro, 0)}°.`;
    if (D.some((d) => Math.max(...d.h.map(Math.abs)) >= sat.momentoMaxRueda)) texto += ' Una rueda llegó a su velocidad máxima.';
  } else {
    const n = ambiente(0, orbita).n, P = (2 * Math.PI) / (n * Math.sqrt((3 * (Jx - Jz)) / Jy));
    texto = `Para oscilaciones pequeñas la teoría predice un período de ${num(P / 60, 1)} min. Si aumentas el desvío, el período se alarga.`;
  }
  $('#resultado').textContent = texto;

  const h0 = ini.Hinercial, dH = Math.max(...D.map((d) => norma(resta(d.Hinercial, h0))));
  const dq = Math.max(...D.map((d) => Math.abs(norma(d.q) - 1)));
  const dE = Math.max(...D.map((d) => Math.abs(d.energia - ini.energia)));
  const conservaH = id === 'libre' || id === 'maniobra';
  $('#invariantes').innerHTML = `
    <tr><th>Magnitud</th><th>Cambio máximo</th><th>¿Debe conservarse?</th></tr>
    <tr><th>Norma del cuaternión</th><td>${sig(dq)}</td><td>Sí, siempre</td></tr>
    <tr><th>Momento angular inercial</th><td>${sig(dH)} N·m·s</td><td>${conservaH ? 'Sí: no hay torque externo' : 'No: hay torque externo'}</td></tr>
    <tr><th>Energía de rotación</th><td>${sig(dE)} J</td><td>${id === 'libre' ? 'Sí: nada hace trabajo' : 'No: hay torques que hacen trabajo'}</td></tr>`;
}

function codigo() {
  const lineas = CASOS[id].parametros.filter((p) => valores[id][p.id] !== p.valor).map((p) => p.matlab(valores[id][p.id]));
  $('#codigo').textContent = ['% Desde la carpeta matlab/ del repositorio', `P = cargar_escenario('${id}');`, ...lineas, 'S = simular_simulink(P);', "plot(S.t, rad2deg(S.w)), grid on", "legend x y z, xlabel('t [s]'), ylabel('\\omega [°/s]')"].join('\n');
}

function mostrar() {
  const d = serie.d[indice], t = serie.t[indice];
  const enOrbita = id === 'nadir';
  cuerpo.quaternion.set(...(enOrbita ? d.qOrbital : d.q));
  let v = null, nombre = '';
  if (id === 'libre') { v = d.Hinercial; nombre = 'H'; }
  else if (id === 'frenado') { v = ambiente(t, orbita).B; nombre = 'B'; }
  else if (id === 'maniobra') { const e = aEjeAngulo(d.dq); if (e.angulo > 0.01) { v = matvec(matrizActitud(conjugado(d.q)), e.eje); nombre = 'e'; } }
  else { v = [0, 0, 1]; nombre = 'nadir'; }
  flecha.visible = !!v; rotFlecha.visible = !!v;
  if (v) { const u = unitario(v); flecha.apuntar(u.map((x) => 2.05 * x)); rotFlecha.pos = u.map((x) => 2.32 * x); rotFlecha.el.textContent = nombre; }
  visor.pedir();
  visor.describir(`Satélite en t = ${sig(t)} s`);
  $('.lectura').innerHTML = `<i>q</i> = ${cuaternionHTML(enOrbita ? d.qOrbital : d.q)}<small>${enOrbita ? 'respecto del marco orbital' : 'respecto del marco inercial'}</small>`;
  $('#tiempo').value = indice;
  $('#reloj').textContent = t >= 600 ? `${num(t / 60, 0)} min` : `${num(t, 1)} s`;
  graficos.forEach((g) => g.marcar(indice));

  const A = d.A, ea = aEjeAngulo(d.q), eu = aEuler321(d.q);
  $('#representaciones').innerHTML = `
    <tr><th>Markley y Crassidis</th><td>${vec(d.q, 4)}</td></tr>
    <tr><th>MATLAB y Simulink</th><td>${vec(aMatlab(d.q), 4)}</td></tr>
    <tr><th>Matriz <i>A</i>(<i>q</i>)</th><td>${A.map((f) => vec(f, 4)).join('<br>')}</td></tr>
    <tr><th>Eje y ángulo</th><td>${vec(ea.eje, 3)}, ${num(ea.angulo / GRADO, 2)}°</td></tr>
    <tr><th>Euler 3-2-1</th><td>guiñada ${num(eu.guinada / GRADO, 2)}°, cabeceo ${num(eu.cabeceo / GRADO, 2)}°, alabeo ${num(eu.alabeo / GRADO, 2)}°</td></tr>`;
  $('#singular').textContent = Math.abs(eu.cabeceo) > 80 * GRADO
    ? 'Cabeceo cerca de ±90°: guiñada y alabeo empiezan a confundirse y saltan. El cuaternión no se entera.'
    : 'Los ángulos de Euler se leen bien, pero fallan cuando el cabeceo llega a ±90°.';
  diagrama.valores(d);
}

// ---- Diagrama y detalle -----------------------------------------------------
const diagrama = dibujarDiagrama($('#diagrama'), (b) => { bloque = b; detalle(); });
function detalle() {
  diagrama.marcar(bloque);
  const b = BLOQUES[bloque];
  $('#detalle').innerHTML = `<div><h3>${b.nombre}</h3><p>${b.que}</p><span class="mate-bloque">${b.ecuacion}</span><p>${b.libro}</p></div><div><p>${b.simulink}</p><pre><code></code></pre></div>`;
  $('#detalle pre code').textContent = b.codigo;
}

// ---- Construcción de la interfaz --------------------------------------------
$('.casos').innerHTML = Object.keys(CASOS).map((k) => `<label><input type="radio" name="caso" value="${k}" ${k === id ? 'checked' : ''}><span>${escenarios[k].nombre}</span></label>`).join('');
$('.casos').onchange = (e) => { id = e.target.value; indice = 0; pausar(); montar(); };

function montar() {
  $('#descripcion').textContent = CASOS[id].texto;
  const caja = $('#parametros');
  caja.replaceChildren();
  let espera;
  const cambiar = (p, v) => { valores[id][p.id] = v; clearTimeout(espera); espera = setTimeout(calcular, id === 'frenado' ? 250 : 60); };
  for (const p of CASOS[id].parametros) {
    const l = document.createElement('label'), v = valores[id][p.id];
    if (p.tipo === 'casilla') {
      l.className = 'casilla'; l.innerHTML = `<input type="checkbox" ${v ? 'checked' : ''}><span>${p.etiqueta}</span>`;
      l.firstChild.onchange = (e) => cambiar(p, e.target.checked);
    } else if (p.tipo === 'opcion') {
      l.innerHTML = `${p.etiqueta}<br><select style="width:100%;padding:.5rem;margin-top:.3rem">${p.opciones.map((o, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
      l.querySelector('select').onchange = (e) => cambiar(p, Number(e.target.value));
    } else {
      const f = (x) => num(x, p.dec ?? (p.paso < 1 ? 1 : 0)) + p.unidad;
      l.className = 'control'; l.innerHTML = `<span>${p.etiqueta}</span><output>${f(v)}</output><input type="range" min="${p.min}" max="${p.max}" step="${p.paso}" value="${v}">`;
      l.querySelector('input').oninput = (e) => { l.querySelector('output').textContent = f(e.target.valueAsNumber); cambiar(p, e.target.valueAsNumber); };
    }
    caja.append(l);
  }
  $('#graficos').replaceChildren();
  const alElegir = (f) => { pausar(); indice = Math.round(f * (serie.t.length - 1)); mostrar(); };
  graficos = [
    new Grafico($('#graficos'), { titulo: 'Velocidad angular', unidad: '°/s', series: EJES, alElegir }),
    new Grafico($('#graficos'), { ...LATERAL[id], alElegir }),
    new Grafico($('#graficos'), { ...TORQUE, unidad: id === 'maniobra' ? 'mN·m' : 'µN·m', alElegir }),
  ];
  calcular();
}

// ---- Reproducción: toda la simulación en 24 s --------------------------------
let andando = 0, previo = 0, avance = 0;
function pausar() { cancelAnimationFrame(andando); andando = 0; $('#play').textContent = 'Reproducir'; }
function cuadro(ahora) {
  avance += ((ahora - previo) / 24000) * (serie.t.length - 1); previo = ahora;
  indice = Math.min(serie.t.length - 1, Math.floor(avance));
  mostrar();
  if (indice >= serie.t.length - 1) pausar(); else andando = requestAnimationFrame(cuadro);
}
$('#play').onclick = () => {
  if (andando) return pausar();
  if (indice >= serie.t.length - 1) indice = 0;
  avance = indice; previo = performance.now(); $('#play').textContent = 'Pausar';
  andando = requestAnimationFrame(cuadro);
};
$('#tiempo').oninput = (e) => { pausar(); indice = e.target.valueAsNumber; mostrar(); };
$('#copiar').onclick = async (e) => {
  try { await navigator.clipboard.writeText($('#codigo').textContent); e.target.textContent = 'Copiado'; }
  catch { getSelection().selectAllChildren($('#codigo')); e.target.textContent = 'Seleccionado: usa Ctrl+C'; }
  setTimeout(() => { e.target.textContent = 'Copiar código'; }, 1800);
};
detalle();
montar();
