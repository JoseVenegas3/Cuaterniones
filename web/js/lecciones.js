import { conjugado, desdeEjeAngulo, estereografica, hamilton, matrizActitud, matvec } from './nucleo/cuaternion.js';
import { COLOR, T, Visor } from './escena3d.js';
import { cuaternionHTML, GRADO, num, vec } from './formato.js';

const S = { theta: 40, azimut: 30, elevacion: 50, z: 35, sombra: 60, colat: 50, lon: 30, vuelco: 0, alfa: 40, izq: 0, der: 0, dos1: 0, dos2: 0, sol: 0 };
const eje = () => {
  const a = S.azimut * GRADO, e = S.elevacion * GRADO;
  return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
};
const exp = (e, grados) => desdeEjeAngulo(e, 2 * grados * GRADO); // cos α + sen α · e
const I = [1, 0, 0];
const visor = new Visor(document.querySelector('.visor'));
const lectura = document.querySelector('.lectura');
const escribir = (html, nota = '') => { lectura.innerHTML = html + (nota ? `<small>${nota}</small>` : ''); };
const muestras = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n)).filter(Boolean);
/** Curva de S³ proyectada, recortada donde se va al infinito. Devuelve el tramo más largo. */
function proyectar(n, f, limite = 9) {
  const tramos = [[]];
  for (let k = 0; k <= n; k++) {
    const p = estereografica(f((k / n) * 2 * Math.PI));
    if (p && Math.hypot(...p) < limite) tramos.at(-1).push(p); else if (tramos.at(-1).length) tramos.push([]);
  }
  // Una curva cerrada puede quedar partida entre el final y el principio.
  if (tramos.length > 1 && tramos[0].length && tramos.at(-1).length) tramos[0] = [...tramos.pop(), ...tramos[0]];
  return tramos.sort((a, b) => b.length - a.length)[0];
}
const grupo = () => { const g = new T.Group(); g.visible = false; visor.escena.add(g); return g; };
const malla = (g, geo, color, opacidad) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, transparent: true, opacity: opacidad, side: T.DoubleSide, depthWrite: false })); g.add(m); return m; };

// ---- Escena: satélite -------------------------------------------------------
function escenaSatelite({ conSol }) {
  const g = grupo();
  visor.triada(g, 1.9, false, '', 0.012, conSol);
  const cuerpo = new T.Group(); g.add(cuerpo);
  visor.satelite(cuerpo);
  visor.triada(cuerpo, 1.45, true, '′', 0.022);
  const flechaEje = visor.flecha(g, COLOR.w, 0.03), rotEje = visor.rotulo(g, 'e', [0, 0, 0], 'r');
  let sol, rotSol;
  if (conSol) { sol = visor.flecha(g, COLOR.tinta, 0.035); rotSol = visor.rotulo(g, 'Sol', [0, 0, 0]); sol.apuntar([2.05, 0, 0]); rotSol.pos = [2.2, 0, 0.28]; }
  return {
    g, camara: conSol ? [2.9, -7.2, 2.9] : [4.6, -5, 3],
    pintar() {
      const e = conSol ? [0, 1, 0] : eje(), ang = conSol ? S.sol : S.theta;
      const q = desdeEjeAngulo(e, ang * GRADO);
      cuerpo.quaternion.set(...q);
      flechaEje.apuntar(e.map((x) => (conSol ? 0 : 2.05) * x)); rotEje.visible = !conSol; rotEje.pos = e.map((x) => 2.28 * x);
      if (conSol) {
        const s = matvec(matrizActitud(q), I);
        escribir(`Sol en ejes del cuerpo: [<span class="i">${num(s[0], 2)}</span>  <span class="j">${num(s[1], 2)}</span>  <span class="k">${num(s[2], 2)}</span>]`,
          `En ejes inerciales siempre es [1 0 0]. El satélite giró ${num(ang, 0)}° en torno a y.`);
        visor.describir(`Satélite girado ${ang} grados en torno al eje y, con el Sol en dirección x`);
      } else {
        escribir(`<i>q</i> = ${cuaternionHTML(q)}`, `giro de ${num(ang, 0)}° en torno a e = ${vec(e, 2)}`);
        visor.describir(`Satélite girado ${ang} grados en torno al eje ${vec(e, 2)}`);
      }
    },
  };
}

