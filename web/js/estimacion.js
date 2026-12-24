import { matvec, matrizActitud, norma, transpuesta } from './nucleo/cuaternion.js';
import { generarRuido, miraCamara, nees, simularADCS } from './nucleo/estimacion.js';
import { COLOR, T, Visor } from './escena3d.js';
import { corto, cuaternionHTML, GRADO, num } from './formato.js';
import { Grafico } from './grafico.js';
import { apuesta, copiar } from './apuesta.js';

const $ = (s) => document.querySelector(s);
const { satelite, orbita, adcs } = await (await fetch('escenarios.json')).json();
const BASE = { fuente: 3, usarEstrellas: 1, eclipse: 0, confianza: 1, sesgo: 1 };
const ECLIPSE = [[1e9, 1e9], [200, 500], [10, 300]];
const EXPERIMENTOS = {
  todo: { nombre: 'Con filtro', c: {}, pregunta: 'Ningún sensor mide el sesgo del giróscopo. ¿Cuánto tardará el filtro en descubrirlo?',
    opciones: [['Menos de un minuto'], ['Los diez minutos completos', 'Mucho menos. Mira el gráfico «Sesgo del giróscopo sin descubrir».'], ['Nunca lo sabrá', 'Sí puede: un sesgo hace que la predicción se atrase siempre hacia el mismo lado, y eso se nota al compararla con los sensores.']],
    explica: 'Si la predicción se equivoca siempre hacia el mismo lado, la culpa es del giróscopo. El filtro guarda esa relación en su covarianza.' },
  triad: { nombre: 'Sin filtro', c: { fuente: 1 }, pregunta: 'TRIAD se equivoca en medio grado, sin preferir ningún lado. El control la usa junto con el giróscopo tal cual, con su sesgo. ¿Dónde quedará la cámara?',
    opciones: [['En el centro, temblando medio grado', 'El temblor casi se cancela, porque el satélite es lento. Pero hay otro error que no se cancela.'], ['Corrida, siempre hacia el mismo lado'], ['Alejándose sin parar', 'No: TRIAD no acumula error, así que el control sí frena la deriva en algún punto.']],
    explica: 'El control cree que el satélite gira a la velocidad del sesgo e intenta frenarlo. Se equilibra con un error de 2·kd·β/kp. Pon el sesgo en ×0 y desaparece.' },
  eclipse: { nombre: 'Eclipse', c: { usarEstrellas: 0, eclipse: 1 }, pregunta: 'Sin estrellas ni Sol, de 200 a 500 s solo quedan el giróscopo y el magnetómetro. ¿Cómo crecerá la incertidumbre?',
    opciones: [['Igual en los tres ejes', 'Mira las tres franjas: no crecen igual. ¿Qué giro no cambia lo que lee el magnetómetro?'], ['Sobre todo en torno al campo magnético'], ['No crecerá', 'Un solo vector no fija la actitud: queda libre el giro en torno a él.']],
    explica: 'Girar en torno al campo no cambia lo que lee el magnetómetro, así que ese giro queda a cargo del giróscopo. Cuando vuelve el Sol, la franja se cierra de golpe.' },
  ciego: { nombre: 'Ciego a mitad de giro', c: { fuente: 1, eclipse: 2 }, pregunta: 'El eclipse empieza a los 10 s, en plena maniobra. TRIAD deja de funcionar y su última actitud queda congelada. ¿Qué hará el satélite?',
    opciones: [['Detenerse donde estaba', 'El control todavía cree que falta girar, así que no se detiene.'], ['Terminar el giro y quedarse apuntando', 'No puede saber que terminó: la actitud que recibe ya no cambia.'], ['Seguir girando sin parar']],
    explica: 'El control ve un error que nunca disminuye y empuja hasta girar a velocidad constante. Con el filtro no pasa: pon «el filtro (MEKF)» y compara.' },
  confiado: { nombre: 'Filtro sobreconfiado', c: { usarEstrellas: 0, confianza: 5 }, pregunta: 'Al filtro le dijeron que sus sensores son cinco veces mejores de lo que son. ¿Cómo te darías cuenta en vuelo?',
    opciones: [['Mirando el error real', 'En vuelo nadie conoce la actitud real. Solo existe en una simulación como esta.'], ['Comparando los residuos con lo que el filtro espera'], ['Porque deja de apuntar', 'Mira el resultado: apunta de manera aceptable. Por eso es peligroso.']],
    explica: 'Si las diferencias con los sensores son mucho mayores de lo previsto, el filtro se equivoca sobre sí mismo. En simulación se puede ir más lejos: prueba los 40 vuelos de más abajo.' },
};

