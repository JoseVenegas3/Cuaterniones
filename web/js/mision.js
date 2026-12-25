import { matrizActitud, matvec, norma, transpuesta } from './nucleo/cuaternion.js';
import { entorno, preparar } from './nucleo/mision.js';
import { apuesta, copiar } from './apuesta.js';
import { COLOR, T, Visor } from './escena3d.js';
import { corto, cuaternionHTML, GRADO, num } from './formato.js';
import { Grafico } from './grafico.js';

const $ = (s) => document.querySelector(s);
const { orbita, mision } = await (await fetch('escenarios.json')).json();
const dos = (x) => corto(Number(x.toPrecision(2)));
const hora = (t) => `${Math.floor(t / 3600)} h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')} min`;
const MODOS = [
  { nombre: 'Frenando', corto: 'Frenar', color: '#53607c', que: 'Los magnetorques empujan contra el campo magnético para quitarle giro.' },
  { nombre: 'Paneles al Sol', corto: 'Al Sol', color: '#8a5600', que: 'Las ruedas mantienen los paneles hacia el Sol, incluso en la sombra, para salir de ella ya orientado.' },
  { nombre: 'Cámara a Santiago', corto: 'Foto', color: '#2453ba', que: 'La cámara sigue a la ciudad mientras el satélite pasa a 7,6 km/s.' },
  { nombre: 'Modo seguro', corto: 'Seguro', color: '#b01435', que: 'Algo anda mal. Apagó las ruedas y espera órdenes de tierra.' },
];
const FALLAS = ['ninguna', 'se traba la rueda y', 'el sesgo del giróscopo salta 1 °/s', 'se ciega el rastreador de estrellas', 'mueren los magnetorques'];
const BASE = { falla: 0, tFalla: 7000, vigilancia: 1, descarga: 1, iman: 0.01 };
const VUELOS = {
  nominal: { nombre: 'Todo funciona', c: {}, pregunta: 'El satélite gira a 10 °/s y solo puede frenar con sus magnetorques. ¿Cuánto demorará en quedar listo para apuntar?',
    opciones: [['Unos segundos', 'El torque magnético es de millonésimas de newton metro. Mira la primera franja de la línea de tiempo.'], ['Cerca de tres cuartos de hora'], ['Más de una órbita completa', 'Una órbita dura 95 minutos. Alcanza bastante antes.']],
    explica: 'Son unos 46 minutos, media órbita. Recién ahí enciende el filtro y busca el Sol.' },
  rueda: { nombre: 'Se traba una rueda', c: { falla: 1 }, pregunta: 'A las 1 h 56 min la rueda y deja de responder, con la cámara a punto de buscar Santiago por primera vez. ¿Qué hará el satélite?',
    opciones: [['Seguir igual con dos ruedas', 'Dos ruedas no pueden dar torque en los tres ejes.'], ['Notar que no llega y pasar a modo seguro'], ['Usar los magnetorques en vez de la rueda', 'Sería posible con otro control, pero este satélite no lo tiene programado.']],
    explica: 'Pasa un minuto lejos de donde debería y se protege. Pierde la foto, pero queda girando lento y bajo control. Quita la vigilancia y compara.' },
  sesgo: { nombre: 'Miente el giróscopo', c: { falla: 2, tFalla: 13000 }, pregunta: 'Faltan segundos para la foto y el giróscopo empieza a marcar 1 °/s de más. ¿Se pierde la foto?',
    opciones: [['Sí, no hay tiempo para nada', 'Alcanza: mira la bitácora, 4 segundos después de la falla.'], ['No: el filtro nota que nada le calza y se corrige']],
    explica: 'Los residuos se disparan, el filtro admite que no sabe y vuelve a aprender el sesgo. Quita la vigilancia: seguirá confiando en sí mismo y la cámara apuntará a unos 270 km de Santiago.' },
  iman: { nombre: 'Satélite magnetizado', c: { iman: 0.2, descarga: 0 }, pregunta: 'Alguien dejó piezas magnéticas a bordo, y la descarga de ruedas está apagada. El campo terrestre empuja siempre un poco. ¿Qué pasará?',
    opciones: [['Nada: las ruedas compensan un torque tan chico', 'Lo compensan acelerando, y no pueden acelerar para siempre. Mira el momento de las ruedas.'], ['Las ruedas llegarán a su límite y perderá el control'], ['Frenará más rápido', 'El frenado termina, pero el problema aparece después.']],
    explica: 'Cada rueda guarda hasta 30 mN·m·s. Al llenarse ya no puede empujar. Enciende la descarga de ruedas y la foto se salva.' },
  estrellas: { nombre: 'Sin estrellas', c: { falla: 3 }, pregunta: 'El rastreador de estrellas, el sensor más preciso, se ciega a las 1 h 56 min. ¿Servirá la foto?',
    opciones: [['Sí, con más incertidumbre'], ['No, sin ese sensor no puede apuntar', 'Todavía tiene giróscopo, magnetómetro y Sol. Mira cuánto se corre.']],
    explica: 'El filtro sigue con lo que queda. En la sombra, sin Sol ni estrellas, el error crece hasta medio grado; al volver la luz se recupera a tiempo.' },
  magneto: { nombre: 'Sin magnetorques', c: { falla: 4, tFalla: 600 }, pregunta: 'Los magnetorques mueren a los 10 minutos, antes de terminar de frenar. ¿Pueden salvarlo las ruedas?',
    opciones: [['Sí, basta con usarlas para frenar', 'Las ruedas solo guardan el giro. Aquí el software ni siquiera las enciende, porque nunca termina de frenar.'], ['Este satélite no se recupera']],
    explica: 'Queda girando a 7 °/s para siempre: sin torque externo, el momento angular no cambia. El control no tiene plan para esta falla; ¿qué regla le agregarías?' },
};