// ---- Escena: círculo complejo ----------------------------------------------
function escenaCirculo(conSombra) {
  const g = grupo(), v = conSombra ? 'sombra' : 'z';
  visor.linea(g, COLOR.claro, 1.5).poner([[-1.7, 0, 0], [1.9, 0, 0]]);
  visor.linea(g, conSombra ? COLOR.x : COLOR.claro, conSombra ? 3 : 1.5).poner([[0, -9, 0], [0, 9, 0]]);
  visor.linea(g, COLOR.tinta, 2).poner(muestras(96, (t) => [Math.cos(t * 2 * Math.PI), Math.sin(t * 2 * Math.PI), 0]));
  visor.rotulo(g, '1', [1.17, -0.13, 0], 'r'); visor.rotulo(g, '−1', [-1.2, -0.13, 0], 'r'); visor.rotulo(g, 'i', [0.12, 1.16, 0], 'i');
  const p = visor.bola(g, COLOR.w, 0.055), rayo = visor.linea(g, COLOR.w, 2.5), s = visor.bola(g, COLOR.x, 0.055);
  visor.bola(g, COLOR.tinta, 0.035).position.set(-1, 0, 0);
  const malla2 = conSombra ? null : [visor.linea(g, COLOR.x, 2, 0.6), visor.linea(g, COLOR.z, 2, 0.6)];
  s.visible = conSombra;
  return {
    g, camara: [0, 0, 7.2], plana: true,
    pintar() {
      const a = S[v] * GRADO, c = Math.cos(a), n = Math.sin(a), h = Math.tan(a / 2);
      p.position.set(c, n, 0);
      if (conSombra) {
        s.position.set(0, h, 0); s.visible = Math.abs(h) < 9;
        rayo.poner([[-1, 0, 0], Math.abs(h) > n ? [0, h, 0] : [c, n, 0]]);
        escribir(`<span class="r">${num(c, 2)}</span> + <span class="i">${num(n, 2)}<i>i</i></span> &ensp;tiene su sombra en&ensp; <span class="i">${S[v] >= 180 ? '∞' : num(h, 2)}<i>i</i></span>`, `punto a ${num(S[v], 0)}° sobre el círculo`);
      } else {
        rayo.poner([[0, 0, 0], [c, n, 0]]);
        // Un cuadrado, para ver que todo el plano gira.
        malla2[0].poner([[0, 0, 0], [0.6 * c, 0.6 * n, 0], [0.6 * (c - n), 0.6 * (n + c), 0]]);
        malla2[1].poner([[0, 0, 0], [-0.6 * n, 0.6 * c, 0], [0.6 * (c - n), 0.6 * (n + c), 0]]);
        escribir(`<i>z</i> = <span class="r">${num(c, 2)}</span> + <span class="i">${num(n, 2)}<i>i</i></span>`, `multiplicar por z gira todo el plano ${num(S[v], 0)}°`);
      }
      visor.describir(`Círculo unitario complejo con un punto a ${S[v]} grados`);
    },
  };
}

