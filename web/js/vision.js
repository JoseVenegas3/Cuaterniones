import { cruz, matvec, norma, unitario } from './nucleo/cuaternion.js';
import { direccion, radioTierra, rastreadorVe } from './nucleo/estimacion.js';
import { preparar } from './nucleo/mision.js';
import { AL_SOL, AL_SUELO, disponibilidad, mapa, MISION, recorrer } from './nucleo/vision.js';
import { apuesta, copiar } from './apuesta.js';
import { COLOR, T, Visor } from './escena3d.js';
import { corto, GRADO, num } from './formato.js';
import { EscenaOrbita } from './tierra.js';

const $ = (s) => document.querySelector(s);
const { orbita, mision } = await (await fetch('escenarios.json')).json();
const M = preparar(mision, orbita), rho = radioTierra(M.r, orbita.radioTierra), N = 480;
const hora = (t) => `${Math.floor(t / 3600)} h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')} min`;
const pct = (x) => `${num(100 * x, 0)} %`;
const CASOS = {
  sol: { nombre: 'Paneles al Sol', modo: AL_SOL, meta: 0.995,
    pregunta: 'El satélite mantiene los paneles (x′) hacia el Sol. Si montas el rastreador en la cara opuesta, −x′, el Sol nunca lo toca. ¿Cuánto tiempo verá estrellas?',
    opciones: [['Siempre', 'Falta la Tierra. Reproduce la órbita y mira la zona azul.'], ['Cerca de la mitad de la órbita'], ['Casi nunca', 'Durante la sombra ve muy bien: la Tierra queda al otro lado.']],
    explica: 'De día la Tierra pasa justo por detrás del satélite. La cara más obvia no es la mejor.',
    pista: 'Busca una dirección perpendicular al plano de la órbita. No es exactamente y′ ni −y′: el Sol está unos 17° fuera de ese plano.',
    logro: 'La perpendicular a la órbita queda siempre a 90° del centro de la Tierra, o sea a 22° de su borde. Con un mínimo de 20°, el margen es de solo 2°: un montaje así exige precisión.' },
  suelo: { nombre: 'Cámara al suelo', modo: AL_SUELO, meta: 0.995, inicio: [0, -90],
    pregunta: 'Ahora la cámara (z′) mira siempre hacia abajo. ¿Qué cara parece mejor para el rastreador?',
    opciones: [['La de arriba, −z′', 'Está lejos de la Tierra, pero el Sol le pasa por encima en cada órbita.'], ['Las del costado de la órbita, x′ o −x′'], ['La de adelante o la de atrás, y′ o −y′', 'Ven bien una parte, pero el Sol las encandila al salir de la sombra o al entrar en ella.']],
    explica: 'Los costados miran perpendicular a la órbita: la Tierra y el Sol siempre quedan lejos. Subir un poco el eje deja más margen.',
    pista: 'Empieza por una cara lateral.',
    logro: 'Girar junto con la órbita deja a la Tierra quieta en el cielo del satélite, y eso simplifica mucho el problema.' },
  mision: { nombre: 'La misión completa', modo: MISION, meta: 0.9,
    pregunta: 'En la misión, el satélite alterna entre mirar al Sol y a Santiago durante cuatro horas. ¿Habrá un montaje que vea estrellas siempre?',
    opciones: [['Sí, basta con buscarlo', 'Uno sirve casi siempre, pero al girar hacia Santiago queda mirando a otra parte.'], ['No, ninguno']],
    explica: 'El mejor llega a cerca del 95 %. El resto del tiempo, el filtro tiene que aguantar con giróscopo, magnetómetro y Sol, o se agrega un segundo rastreador.',
    pista: 'El mejor lugar está cerca del que sirve con los paneles al Sol.',
    logro: 'Ahora pruébalo en la misión y mira cuánto cambia el error del filtro.' },
};
const EXC = { sol: mision.exclusionSolGrados, tierra: mision.exclusionTierraGrados };
const inicio = (k) => { const [az, el] = CASOS[k].inicio ?? mision.montajeGrados; return { az, el, ...EXC }; };
const ajustes = Object.fromEntries(Object.keys(CASOS).map((k) => [k, inicio(k)])); // cada caso recuerda su montaje
let caso = 'sol', c = ajustes.sol, F, indice = 0, vista = 'satelite';