const visor = new Visor($('.visor'));
visor.triada(visor.escena, 1.9, false, '', 0.012);
const cuerpo = new T.Group(); visor.escena.add(cuerpo);
visor.satelite(cuerpo); visor.triada(cuerpo, 1.45, true, '′', 0.022);
const fSol = visor.flecha(visor.escena, COLOR.w, 0.03), rSol = visor.rotulo(visor.escena, 'Sol', [0, 0, 0], 'r');
const fMag = visor.flecha(visor.escena, COLOR.tinta, 0.03), rMag = visor.rotulo(visor.escena, 'B', [0, 0, 0]);
visor.mirar([4.6, -5, 3]);

let exp = 'todo', c = { ...BASE }, F, indice = 0, radio = 1;
const configurar = (extra = {}) => ({
  ...adcs, fuente: c.fuente, usarEstrellas: c.usarEstrellas, confianza: c.confianza,
  eclipseDesde: ECLIPSE[c.eclipse][0], eclipseHasta: ECLIPSE[c.eclipse][1],
  sensores: { ...adcs.sensores, sesgoInicialGrados: adcs.sensores.sesgoInicialGrados * c.sesgo }, ...extra,
});
const ruido = generarRuido(Math.round(adcs.duracion / adcs.Ts) + 1, adcs.semilla);

const elegir = (f, pasando) => { if (pasando && andando) return; pausar(); indice = Math.round(f * (F.length - 1)); mostrar(); };
const EJES = [['x', '#c2183c'], ['y', '#12a07a'], ['z', '#2b5fd0']];
const gEjes = EJES.map(([n, color]) => new Grafico($('#ejes'), { titulo: `Error en ${n}`, unidad: '°', series: [{ nombre: 'error', color }], alElegir: elegir }));
const gError = new Grafico($('#otros'), { titulo: 'Error de cada estimador', unidad: '°, escala logarítmica', log: true, alElegir: elegir, series: [{ nombre: 'TRIAD', color: '#c2183c' }, { nombre: 'filtro', color: '#2b5fd0' }] });
const gSesgo = new Grafico($('#otros'), { titulo: 'Sesgo del giróscopo sin descubrir', unidad: '°/h', alElegir: elegir, series: EJES.map(([nombre, color]) => ({ nombre, color })) });
const gApunta = new Grafico($('#otros'), { titulo: 'Desvío de la cámara', unidad: '°, escala logarítmica', log: true, alElegir: elegir, series: [{ nombre: 'real', color: '#c27a00' }] });

const desvio = (f) => miraCamara(f.q, adcs.qRef).angulo / GRADO;
const rms = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);
function calcular() {
  corrida++; // un Montecarlo a medias mezclaría configuraciones
  F = simularADCS(configurar(), satelite, orbita, ruido);
  const t = F.map((f) => f.t), n = F.length;
  const e = c.eclipse ? { sombra: ECLIPSE[c.eclipse] } : {};
  gEjes.forEach((g, i) => {
    const banda = F.map((f) => (3 * f.sigma[i]) / GRADO), real = F.map((f) => f.eMekf[i] / GRADO);
    // La escala se fija después de la convergencia inicial; lo anterior queda recortado.
    const tope = 1.5 * Math.max(...banda.slice(120), ...real.slice(120).map(Math.abs));
    g.datos(t, [real], { banda, tope, ...e });
  });
  gError.datos(t, [F.map((f) => norma(f.eTriad) / GRADO), F.map((f) => norma(f.eMekf) / GRADO)], e);
  const sesgo = [0, 1, 2].map((i) => F.map((f) => ((f.beta[i] - f.betaMekf[i]) / GRADO) * 3600));
  gSesgo.datos(t, sesgo, { tope: 1.5 * Math.max(...sesgo.flatMap((v) => v.slice(60)).map(Math.abs)), ...e });
  gApunta.datos(t, [F.map(desvio)], e);
  $('#tiempo').max = n - 1;
  indice = Math.min(indice, n - 1);

  const cola = F.slice(Math.round(n * 0.6));
  const maximo = Math.max(...cola.map(desvio));
  radio = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 180].find((r) => r >= maximo * 1.1);
  const desde = Math.round((400 / adcs.duracion) * (n - 1));
  const fuera = F.slice(120).filter((f) => [0, 1, 2].some((i) => Math.abs(f.eMekf[i]) > 3 * f.sigma[i])).length / (n - 120);
  const peor = Math.max(...F.filter((f) => f.t >= 100).map(desvio));
  const dos = (x) => corto(Number(x.toPrecision(2)));
  $('#resultado').innerHTML = `<strong>La cámara queda a ${dos(rms(F.slice(desde).map(desvio)))}° del centro</strong> en los últimos 200 s (valor RMS). Desde los 100 s, su peor desvío fue de ${dos(peor)}°. El error del filtro salió de ±3σ en algún eje el ${num(fuera * 100, 1)} % del tiempo.`;
  $('#mc-texto').textContent = ''; $('#mc-grafico').replaceChildren();
  codigo(); mostrar();
}