// ---- Escena -----------------------------------------------------------------
const visor = new Visor($('.visor'));
const [hemi, luzSol] = visor.escena.children.filter((o) => o.isLight);
const gO = new T.Group(), gS = new T.Group(); visor.escena.add(gO, gS); gS.visible = false;
const tierra = new T.Group(); gO.add(tierra);
const textura = new T.TextureLoader().load('vendor/tierra.png', () => visor.pedir());
textura.colorSpace = T.SRGBColorSpace;
const globo = new T.Mesh(new T.SphereGeometry(1, 96, 64), new T.MeshStandardMaterial({ map: textura, roughness: 1 }));
globo.rotation.x = Math.PI / 2; tierra.add(globo); // el polo de la esfera pasa de y a z
const [la, lo] = mision.sitioGrados.map((x) => x * GRADO);
const sitio = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
visor.bola(tierra, COLOR.x, 0.018).position.set(...sitio);
visor.rotulo(tierra, 'Santiago', sitio.map((x) => 1.13 * x));
const eje = visor.linea(gO, COLOR.gris, 1.5); eje.poner([[0, 0, -1.25], [0, 0, 1.25]]);
const anillo = visor.linea(gO, COLOR.gris, 1.5), estela = visor.linea(gO, COLOR.w, 3.5), rayo = visor.linea(gO, COLOR.z, 3);
const sombra = new T.Mesh(new T.CylinderGeometry(1, 1, 1.6, 64, 1, true), new T.MeshBasicMaterial({ color: COLOR.tinta, transparent: true, opacity: 0.09, side: T.DoubleSide, depthWrite: false }));
gO.add(sombra);
const solO = visor.flecha(gO, COLOR.w, 0.014), rSolO = visor.rotulo(gO, 'Sol', [0, 0, 0], 'r');
const mini = new T.Group(); mini.scale.setScalar(0.11); gO.add(mini); visor.satelite(mini);
const cuerpo = new T.Group(); gS.add(cuerpo); visor.satelite(cuerpo); visor.triada(cuerpo, 1.45, true, '′', 0.022);
const flechas = { Sol: [COLOR.w, 'r'], Santiago: [COLOR.z, 'k'], B: [COLOR.tinta, ''], nadir: [COLOR.gris, ''] };
for (const [n, [c, k]] of Object.entries(flechas)) flechas[n] = { f: visor.flecha(gS, c, 0.03), r: visor.rotulo(gS, n, [0, 0, 0], k) };
let vista = 'orbita', M = preparar(mision, orbita);
function mirarVista() {
  gO.visible = vista === 'orbita'; gS.visible = !gO.visible;
  if (gO.visible) { // un poco por delante del Sol y del lado del cielo donde ocurre la foto
    const e = entorno(13000, M), d = [0, 1, 2].map((i) => e.rhat[i] + 0.5 * M.sol[i] + 0.55 * e.normal[i]), n = norma(d);
    visor.mirar(d.map((x) => (5 * x) / n));
  } else visor.mirar([4.9, -5.3, 3.2]);
}