// ---- Escena: esfera → plano -------------------------------------------------
function escenaEsfera(conVuelco) {
  const g = grupo();
  malla(g, new T.SphereGeometry(1, 48, 32), 0x9db4d8, 0.22);
  malla(g, new T.PlaneGeometry(7, 7), 0xcfd8e3, 0.3);
  visor.rotulo(g, '1', [0, 0, 1.18], 'r'); visor.rotulo(g, '−1', [0, 0, -1.18], 'r');
  visor.rotulo(g, 'i', [1.22, 0, 0.1], 'i'); visor.rotulo(g, 'j', [0, 1.22, 0.1], 'j');
  visor.bola(g, COLOR.tinta, 0.045).position.set(0, 0, -1);
  const p = visor.bola(g, COLOR.w, 0.06), s = visor.bola(g, COLOR.x, 0.06), rayo = visor.linea(g, COLOR.w, 2.5);
  const curvas = [[COLOR.y, 90], [COLOR.gris, 45], [COLOR.gris, 135]].map(([c, col]) => ({ col: col * GRADO, arriba: visor.linea(g, c, 3), abajo: visor.linea(g, c, 3) }));
  // Aquí (x, y, z) = (i, j, parte real): la misma fórmula que en S³, con una dimensión menos.
  const sombra = ([x, y, z]) => (1 + z < 1e-4 ? null : [x / (1 + z), y / (1 + z), 0]);
  return {
    g, camara: conVuelco ? [3.6, -6.4, 4.4] : [4, -5.4, 3],
    pintar() {
      const b = (conVuelco ? S.vuelco : 0) * GRADO, cb = Math.cos(b), sb = Math.sin(b);
      const girar = ([x, y, z]) => [cb * x + sb * z, y, -sb * x + cb * z]; // lleva 1 hacia i
      for (const k of curvas) {
        const f = (t) => girar([Math.sin(k.col) * Math.cos(t), Math.sin(k.col) * Math.sin(t), Math.cos(k.col)]);
        k.arriba.poner(muestras(128, (t) => f(t * 2 * Math.PI)));
        // Se parte de t = 0, el punto que primero llega a −1, para cortar ahí la sombra.
        k.abajo.poner(muestras(512, (t) => { const q = sombra(f(t * 2 * Math.PI + 1e-3)); return q && Math.hypot(...q) < 12 ? q : null; }));
      }
      const mostrar = !conVuelco;
      p.visible = s.visible = rayo.visible = mostrar;
      if (mostrar) {
        const c = S.colat * GRADO, l = S.lon * GRADO, q = [Math.sin(c) * Math.cos(l), Math.sin(c) * Math.sin(l), Math.cos(c)], m = sombra(q);
        p.position.set(...q);
        if (m) { s.position.set(...m); rayo.poner([[0, 0, -1], q[2] > 0 ? q : m]); }
        s.visible = !!m;
        escribir(`punto a ${num(S.colat, 0)}° de <span class="r">1</span>, sombra a ${m ? num(Math.hypot(...m), 2) : '∞'} del centro`);
        visor.describir('Esfera proyectada sobre un plano desde el polo −1');
      } else {
        escribir(`esfera girada ${num(S.vuelco, 0)}°`, 'verde: los puntos a 90° de 1, y su sombra en el plano');
        visor.describir(`Esfera girada ${S.vuelco} grados con la sombra de tres paralelos`);
      }
    },
  };
}