function diana(k) {
  const p = (f) => { const m = miraCamara(f.q, adcs.qRef), k = (Math.min(m.angulo / GRADO, radio) / radio) * 88; return [m.direccion[0] * k, -m.direccion[1] * k]; }; // en SVG, y crece hacia abajo
  let h = [1, 0.5].map((r) => `<circle r="${88 * r}" fill="none" stroke="#cfd8e3" stroke-width="1"/><text x="3" y="${-88 * r - 3}">${corto(radio * r)}°</text>`).join('') + '<path d="M-96 0H96M0-88V88" stroke="#e4eaf0"/>';
  const estela = F.slice(Math.max(0, k - 160), k + 1).map(p);
  h += `<path d="M${estela.map((v) => v.map((x) => x.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="#c27a00" stroke-width="1.2" stroke-opacity=".55"/>`;
  const [x, y] = estela.at(-1);
  $('#diana').innerHTML = `${h}<circle r="3" fill="#16213f"/><circle cx="${x}" cy="${y}" r="5" fill="#c27a00" stroke="#fff" stroke-width="2"/>`;
  const e = desvio(F[k]);
  $('#diana-texto').textContent = `La cámara mira a ${corto(Number(e.toPrecision(2)))}° del centro${e > radio ? ', fuera de la escala' : ''}. La estela son los últimos 80 s.`;
}

function mostrar() {
  const f = F[indice], At = transpuesta(matrizActitud(f.q));
  cuerpo.quaternion.set(...f.q);
  // Lo que miden los sensores, llevado a ejes inerciales con la actitud real.
  const s = matvec(At, f.bSol), b = matvec(At, f.bMag);
  fSol.apuntar(s.map((x) => (f.haySol ? 2.1 : 0) * x)); rSol.visible = f.haySol; rSol.pos = s.map((x) => 2.35 * x);
  fMag.apuntar(b.map((x) => 2.1 * x)); rMag.pos = b.map((x) => 2.35 * x);
  visor.pedir(); visor.describir(`Satélite a los ${f.t} segundos`);
  $('.lectura').innerHTML = `<i>q</i> = ${cuaternionHTML(f.q)}<small>actitud real, que el satélite no conoce</small>`;
  $('#tiempo').value = indice; $('#reloj').textContent = `${num(f.t, 0)} s`;
  $('#senales').innerHTML = [['Giróscopo', true], ['Magnetómetro', true], ['Sensor solar', f.haySol], ['Estrellas', f.hayEst]].map(([n, si]) => `<li class="${si ? '' : 'sin'}">${n}${si ? '' : ' (sin señal)'}</li>`).join('');
  for (const g of [...gEjes, gError, gSesgo, gApunta]) g.marcar(indice);
  diana(indice);
}

function codigo() {
  const l = ['% Desde la carpeta matlab/ del repositorio', 'P = cargar_adcs();'];
  if (c.fuente !== 3) l.push(`P.fuente = ${c.fuente};`);
  if (!c.usarEstrellas) l.push('P.usarEstrellas = 0;');
  if (c.eclipse) l.push(`P.eclipseDesde = ${ECLIPSE[c.eclipse][0]}; P.eclipseHasta = ${ECLIPSE[c.eclipse][1]};`);
  if (c.confianza !== 1) l.push(`P.confianza = ${c.confianza};`);
  if (c.sesgo !== 1) l.push(`P.sigmaSesgo0 = ${c.sesgo}*P.sigmaSesgo0;`);
  l.push('S = simular_adcs_simulink(P);   % o simular_adcs(P), sin Simulink', 'semilogy(S.t, rad2deg(3*S.sigma(:,1:3))), grid on', "xlabel('t [s]'), ylabel('3\\sigma [°]')");
  $('#codigo').textContent = l.join('\n');
}