// ---- Estado y cálculo ---------------------------------------------------------
let vuelo = 'nominal', c = { ...BASE }, R = null, F = null, indice = 0, pedido = 0;
const trabajador = new Worker('js/mision-trabajador.js', { type: 'module' });
trabajador.onmessage = ({ data }) => {
  if (data.id !== pedido) return; // llegó tarde: ya se pidió otro vuelo
  $('.calculando').hidden = true;
  if (data.error) { $('#foto-texto').textContent = `No se pudo calcular: ${data.error}`; return; }
  R = data; F = data.filas;
  M = preparar(R.cfg, orbita);
  $('#tiempo').max = F.length - 1; indice = Math.min(indice, F.length - 1);
  dibujar(); mostrar();
};
trabajador.onerror = () => { $('.calculando').textContent = 'Tu navegador no pudo iniciar el cálculo. Prueba con una versión más reciente.'; };
function calcular() {
  pausar(); $('.calculando').hidden = false;
  trabajador.postMessage({ id: ++pedido, cambios: { falla: c.falla, tFalla: c.tFalla, vigilancia: c.vigilancia, descarga: c.descarga, dipoloResidual: [c.iman, -c.iman, c.iman] } });
  codigo();
}

const EJES = [['x', '#c2183c'], ['y', '#12a07a'], ['z', '#2b5fd0']].map(([nombre, color]) => ({ nombre, color }));
const elegir = (f, pasando) => { if (!F || (pasando && andando)) return; pausar(); indice = Math.round(f * (F.length - 1)); mostrar(); };
const graf = (titulo, unidad, series, log) => new Grafico($('#graficos'), { titulo, unidad, series, log, alElegir: elegir });
const LOG = 'escala logarítmica';
const G = {
  w: graf('Velocidad de giro', `°/s, ${LOG}`, [{ nombre: 'ω', color: '#c27a00' }], true),
  ap: graf('Desvío de lo que toca apuntar', `°, ${LOG}`, [{ nombre: 'paneles', color: '#c27a00' }, { nombre: 'cámara', color: '#2b5fd0' }], true),
  h: graf('Momento guardado en las ruedas', 'mN·m·s, límite 30', EJES),
  e: graf('Error del filtro y lo que declara', `°, ${LOG}`, [{ nombre: 'error', color: '#2b5fd0' }, { nombre: '3σ', color: '#c27a00' }], true),
  n: graf('Residuos del filtro', `sin unidad, ${LOG}; alarma sobre 40`, [{ nombre: 'residuo', color: '#c2183c' }, { nombre: 'alarma', color: '#c27a00' }], true),
  m: graf('Dipolo de los magnetorques', 'A·m², límite 0,2', [{ nombre: 'm', color: '#12a07a' }]),
};

const SUCESOS = {
  despliegue: ['Despliegue', 'Sale del cohete girando a 10 °/s.'], luz: ['Sale el Sol', 'Vuelve el sensor solar.'], sombra: ['Entra en la sombra', 'Se queda sin sensor solar por unos 35 minutos.'],
  falla: ['Falla', ''], reinicio: ['El filtro parte de cero', 'Sus residuos no calzaban con lo esperado.'],
};
function sucesos() {
  const l = R.eventos.filter((e) => e.t > 60 || e.tipo === 'despliegue').map((e) => {
    if (e.tipo === 'modo') return { t: e.t, n: MODOS[e.modo].nombre, d: '', color: MODOS[e.modo].color };
    const [n, d] = SUCESOS[e.tipo];
    return { t: e.t, n, d: e.tipo === 'falla' ? `${FALLAS[c.falla][0].toUpperCase()}${FALLAS[c.falla].slice(1)}.` : d, color: e.tipo === 'falla' ? '#b01435' : '' };
  });
  for (const p of R.pasadas) l.push({ t: p.t, n: `Santiago a ${num(p.elevacion / GRADO, 0)}° de altura`, d: p === fotoDe() ? 'Momento de la foto.' : 'Muy bajo en el horizonte: sirve de ensayo.', color: '' });
  return l.sort((a, b) => a.t - b.t);
}
const fotoDe = () => R.pasadas.reduce((a, b) => (b.elevacion > (a?.elevacion ?? 0) ? b : a), null);