// ---- Escena: hiperesfera ----------------------------------------------------
function escenaHiper(modo) {
  const g = grupo();
  malla(g, new T.SphereGeometry(1, 48, 32), 0x9db4d8, 0.16);
  const u = { i: [1, 0, 0, 0], j: [0, 1, 0, 0], k: [0, 0, 1, 0], uno: [0, 0, 0, 1] };
  const mezcla = (a, b) => (t) => a.map((x, n) => x * Math.cos(t) + b[n] * Math.sin(t));
  const fijo = (a, b, c) => visor.linea(g, c, 1.5).poner(proyectar(180, mezcla(a, b), 3));
  fijo(u.uno, u.i, COLOR.claro); fijo(u.uno, u.j, COLOR.claro); fijo(u.uno, u.k, COLOR.claro);
  fijo(u.i, u.j, COLOR.claro); fijo(u.i, u.k, COLOR.claro); fijo(u.j, u.k, COLOR.claro);
  for (const [n, p, c] of [['i', [1.22, 0, 0], 'i'], ['j', [0, 1.22, 0], 'j'], ['k', [0, 0, 1.2], 'k'], ['1', [-0.13, -0.13, 0.05], 'r']]) visor.rotulo(g, n, p, c);
  const recta = visor.linea(g, COLOR.x, 4), circulo = visor.linea(g, COLOR.y, 4);
  const bolas = { uno: visor.bola(g, COLOR.w, 0.075), i: visor.bola(g, COLOR.x, 0.06), j: visor.bola(g, COLOR.y, 0.075), k: visor.bola(g, COLOR.z, 0.06) };
  const marcas = Array.from({ length: 12 }, () => visor.bola(g, COLOR.tinta, 0.025));
  const rumbo = visor.flecha(g, COLOR.w, 0.018);
  return {
    g, camara: [3.7, -3.9, 2.6],
    pintar() {
      rumbo.visible = false;
      if (modo === 'punto') {
        const q = exp(eje(), S.alfa), p = estereografica(q);
        bolas.uno.visible = !!p; if (p) bolas.uno.position.set(...p);
        if (p) rumbo.apuntar(p);
        for (const n of ['i', 'j', 'k']) bolas[n].visible = false;
        for (const m of marcas) m.visible = false;
        recta.visible = circulo.visible = false;
        escribir(`<i>q</i> = ${cuaternionHTML(q)}`, p ? `a ${num(S.alfa, 0)}° de 1; su sombra está a ${num(Math.hypot(...p), 2)} del centro` : 'q = −1: su sombra se fue al infinito');
        visor.describir('Proyección de la hiperesfera con un cuaternión marcado');
        return;
      }
      const [a, b] = modo === 'izq' ? [S.izq, 0] : modo === 'der' ? [0, -S.der] : [S.dos1, S.dos2];
      const L = exp(I, a), R = conjugado(exp(I, b)); // p ↦ e^{iα} p e^{−iβ}
      const mover = (p) => hamilton(hamilton(L, p), R);
      recta.poner(proyectar(360, (t) => mover(mezcla(u.uno, u.i)(t)), 4));
      circulo.poner(proyectar(180, (t) => mover(mezcla(u.j, u.k)(t)), 4));
      for (const n of Object.keys(bolas)) { const p = estereografica(mover(u[n])); bolas[n].visible = !!p && Math.hypot(...p) < 4; if (p) bolas[n].position.set(...p); }
      marcas.forEach((m, n) => { const c = n < 6, t = (n % 6) * Math.PI / 3 + 0.26, p = estereografica(mover(c ? mezcla(u.uno, u.i)(t) : mezcla(u.j, u.k)(t))); m.visible = !!p && Math.hypot(...p) < 4; if (p) m.position.set(...p); });
      const uno = mover(u.uno), jota = mover(u.j);
      escribir(`<span class="r">1</span> va a ${cuaternionHTML(uno, 2)}<br><span class="j"><i>j</i></span> va a ${cuaternionHTML(jota, 2)}`,
        modo === 'izq' ? `multiplicando por la izquierda, ${num(a, 0)}°` : modo === 'der' ? `multiplicando por la derecha, ${num(S.der, 0)}°` : `izquierda ${num(a, 0)}°, derecha ${num(b, 0)}°`);
      visor.describir('Acción de la multiplicación de cuaterniones sobre la hiperesfera proyectada');
    },
  };
}

const escenas = {
  satelite: escenaSatelite({}), sol: escenaSatelite({ conSol: true }),
  circulo: escenaCirculo(false), sombra: escenaCirculo(true),
  esfera: escenaEsfera(false), vuelco: escenaEsfera(true),
  punto: escenaHiper('punto'), izq: escenaHiper('izq'), der: escenaHiper('der'), dos: escenaHiper('dos'),
};