// ---- Controles --------------------------------------------------------------
let espera;
const cambiar = (k, v) => { c[k] = v; clearTimeout(espera); espera = setTimeout(calcular, 200); };
function panel() {
  const p = $('#parametros');
  const lista = (k, etiqueta, op) => `<label>${etiqueta}<select data-k="${k}">${op.map((o) => `<option value="${o[0]}" ${c[k] === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>`;
  const desl = (k, etiqueta, min, max, paso) => `<label class="control"><span>${etiqueta}</span><output>×${corto(c[k])}</output><input type="range" data-k="${k}" min="${min}" max="${max}" step="${paso}" value="${c[k]}"></label>`;
  p.innerHTML = lista('fuente', 'El control usa', [[3, 'el filtro (MEKF)'], [1, 'TRIAD'], [2, 'el método q'], [0, 'la actitud exacta (trampa)']])
    + lista('eclipse', 'Eclipse', [[0, 'no'], [1, 'de 200 a 500 s'], [2, 'de 10 a 300 s']])
    + `<label class="casilla"><input type="checkbox" data-k="usarEstrellas" ${c.usarEstrellas ? 'checked' : ''}><span>Rastreador de estrellas</span></label>`
    + desl('sesgo', 'Sesgo del giróscopo', 0, 5, 0.5) + desl('confianza', 'Confianza del filtro en sus sensores', 0.5, 10, 0.5);
  p.onchange = (e) => { const x = e.target; if (x.type === 'range') return; cambiar(x.dataset.k, x.type === 'checkbox' ? Number(x.checked) : Number(x.value)); };
  p.oninput = (e) => { const x = e.target; if (x.type !== 'range') return; x.previousElementSibling.textContent = `×${corto(x.valueAsNumber)}`; cambiar(x.dataset.k, x.valueAsNumber); };
}
$('.casos').innerHTML = Object.entries(EXPERIMENTOS).map(([k, x]) => `<label><input type="radio" name="exp" value="${k}" ${k === exp ? 'checked' : ''}><span>${x.nombre}</span></label>`).join('');
$('.casos').onchange = (e) => { exp = e.target.value; montar(); };
function montar() {
  pausar();
  c = { ...BASE, ...EXPERIMENTOS[exp].c }; indice = Infinity;
  apuesta($('#pregunta'), EXPERIMENTOS[exp]);
  panel(); calcular();
}

// ---- Montecarlo --------------------------------------------------------------
let corrida = 0;
$('#mc').onclick = async () => {
  const yo = ++corrida, N = 40, boton = $('#mc'), dur = c.eclipse === 1 ? adcs.duracion : 200;
  boton.disabled = true;
  const suma = [];
  let t;
  for (let i = 0; i < N; i++) {
    if (yo !== corrida) break;
    const f = simularADCS(configurar({ duracion: dur, semilla: 5000 + i }), satelite, orbita);
    t = f.map((x) => x.t);
    f.forEach((x, k) => { suma[k] = (suma[k] ?? 0) + nees(x) / N; });
    boton.textContent = `Simulando ${i + 1} de ${N}`;
    await new Promise((r) => setTimeout(r));
  }
  boton.disabled = false; boton.textContent = 'Simular 40 vuelos';
  if (yo !== corrida) return;
  const m = suma.slice(40).reduce((a, b) => a + b, 0) / (suma.length - 40), w = 1.96 * Math.sqrt(12 / N);
  const bajo = 6 - w, alto = 6 + w, dentro = suma.slice(40).filter((x) => x > bajo && x < alto).length / (suma.length - 40);
  $('#mc-texto').textContent = `NEES promedio: ${num(m, 1)}. ${m > alto ? 'El filtro está sobreconfiado: su error es mayor que el que declara.' : m < bajo ? 'El filtro es pesimista: su error es menor que el que declara.' : 'El filtro es honesto.'} El ${num(dentro * 100, 0)} % de los instantes cae entre ${num(bajo, 1)} y ${num(alto, 1)}, donde se espera un 95 %.`;
  $('#mc-grafico').replaceChildren();
  let g;
  g = new Grafico($('#mc-grafico'), { titulo: `NEES promedio de ${N} vuelos`, unidad: 'sin unidad', series: [{ nombre: 'medido', color: '#2b5fd0' }, { nombre: 'esperado', color: '#c27a00' }], alElegir: (f) => g.marcar(Math.round(f * (t.length - 1))) });
  g.datos(t, [suma, suma.map(() => 6)]); g.marcar(t.length - 1);
};

// ---- Reproducción ------------------------------------------------------------
let andando = 0, previo = 0, avance = 0;
function pausar() { cancelAnimationFrame(andando); andando = 0; $('#play').textContent = 'Reproducir'; }
function cuadro(ahora) {
  avance += ((ahora - previo) / 30000) * (F.length - 1); previo = ahora;
  indice = Math.min(F.length - 1, Math.floor(avance)); mostrar();
  if (indice >= F.length - 1) pausar(); else andando = requestAnimationFrame(cuadro);
}
$('#play').onclick = () => {
  if (andando) return pausar();
  if (indice >= F.length - 1) indice = 0;
  avance = indice; previo = performance.now(); $('#play').textContent = 'Pausar'; andando = requestAnimationFrame(cuadro);
};
$('#tiempo').oninput = (e) => { pausar(); indice = e.target.valueAsNumber; mostrar(); };
$('#original').onclick = () => { c = { ...BASE, ...EXPERIMENTOS[exp].c }; panel(); calcular(); };
$('#copiar').onclick = (e) => copiar(e.target, $('#codigo'));
montar();