function dibujar() {
  const t = F.map((f) => f.t), g = (f) => F.map(f);
  G.w.datos(t, [g((f) => norma(f.w) / GRADO)]);
  G.ap.datos(t, [g((f) => (f.modo === 1 ? f.panel / GRADO : null)), g((f) => (f.modo === 2 ? f.camara / GRADO : null))]);
  G.h.datos(t, [0, 1, 2].map((i) => g((f) => f.h[i] * 1e3)));
  G.e.datos(t, [g((f) => (f.eEst ? norma(f.eEst) / GRADO : null)), g((f) => (f.sigma ? (3 * norma(f.sigma.slice(0, 3))) / GRADO : null))]);
  G.n.datos(t, [g((f) => f.nis || null), g((f) => (f.nis === null ? null : 40))]);
  G.m.datos(t, [g((f) => norma(f.m))]);

  // Franjas: modo, luz y vista de Santiago comparten la escala de tiempo.
  const D = R.cfg.duracion, tramo = (f) => { const r = []; F.forEach((x) => { const v = f(x); if (r.at(-1)?.v === v) r.at(-1).b = x.t; else { if (r.length) r.at(-1).b = x.t; r.push({ v, a: x.t, b: x.t }); } }); return r; };
  const barra = (r, clase, texto) => `<span class="${clase}" style="left:${(r.a / D) * 100}%;width:${((r.b - r.a) / D) * 100}%">${texto}</span>`;
  $('#franjas').innerHTML = `<div class="franja modos">${tramo((f) => f.modo).map((r) => `<span style="left:${(r.a / D) * 100}%;width:${((r.b - r.a) / D) * 100}%;background:${MODOS[r.v].color}" title="${MODOS[r.v].nombre}">${(r.b - r.a) / D > 0.05 ? MODOS[r.v].corto : ''}</span>`).join('')}</div>`
    + `<div class="franja">${tramo((f) => f.luz).map((r) => barra(r, r.v ? 'dia' : 'noche', (r.b - r.a) / D > 0.05 ? (r.v ? 'Sol' : 'Sombra') : '')).join('')}</div>`
    + `<div class="franja">${tramo((f) => f.elevacion > 0).filter((r) => r.v).map((r) => barra(r, 'pasada', '')).join('')}<em>Santiago a la vista</em></div>`
    + (c.falla ? `<i class="marca-falla" style="left:${(c.tFalla / D) * 100}%"><b>Falla</b></i>` : '') + '<i class="cursor"></i>';

  $('#bitacora').innerHTML = sucesos().map((s) => `<li data-t="${s.t}"><button type="button"><time>${hora(s.t)}</time><span><b${s.color ? ` style="color:${s.color}"` : ''}>${s.n}</b>${s.d ? `<small>${s.d}</small>` : ''}</span></button></li>`).join('');
  foto();
}

const CAMPO = 2; // grados de lado a lado
function foto() {
  const p = fotoDe(), lado = 2 * p.distancia * Math.tan((CAMPO / 2) * GRADO) / 1000, k = 50 / Math.tan((CAMPO / 2) * GRADO);
  const x = (p.mira[0] / p.mira[2]) * k, y = -(p.mira[1] / p.mira[2]) * k, sale = p.mira[2] > 0 && Math.abs(x) < 50 && Math.abs(y) < 50;
  $('#foto').innerHTML = `<rect x="-50" y="-50" width="100" height="100" fill="${p.luz ? '#dfe8d9' : '#53607c'}"/><path d="M-50 0H50M0-50V50" stroke="#fff" stroke-width=".6"/>${sale ? `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#c2183c" stroke-width="1"/><circle cx="${x}" cy="${y}" r="1.8" fill="#c2183c"/><text x="${x + 11}" y="${y + 2}">Santiago</text>` : '<text x="0" y="-8" text-anchor="middle">Santiago no salió</text>'}<path d="M-50 56h${(100 * 5) / lado}" stroke="#16213f" stroke-width="1"/><text x="${-48 + (100 * 5) / lado}" y="58">5 km</text>`;
  const km = p.corrimiento / 1000;
  $('#foto-texto').innerHTML = sale
    ? `<strong>La ciudad salió en la foto, a ${dos(km)} km del centro.</strong> El cuadro mide ${num(lado, 0)} km de lado. Un desvío de 1° equivale aquí a ${num((p.distancia * Math.tan(GRADO)) / 1000, 0)} km.`
    : `<strong>No hay foto de Santiago.</strong> ${Number.isFinite(km) ? `La cámara apuntaba a ${dos(km)} km de la ciudad` : 'La cámara miraba hacia otro lado'}, ${dos(p.camara / GRADO)}° fuera de lugar.`;
  $('#foto').setAttribute('aria-label', $('#foto-texto').textContent);
}