// ---- Misiones ---------------------------------------------------------------
const cerca = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;
const misiones = {
  medio: { ok: () => cerca(S.theta, 180) && S.elevacion >= 88, resolver: { theta: 180, elevacion: 90 } },
  menosuno: { ok: () => cerca(S.theta, 360), resolver: { theta: 360 } },
  girar: { ok: () => cerca(S.z, 90), resolver: { z: 90 } },
  lejos: { ok: () => S.sombra > 152 && S.sombra < 180, resolver: { sombra: 156 } },
  ecuador: { ok: () => cerca(S.colat, 90, 1), resolver: { colat: 90 } },
  recta: { ok: () => cerca(S.vuelco, 90, 1), resolver: { vuelco: 90 } },
  superficie: { ok: () => cerca(S.alfa, 90, 1), resolver: { alfa: 90 } },
  jk: { ok: () => cerca(S.izq, 90), resolver: { izq: 90 } },
  sandwich: { ok: () => cerca(S.dos1, S.dos2, 1) && cerca(S.dos1, 45, 2), resolver: { dos1: 45, dos2: 45 } },
  panel: { ok: () => cerca(((S.sol % 360) + 360) % 360, 90, 2), resolver: { sol: 90 } },
};
let hechas;
try { hechas = new Set(JSON.parse(localStorage.getItem('misiones') ?? '[]')); } catch { hechas = new Set(); }
// Avance: cada lección agrupa los pasos que la siguen hasta la próxima.
const lecciones = [...document.querySelectorAll('.leccion')].map((l) => {
  const ids = [];
  for (let n = l.nextElementSibling; n && !n.matches('.leccion'); n = n.nextElementSibling) for (const m of n.querySelectorAll('.mision')) ids.push(m.dataset.mision ?? m.dataset.pregunta);
  return { l, ids };
});
const progreso = document.querySelector('.progreso');
progreso.innerHTML = `<ol>${lecciones.map(({ l }, i) => `<li><a href="#${l.id}" title="${l.querySelector('h2').textContent}">${i + 1}</a></li>`).join('')}</ol><span></span>`;
function avance() {
  const total = lecciones.flatMap((x) => x.ids), n = total.filter((x) => hechas.has(x)).length;
  lecciones.forEach(({ l, ids }, i) => {
    const a = progreso.querySelectorAll('a')[i], lista = ids.every((x) => hechas.has(x));
    a.classList.toggle('lista', lista);
    a.setAttribute('aria-label', `${l.querySelector('h2').textContent}${lista ? ', completa' : ''}`);
  });
  progreso.querySelector('span').textContent = n === total.length ? 'Todas las misiones resueltas' : `${n} de ${total.length} misiones`;
}
function completar(caja, id, texto) {
  caja.classList.add('lista');
  caja.querySelector('.estado').textContent = texto;
  caja.parentElement.querySelector('.hallazgo').hidden = false;
  caja.querySelector('.respuesta')?.remove();
  for (const b of caja.querySelectorAll('[data-correcta]')) b.classList.add('bien');
  hechas.add(id);
  avance();
  try { localStorage.setItem('misiones', JSON.stringify([...hechas])); } catch { /* sin almacenamiento: solo no se recuerda */ }
}
for (const caja of document.querySelectorAll('.mision')) {
  const id = caja.dataset.mision;
  const estado = document.createElement('p');
  estado.className = 'estado'; estado.setAttribute('role', 'status');
  if (id) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'respuesta'; b.textContent = 'Muéstrame la respuesta';
    b.onclick = () => { Object.assign(S, misiones[id].resolver); usar(caja); };
    caja.append(estado, b);
    if (hechas.has(id)) completar(caja, id, 'Ya resolviste esta misión.');
  } else {
    caja.append(estado);
    const pregunta = caja.dataset.pregunta;
    for (const b of caja.querySelectorAll('.opciones button')) b.onclick = () => {
      if (caja.classList.contains('lista')) return;
      const bien = 'correcta' in b.dataset;
      b.classList.add(bien ? 'bien' : 'mal');
      if (bien) completar(caja, pregunta, 'Correcto.'); else estado.textContent = b.dataset.pista;
    };
    if (hechas.has(pregunta)) completar(caja, pregunta, 'Ya respondiste esta pregunta.');
  }
}