// ---- Escena: en ejes del cuerpo se mueve el cielo; en la órbita se mueve el satélite ----------
const visor = new Visor($('.visor'));
const gO = new EscenaOrbita(visor, mision.sitioGrados, orbita.radioTierra), gS = new T.Group(); visor.escena.add(gS); gO.visible = false;
visor.satelite(gS); visor.triada(gS, 1.2, true, '′', 0.02);
const RADIO = 2.1, VERDE = COLOR.y, ROJO = COLOR.x, CAMPO = 10 * GRADO;
const zSol = visor.casquete(gS, COLOR.w, 0.3), zTierra = visor.casquete(gS, COLOR.z, 0.16), tierra = visor.casquete(gS, COLOR.z, 0.3);
const bSol = visor.linea(gS, COLOR.w, 2.5), bTierra = visor.linea(gS, COLOR.z, 2.5);
const conoS = visor.cono(gS, VERDE, 0.55, [0, 0, 1], CAMPO, 2.3), conoO = visor.cono(gO.satelite, VERDE, 0.55, [0, 0, 1], CAMPO, 5);
const rot = { Sol: visor.rotulo(gS, 'Sol', [0, 0, 0], 'r'), Tierra: visor.rotulo(gS, 'Tierra', [0, 0, 0], 'k'), eje: visor.rotulo(gS, 'rastreador', [0, 0, 0]) };
/** Circunferencia de direcciones a un ángulo dado de un eje. */
function circulo(eje, ang, n = 120) {
  const u = unitario(cruz(eje, Math.abs(eje[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), v = cruz(eje, u);
  return Array.from({ length: n + 1 }, (_, i) => { const a = (2 * Math.PI * i) / n; return eje.map((e, k) => Math.cos(ang) * e + Math.sin(ang) * (Math.cos(a) * u[k] + Math.sin(a) * v[k])); });
}
function mirarVista() {
  gO.visible = vista === 'orbita'; gS.visible = !gO.visible;
  if (gO.visible) gO.encuadrar(F[indice].t, M); else { visor.iluminar([0.55, -0.4, 0.75], 2.2, 2.4); visor.mirar([4.6, -5.4, 3]); }
}

// ---- Mapa ----------------------------------------------------------------------
const lienzo = $('#mapa'), PASO = 2;
lienzo.width = 360 / PASO; lienzo.height = 180 / PASO;
const lleno = [10, 111, 84];
function pintarMapa() {
  const g = mapa(F.filter((_, i) => i % 4 === 0), rho, c, PASO), x = lienzo.getContext('2d'), im = x.createImageData(lienzo.width, lienzo.height);
  g.flat().forEach((v, i) => { for (let k = 0; k < 3; k++) im.data[4 * i + k] = 255 + (lleno[k] - 255) * v; im.data[4 * i + 3] = 255; });
  x.putImageData(im, 0, 0);
}
const aMapa = (d) => [Math.atan2(d[1], d[0]) / GRADO, -Math.asin(Math.max(-1, Math.min(1, d[2]))) / GRADO];
function trazo(puntos) { // se corta donde la curva cruza de 180° a −180°
  let s = '', previo = null;
  for (const p of puntos.map(aMapa)) { s += `${previo && Math.abs(p[0] - previo[0]) < 90 ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; previo = p; }
  return s;
}
const CARAS = { 'x′': [0, 0], '−x′': [180, 0], 'y′': [90, 0], '−y′': [-90, 0], 'z′': [0, 90], '−z′': [0, -90] };
$('#nombres').innerHTML = [['x′', 0, 0], ['y′', 90, 0], ['−y′', -90, 0], ['−x′', 168, 0], ['−x′', -168, 0], ['z′', 0, 82], ['−z′', 0, -82]].map(([n, a, e]) => `<span style="left:${((a + 180) / 360) * 100}%;top:${((90 - e) / 180) * 100}%">${n}</span>`).join('') + '<b></b>';
const curva = (d, color) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="5"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5"/>`;

// ---- Cálculo y vista ---------------------------------------------------------------
const ver = (f) => rastreadorVe(direccion([c.az, c.el]), f.sol, f.nadir, f.luz, rho, c);
let espera = 0;
function calcular(conMapa) {
  const v = F.map(ver), dur = F.at(-1).t, x = CASOS[caso], frac = disponibilidad(direccion([c.az, c.el]), F, rho, c);
  // Franjas
  const tramos = (g) => { const r = []; F.forEach((f, i) => { const y = g(f, i); if (r.at(-1)?.v !== y) { if (r.length) r.at(-1).b = f.t; r.push({ v: y, a: f.t }); } r.at(-1).b = f.t; }); return r; };
  const barra = (r, clase, texto) => `<span class="${clase}" style="left:${(r.a / dur) * 100}%;width:${((r.b - r.a) / dur) * 100}%">${(r.b - r.a) / dur > 0.09 ? texto : ''}</span>`;
  const T3 = { ve: ['estrellas', 'Ve estrellas'], sol: ['por-sol', 'Sol'], tierra: ['por-tierra', 'Tierra'] };
  const est = tramos((_, i) => (v[i].ve ? 've' : v[i].tapaTierra ? 'tierra' : 'sol'));
  $('#franjas').innerHTML = `<div class="franja">${est.map((r) => barra(r, ...T3[r.v])).join('')}</div><div class="franja">${tramos((f) => f.luz).map((r) => barra(r, r.v ? 'dia' : 'noche', r.v ? 'De día' : 'Sombra')).join('')}</div>`
    + (x.modo === MISION ? `<div class="franja">${tramos((f) => f.foto).filter((r) => r.v).map((r) => barra(r, 'pasada', '')).join('')}<em>Mira a Santiago</em></div>` : '') + '<i class="cursor"></i>';
  const ciego = tramos((_, i) => v[i].ve).filter((r) => !r.v).reduce((m, r) => Math.max(m, r.b - r.a), 0);
  $('#estado').innerHTML = `<h2>Ve estrellas el ${pct(frac)} del tiempo</h2><p>${ciego ? `Pasa hasta ${num(ciego / 60, 0)} min seguidos a ciegas.` : 'Nunca queda a ciegas.'}</p><ul class="senales" id="ahora"></ul>`;
  const listo = frac >= x.meta && c.sol >= EXC.sol && c.tierra >= EXC.tierra;
  $('#reto').classList.toggle('lista', listo);
  $('#reto').innerHTML = `<p><strong>Reto.</strong> Encuentra un montaje que vea estrellas ${x.meta > 0.99 ? 'todo el tiempo' : `al menos el ${pct(x.meta)} del tiempo`}, con los ángulos de exclusión originales o mayores.</p>${listo ? `<p class="estado">Lo lograste.</p><p>${x.logro}</p>` : `<details><summary>Dame una pista</summary><p>${x.pista}</p></details>`}`;
  $('#volar').href = `mision.html?montaje=${[c.az, c.el, c.sol, c.tierra].join(',')}`;
  $('#codigo').textContent = ['% Desde la carpeta matlab/ del repositorio', 'P = cargar_mision(); P.encandila = 1;', `P.montaje = [${c.az}; ${c.el}];               % azimut y elevación, en grados`, `P.exclusionSol = deg2rad(${c.sol}); P.exclusionTierra = deg2rad(${c.tierra});`, 'S = simular_mision_simulink(P);', "semilogy(S.t/3600, rad2deg(3*S.sigma(:,1:3))), ylabel('3\\sigma [°]'), xlabel('t [h]')"].join('\n');
  $('#caras').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(norma(direccion(CARAS[b.textContent]).map((y, i) => y - direccion([c.az, c.el])[i])) < 1e-6)));
  if (conMapa) { clearTimeout(espera); espera = setTimeout(pintarMapa, 40); }
  mostrar();
}
function mostrar() {
  const f = F[indice], v = ver(f), eje = direccion([c.az, c.el]), color = v.ve ? VERDE : ROJO, aS = c.sol * GRADO, aT = rho + c.tierra * GRADO;
  zSol.visible = bSol.visible = f.luz;
  if (f.luz) { zSol.poner(f.sol, aS, RADIO); bSol.poner(circulo(f.sol, aS).map((p) => p.map((x) => RADIO * x))); }
  tierra.poner(f.nadir, rho, RADIO); zTierra.poner(f.nadir, aT, RADIO); bTierra.poner(circulo(f.nadir, aT).map((p) => p.map((x) => RADIO * x)));
  for (const k of [conoS, conoO]) { k.apuntar(eje); k.material.color.set(color); }
  rot.Sol.pos = f.sol.map((x) => 2.3 * x); rot.Sol.visible = f.luz; rot.Tierra.pos = f.nadir.map((x) => 2.3 * x); rot.eje.pos = eje.map((x) => 2.55 * x);
  if (gO.visible) gO.poner(f.t, f.q, M, caso === 'suelo' || f.foto);
  visor.pedir(); visor.describir(`Rastreador ${v.ve ? 'con' : 'sin'} estrellas, ${hora(f.t)}`);
  $('#sobre').innerHTML = (f.luz ? curva(trazo(circulo(f.sol, aS, 240)), '#c27a00') : '') + curva(trazo(circulo(f.nadir, aT, 240)), '#2b5fd0');
  const b = $('#nombres b'); b.style.left = `${((c.az + 180) / 360) * 100}%`; b.style.top = `${((90 - c.el) / 180) * 100}%`; b.className = v.ve ? 've' : '';
  $('#ahora').innerHTML = `<li class="${v.tapaSol ? 'sin' : ''}">${f.luz ? `Sol a ${num(v.aSol / GRADO, 0)}° (mínimo ${c.sol}°)` : 'Sol tapado por la Tierra'}</li><li class="${v.tapaTierra ? 'sin' : ''}">${v.aBorde < 0 ? 'Mira hacia la Tierra' : `Borde de la Tierra a ${num(v.aBorde / GRADO, 0)}° (mínimo ${c.tierra}°)`}</li>`;
  $('#tiempo').value = indice; $('#reloj').textContent = hora(f.t); $('.cursor').style.left = `${(f.t / F.at(-1).t) * 100}%`;
}

// ---- Controles ------------------------------------------------------------------
const PERILLAS = { az: ['Azimut, desde x′ hacia y′', -180, 180, 1], el: ['Elevación, hacia z′', -90, 90, 1], sol: ['Exclusión del Sol', 10, 70, 1], tierra: ['Exclusión de la Tierra', 0, 40, 1] };
$('#parametros').innerHTML = Object.entries(PERILLAS).map(([k, [t, a, b, p]]) => `<label class="control"><span>${t}</span><output></output><input type="range" data-k="${k}" min="${a}" max="${b}" step="${p}"></label>`).join('');
function perillas() { for (const i of $('#parametros').querySelectorAll('input')) { i.value = c[i.dataset.k]; i.previousElementSibling.textContent = `${corto(c[i.dataset.k])}°`; } }
$('#parametros').oninput = ({ target: i }) => { c[i.dataset.k] = i.valueAsNumber; perillas(); calcular(i.dataset.k === 'sol' || i.dataset.k === 'tierra'); };
$('#caras').innerHTML = Object.keys(CARAS).map((n) => `<button type="button">${n}</button>`).join('');
const montar = (az, el) => { c.az = az; c.el = el; perillas(); calcular(false); };
$('#caras').onclick = (e) => { if (e.target.matches('button')) montar(...CARAS[e.target.textContent]); };
$('#original').onclick = () => { c = ajustes[caso] = inicio(caso); perillas(); calcular(true); };
const caja = $('.mapa');
const tocar = (e) => { const r = caja.getBoundingClientRect(), k = (x, a, b) => Math.max(a, Math.min(b, Math.round(x))); montar(k(((e.clientX - r.left) / r.width) * 360 - 180, -180, 180), k(90 - ((e.clientY - r.top) / r.height) * 180, -90, 90)); };
caja.onpointerdown = (e) => { caja.setPointerCapture(e.pointerId); tocar(e); };
caja.onpointermove = (e) => { if (caja.hasPointerCapture(e.pointerId)) tocar(e); };
$('.casos').innerHTML = Object.entries(CASOS).map(([k, x]) => `<label><input type="radio" name="caso" value="${k}" ${k === caso ? 'checked' : ''}><span>${x.nombre}</span></label>`).join('');
$('.casos').onchange = (e) => { caso = e.target.value; partir(); };
$('.vistas').onchange = (e) => { vista = e.target.value; mirarVista(); mostrar(); };
$('#franjas').onpointerdown = (e) => { pausar(); const r = $('#franjas').getBoundingClientRect(); indice = Math.max(0, Math.min(N, Math.round(((e.clientX - r.left) / r.width) * N))); mostrar(); };
$('#copiar').onclick = (e) => copiar(e.target, $('#codigo'));

// ---- Reproducción: todo el recorrido en 24 s ----------------------------------------
let andando = 0, previo = 0, avance = 0;
function pausar() { cancelAnimationFrame(andando); andando = 0; $('#play').textContent = 'Reproducir'; }
function cuadro(ahora) {
  avance += (Math.min(100, ahora - previo) / 24000) * N; previo = ahora;
  indice = Math.min(N, Math.floor(avance)); mostrar();
  if (indice >= N) pausar(); else andando = requestAnimationFrame(cuadro);
}
$('#play').onclick = () => {
  if (andando) return pausar();
  if (indice >= N) indice = 0;
  avance = indice; previo = performance.now(); $('#play').textContent = 'Pausar'; andando = requestAnimationFrame(cuadro);
};
$('#tiempo').max = N;
$('#tiempo').oninput = (e) => { pausar(); indice = e.target.valueAsNumber; mostrar(); };
function partir() { pausar(); c = ajustes[caso]; perillas(); F = recorrer(CASOS[caso].modo, M, N);
  indice = Math.max(0, F.findIndex((f, i) => i > 0.25 * N && f.luz)); // de día, para que se vean las dos zonas
  apuesta($('#pregunta'), CASOS[caso]); mirarVista(); calcular(true); }
$('#rho').innerHTML = `A ${num(orbita.altura / 1000, 0)} km de altura, <i>ρ</i> = ${num(rho / GRADO, 0)}°: la Tierra ocupa casi un tercio del cielo.`;
partir();