function mostrar() {
  if (!F) return;
  const f = F[indice], e = entorno(f.t, M), At = transpuesta(matrizActitud(f.q)), modo = MODOS[f.modo];
  if (vista === 'orbita') {
    const p = e.rhat.map((x) => (x * M.r) / orbita.radioTierra), puntos = [];
    tierra.rotation.z = e.tierra;
    const T0 = (2 * Math.PI) / M.n;
    anillo.poner(Array.from({ length: 181 }, (_, i) => entorno(f.t + (i / 180) * T0, M).rhat.map((x) => (x * M.r) / orbita.radioTierra)));
    for (let t = Math.max(0, f.t - 1500); t <= f.t; t += 30) puntos.push(entorno(t, M).rhat.map((x) => (x * M.r) / orbita.radioTierra));
    puntos.push(p); estela.poner(puntos);
    mini.position.set(...p); mini.quaternion.set(...f.q);
    const s = M.sol, eje2 = new T.Vector3(...s);
    solO.apuntar(s.map((x) => 1.42 * x)); rSolO.pos = s.map((x) => 1.52 * x);
    sombra.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), eje2); sombra.position.set(...s.map((x) => -0.8 * x));
    // Hacia dónde mira la cámara, hasta tocar la superficie.
    const z = matvec(At, [0, 0, 1]), b = p[0] * z[0] + p[1] * z[1] + p[2] * z[2], disc = b * b - (p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - 1);
    rayo.poner(f.modo === 2 ? [p, p.map((x, i) => x + z[i] * (disc > 0 && b < 0 ? -b - Math.sqrt(disc) : 0.5))] : []);
    hemi.intensity = 1.1; luzSol.intensity = 3.2; luzSol.position.set(...s.map((x) => 6 * x));
  } else {
    cuerpo.quaternion.set(...f.q);
    const poner = (n, v, si = true) => { const { f: fl, r } = flechas[n], k = norma(v); fl.apuntar(v.map((x) => (si ? 2.1 * x : 0) / k)); r.visible = si; r.pos = v.map((x) => (2.38 * x) / k); };
    poner('Sol', M.sol, f.luz); poner('B', e.B); poner('nadir', e.rhat.map((x) => -x), f.elevacion <= 0); poner('Santiago', e.vista, f.elevacion > 0);
    hemi.intensity = f.luz ? 1.8 : 1.5; luzSol.intensity = f.luz ? 3 : 0.25; luzSol.position.set(...M.sol.map((x) => 6 * x));
  }
  visor.pedir(); visor.describir(`${modo.nombre}, ${hora(f.t)} después del despliegue`);
  $('.lectura').innerHTML = vista === 'orbita' ? '' : `<i>q</i> = ${cuaternionHTML(f.q)}<small>gira a ${dos(norma(f.w) / GRADO)} °/s</small>`;
  const q = f.modo === 1 ? `Paneles a ${dos(f.panel / GRADO)}° del Sol` : f.modo === 2 ? `Cámara a ${dos(f.camara / GRADO)}° de Santiago` : `Gira a ${dos(norma(f.w) / GRADO)} °/s`;
  $('#estado').innerHTML = `<h2 style="color:${modo.color}">${modo.nombre}</h2><p><strong>${q}</strong></p><p>${modo.que}</p>`;
  $('#tiempo').value = indice; $('#reloj').textContent = hora(f.t);
  $('.cursor').style.left = `${(f.t / R.cfg.duracion) * 100}%`;
  let actual = null;
  for (const li of $('#bitacora').children) { if (Number(li.dataset.t) <= f.t + 2.5) actual = li; li.removeAttribute('aria-current'); }
  if (actual) { actual.setAttribute('aria-current', 'step'); const b = $('#bitacora'); b.scrollTop = actual.offsetTop - b.clientHeight / 2; }
  for (const g of Object.values(G)) g.marcar(indice);
}