// ---- Controles --------------------------------------------------------------
for (const c of document.querySelectorAll('.control[data-var]')) {
  const { var: v, min, max, unidad = '°', etiqueta } = c.dataset;
  c.innerHTML = `<span>${etiqueta}</span><output></output><input type="range" min="${min}" max="${max}" step="1" aria-label="${etiqueta.replace(/<[^>]+>/g, '')}">`;
  const input = c.querySelector('input');
  input.oninput = () => { S[v] = input.valueAsNumber; usar(c); };
  c.refrescar = () => { input.value = S[v]; c.querySelector('output').textContent = num(S[v], 0) + unidad; };
}
const controles = [...document.querySelectorAll('.control[data-var]')];

let actual, pasoActual;
function actualizar() {
  controles.forEach((c) => c.refrescar());
  actual?.pintar();
  visor.pedir();
  const caja = pasoActual?.querySelector('.mision[data-mision]:not(.lista)');
  if (caja && misiones[caja.dataset.mision].ok()) completar(caja, caja.dataset.mision, 'Lo lograste.');
}
function activar(paso) {
  if (paso === pasoActual) return;
  pasoActual = paso;
  const nueva = escenas[paso.dataset.escena];
  if (nueva !== actual) {
    if (actual) actual.g.visible = false;
    nueva.g.visible = true;
    actual = nueva;
    // La vista plana se mira casi desde arriba: exactamente en el polo OrbitControls pierde el rumbo.
    visor.mirar(nueva.plana ? [0, -0.01, nueva.camara[2]] : nueva.camara);
    visor.orbita.enableRotate = !nueva.plana;
  }
  let suya = null;
  for (const x of lecciones) if (x.l.compareDocumentPosition(paso) & Node.DOCUMENT_POSITION_FOLLOWING) suya = x.l.id;
  for (const a of progreso.querySelectorAll('a')) if (a.hash === `#${suya}`) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
  actualizar();
}
/** Tocar algo de un paso lo vuelve el activo, aunque la página no haya llegado a él. */
function usar(elemento) {
  const paso = elemento.closest('[data-escena]');
  if (paso === pasoActual) actualizar(); else activar(paso);
}
const pasos = [...document.querySelectorAll('[data-escena]')];
let agendado = false;
function elegir() {
  agendado = false;
  // Activo: el último paso cuyo inicio ya pasó la línea de lectura.
  const angosta = matchMedia('(max-width: 860px)').matches;
  const linea = innerHeight * (angosta ? 0.72 : 0.55);
  let mejor = pasos[0];
  for (const p of pasos) if (p.getBoundingClientRect().top < linea) mejor = p;
  activar(mejor);
}
addEventListener('scroll', () => { if (!agendado) { agendado = true; requestAnimationFrame(elegir); } }, { passive: true });
addEventListener('resize', elegir);
elegir();
// Quien ya empezó puede seguir donde quedó, o borrar su avance.
avance();
if (hechas.size) {
  const caja = document.querySelector('.portada .acciones'), falta = [...document.querySelectorAll('.mision:not(.lista)')][0];
  if (falta) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'boton lleno'; b.textContent = 'Seguir donde quedé';
    b.onclick = () => falta.closest('.paso').scrollIntoView();
    caja.querySelector('a').classList.remove('lleno');
    caja.prepend(b);
  }
  const r = document.createElement('button');
  r.type = 'button'; r.className = 'boton'; r.textContent = 'Borrar mi avance';
  r.onclick = () => { try { localStorage.removeItem('misiones'); } catch { /* nada que borrar */ } scrollTo(0, 0); location.reload(); };
  caja.append(r);
}