function codigo() {
  const l = ['% Desde la carpeta matlab/ del repositorio', c.falla ? `P = cargar_mision(${c.falla}, ${c.tFalla});   % ${FALLAS[c.falla]}` : 'P = cargar_mision();'];
  if (!c.vigilancia) l.push('P.vigilancia = 0;');
  if (!c.descarga) l.push('P.descarga = 0;');
  if (c.iman !== BASE.iman) l.push(`P.dipoloResidual = ${c.iman}*[1; -1; 1];`);
  l.push('S = simular_mision_simulink(P);   % o simular_mision(P), sin Simulink', "subplot(2,1,1), stairs(S.t/3600, S.modo), ylabel('modo')", "subplot(2,1,2), plot(S.t/3600, 1e3*S.h), ylabel('h [mN·m·s]'), xlabel('t [h]')");
  $('#codigo').textContent = l.join('\n');
}

// ---- Controles ----------------------------------------------------------------
function panel() {
  const casilla = (k, t) => `<label class="casilla"><input type="checkbox" data-k="${k}" ${c[k] ? 'checked' : ''}><span>${t}</span></label>`;
  const p = $('#parametros');
  p.innerHTML = `<label>Falla<select data-k="falla">${FALLAS.map((f, i) => `<option value="${i}" ${i === c.falla ? 'selected' : ''}>${f}</option>`).join('')}</select></label>`
    + `<label class="control"><span>Momento de la falla</span><output>${hora(c.tFalla)}</output><input type="range" data-k="tFalla" min="100" max="14000" step="100" value="${c.tFalla}"></label>`
    + casilla('vigilancia', 'Vigilancia a bordo (residuos y modo seguro)') + casilla('descarga', 'Descargar las ruedas con los magnetorques')
    + `<label class="control"><span>Magnetismo propio, por eje</span><output>${corto(c.iman)} A·m²</output><input type="range" data-k="iman" min="0" max="0.2" step="0.01" value="${c.iman}"></label>`;
  p.oninput = ({ target: x }) => { if (x.type === 'range') x.previousElementSibling.textContent = x.dataset.k === 'iman' ? `${corto(x.valueAsNumber)} A·m²` : hora(x.valueAsNumber); };
  p.onchange = ({ target: x }) => { c[x.dataset.k] = x.type === 'checkbox' ? Number(x.checked) : Number(x.value); calcular(); };
}
$('.casos').innerHTML = Object.entries(VUELOS).map(([k, v]) => `<label><input type="radio" name="vuelo" value="${k}" ${k === vuelo ? 'checked' : ''}><span>${v.nombre}</span></label>`).join('');
const partir = () => { c = { ...BASE, ...VUELOS[vuelo].c }; panel(); calcular(); };
$('.casos').onchange = (e) => { vuelo = e.target.value; indice = 0; apuesta($('#pregunta'), VUELOS[vuelo]); partir(); };
$('.vistas').onchange = (e) => { vista = e.target.value; mirarVista(); mostrar(); };
$('#original').onclick = partir;
$('#copiar').onclick = (e) => copiar(e.target, $('#codigo'));
$('#bitacora').onclick = (e) => { const li = e.target.closest('li'); if (li) { pausar(); indice = Math.min(F.length - 1, Math.ceil(li.dataset.t / 5)); mostrar(); } };
$('#franjas').onpointerdown = (e) => { const r = $('#franjas').getBoundingClientRect(); elegir(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); };

// ---- Reproducción: cuatro horas en 80 s, más lento durante las pasadas --------------
let andando = 0, previo = 0, avance = 0;
function pausar() { cancelAnimationFrame(andando); andando = 0; $('#play').textContent = 'Reproducir'; }
function cuadro(ahora) {
  const lento = F[indice].elevacion > 0 ? 0.35 : 1;
  avance += (Math.min(100, ahora - previo) / 80000) * (F.length - 1) * lento; previo = ahora;
  indice = Math.min(F.length - 1, Math.floor(avance)); mostrar();
  if (indice >= F.length - 1) pausar(); else andando = requestAnimationFrame(cuadro);
}
$('#play').onclick = () => {
  if (andando || !F) return pausar();
  if (indice >= F.length - 1) indice = 0;
  avance = indice; previo = performance.now(); $('#play').textContent = 'Pausar'; andando = requestAnimationFrame(cuadro);
};
$('#tiempo').oninput = (e) => { pausar(); indice = e.target.valueAsNumber; mostrar(); };
mirarVista(); apuesta($('#pregunta'), VUELOS[vuelo]); partir();
