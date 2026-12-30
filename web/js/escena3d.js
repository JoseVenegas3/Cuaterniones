// Escena 3D con z hacia arriba, rótulos HTML y utilidades de dibujo.
import * as T from '../vendor/three.min.js';
export { T };
export const COLOR = { x: 0xc2183c, y: 0x12a07a, z: 0x2b5fd0, w: 0xc27a00, tinta: 0x16213f, gris: 0x9aa7bb, claro: 0xcfd8e3 };

export class Visor {
  constructor(caja) {
    this.caja = caja;
    this.escena = new T.Scene();
    this.camara = new T.PerspectiveCamera(36, 1, 0.1, 200);
    this.camara.up.set(0, 0, 1);
    this.lienzo = document.createElement('canvas');
    this.lienzo.setAttribute('role', 'img');
    caja.prepend(this.lienzo);
    this.capa = document.createElement('div');
    this.capa.className = 'rotulos';
    this.lienzo.after(this.capa);
    this.materiales = new Set();
    this.rotulos = [];
    this.render = new T.WebGLRenderer({ canvas: this.lienzo, antialias: true });
    this.render.setClearColor(0xffffff);
    this.render.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.escena.add(new T.HemisphereLight(0xffffff, 0xb8c4d6, 2.4));
    const sol = new T.DirectionalLight(0xffffff, 2.2);
    sol.position.set(4, -3, 6);
    this.escena.add(sol);
    this.orbita = new T.OrbitControls(this.camara, this.lienzo);
    this.orbita.enableZoom = false;
    this.orbita.enablePan = false;
    this.lienzo.style.touchAction = 'pan-y';
    this.orbita.addEventListener('change', () => this.pedir());
    new ResizeObserver(() => this.medir()).observe(caja);
    this.asas = [];
    this.escucharAsas();
    this.mirar([5, -5.5, 3.2]);
    this.medir();
  }
  /** Punto que se puede arrastrar. pos: () => [x, y, z] o null; mover(rayo, asa): recibe el rayo del puntero. */
  asa(grupo, pos, mover) {
    const r = this.rotulo(grupo, '', [0, 0, 0], 'asa');
    const a = { grupo, pos, mover, r };
    this.asas.push(a);
    return a;
  }
  /** Rayo que pasa por un punto de la pantalla, en coordenadas de la escena. */
  rayo(px, py) {
    const o = this.camara.position, d = new T.Vector3((px / this.caja.clientWidth) * 2 - 1, 1 - (py / this.caja.clientHeight) * 2, 0.5).unproject(this.camara).sub(o).normalize();
    return { o: o.toArray(), d: d.toArray() };
  }
  escucharAsas() {
    const caja = this.caja;
    let tomada = null, dx = 0, dy = 0;
    const local = (e) => { const r = this.lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const buscar = (x, y, radio) => {
      let mejor = null, m = radio;
      for (const a of this.asas) {
        if (!a.r.px) continue;
        const d = Math.hypot(a.r.px[0] - x, a.r.px[1] - y);
        if (d < m) { m = d; mejor = a; }
      }
      return mejor;
    };
    // En fase de captura: si se toma un punto, la cámara no se entera.
    caja.addEventListener('pointerdown', (e) => {
      if (e.target !== this.lienzo || e.button) return;
      const [x, y] = local(e);
      tomada = buscar(x, y, e.pointerType === 'mouse' ? 22 : 32);
      if (!tomada) return;
      e.stopPropagation(); e.preventDefault();
      dx = tomada.r.px[0] - x; dy = tomada.r.px[1] - y;
      tomada.r.el.classList.add('tomada');
      caja.setPointerCapture(e.pointerId);
    }, true);
    caja.addEventListener('pointermove', (e) => {
      const [x, y] = local(e);
      if (!tomada) { if (e.pointerType === 'mouse' && !e.buttons) this.lienzo.style.cursor = e.target === this.lienzo && buscar(x, y, 22) ? 'pointer' : ''; return; }
      e.stopPropagation();
      tomada.mover(this.rayo(x + dx, y + dy), tomada);
    }, true);
    for (const n of ['pointerup', 'pointercancel']) caja.addEventListener(n, () => { tomada?.r.el.classList.remove('tomada'); tomada = null; }, true);
    // Con el dedo, sin esto la página se desplazaría en vez de mover el punto.
    this.lienzo.addEventListener('touchstart', (e) => {
      const r = this.lienzo.getBoundingClientRect(), t = e.touches[0];
      if (e.touches.length === 1 && buscar(t.clientX - r.left, t.clientY - r.top, 32)) e.preventDefault();
    }, { passive: false });
  }
  iluminar(sol, directa, ambiente) {
    const [hemi, luz] = this.escena.children.filter((o) => o.isLight);
    hemi.intensity = ambiente; luz.intensity = directa; luz.position.set(...sol.map((x) => 6 * x));
  }
  describir(texto) { this.lienzo.setAttribute('aria-label', texto); }
  medir() {
    const { clientWidth: w, clientHeight: h } = this.caja;
    if (!w || !h) return;
    this.render.setSize(w, h, false);
    this.camara.aspect = w / h;
    // En pantallas angostas se aleja para que la escena siga entera.
    this.camara.fov = w < h ? Math.min(75, (2 * Math.atan(Math.tan(18 * Math.PI / 180) * h / w) * 180) / Math.PI) : 36;
    this.camara.updateProjectionMatrix();
    for (const m of this.materiales) m.resolution.set(w, h);
    this.pedir();
  }
  mirar(desde, hacia = [0, 0, 0]) {
    this.camara.position.set(...desde);
    this.orbita.target.set(...hacia);
    this.orbita.update();
    this.pedir();
  }
  pedir() {
    if (this.pendiente) return;
    this.pendiente = requestAnimationFrame(() => { this.pendiente = 0; this.dibujar(); });
  }
  dibujar() {
    this.render.render(this.escena, this.camara);
    const { clientWidth: w, clientHeight: h } = this.caja;
    const p = new T.Vector3();
    for (const a of this.asas) { const q = a.pos(); a.r.visible = !!q; if (q) a.r.pos = q; }
    for (const r of this.rotulos) {
      let visible = true;
      for (let o = r.grupo; o; o = o.parent) visible &&= o.visible;
      p.set(...r.pos);
      r.grupo.localToWorld(p).project(this.camara);
      visible &&= r.visible !== false && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
      r.el.style.display = visible ? '' : 'none';
      r.px = visible ? [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h] : null;
      if (visible) r.el.style.transform = `translate(${r.px[0]}px, ${r.px[1]}px) translate(-50%, -50%)`;
    }
  }
  rotulo(grupo, texto, pos, clase = '') {
    const el = document.createElement('span');
    el.textContent = texto;
    el.className = clase;
    this.capa.append(el);
    const r = { grupo, pos, el };
    this.rotulos.push(r);
    return r;
  }
  /** Línea gruesa actualizable: linea.poner(puntos). */
  linea(grupo, color, grosor = 2.5, opacidad = 1) {
    const m = new T.LineMaterial({ color, linewidth: grosor, transparent: opacidad < 1, opacity: opacidad });
    m.resolution.set(this.caja.clientWidth || 1, this.caja.clientHeight || 1);
    this.materiales.add(m);
    const l = new T.Line2(new T.LineGeometry(), m);
    l.frustumCulled = false;
    grupo.add(l);
    l.poner = (puntos) => {
      l.visible = puntos.length > 1;
      if (!l.visible) return;
      l.geometry.dispose();
      l.geometry = new T.LineGeometry();
      l.geometry.setPositions(puntos.flat());
    };
    return l;
  }
  bola(grupo, color, radio = 0.06) {
    const b = new T.Mesh(new T.SphereGeometry(radio, 24, 16), new T.MeshStandardMaterial({ color, roughness: 0.5 }));
    grupo.add(b);
    return b;
  }
  /** Flecha actualizable desde el origen: flecha.apuntar([x, y, z]). */
  flecha(grupo, color, radio = 0.025) {
    const g = new T.Group();
    const m = new T.MeshStandardMaterial({ color, roughness: 0.6 });
    const palo = new T.Mesh(new T.CylinderGeometry(radio, radio, 1, 16), m);
    const punta = new T.Mesh(new T.ConeGeometry(radio * 3, radio * 8, 20), m);
    g.add(palo, punta);
    grupo.add(g);
    const Y = new T.Vector3(0, 1, 0);
    g.apuntar = (v) => {
      const d = new T.Vector3(...v), L = d.length();
      g.visible = L > 1e-9;
      if (!g.visible) return;
      g.quaternion.setFromUnitVectors(Y, d.divideScalar(L));
      const c = Math.max(L - radio * 8, 1e-3);
      palo.scale.y = c; palo.position.y = c / 2; punta.position.y = c + radio * 4;
    };
    return g;
  }
  /** Trozo de esfera en torno a una dirección: casquete.poner(dirección, ángulo en radianes, radio). */
  casquete(grupo, color, opacidad) {
    const m = new T.Mesh(new T.SphereGeometry(1, 8, 8), new T.MeshBasicMaterial({ color, transparent: true, opacity: opacidad, side: T.DoubleSide, depthWrite: false }));
    const Y = new T.Vector3(0, 1, 0); let previo = 0;
    grupo.add(m);
    m.poner = (dir, ang, radio) => {
      if (ang !== previo) { m.geometry.dispose(); m.geometry = new T.SphereGeometry(1, 72, 36, 0, 2 * Math.PI, 0, ang); previo = ang; }
      m.scale.setScalar(radio); m.quaternion.setFromUnitVectors(Y, new T.Vector3(...dir));
    };
    return m;
  }
  /** Cono con la punta en el origen. */
  cono(grupo, color, opacidad, dir, ang, largo) {
    const g = new T.ConeGeometry(largo * Math.tan(ang), largo, 48, 1, true); g.translate(0, -largo / 2, 0);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: opacidad, side: T.DoubleSide, depthWrite: false }));
    m.apuntar = (d) => m.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(...d));
    m.apuntar(dir); grupo.add(m);
    return m;
  }
  triada(grupo, largo, clase, sufijo = '', radio = 0.025, sinX = false) {
    ['x', 'y', 'z'].forEach((n, i) => {
      if (sinX && i === 0) return;
      const v = [0, 0, 0]; v[i] = largo;
      this.flecha(grupo, clase ? COLOR[n] : COLOR.gris, radio).apuntar(v);
      v[i] = largo + 0.2;
      this.rotulo(grupo, n + sufijo, v, clase ? { x: 'i', y: 'j', z: 'k' }[n] : '');
    });
  }
  /** CubeSat 6U estilizado: x = 2U, y = 1U, z = 3U, con paneles hacia ±y y cámara en +z. */
  satelite(grupo) {
    const g = new T.Group();
    const mat = (color, metal = 0.1, rug = 0.55) => new T.MeshStandardMaterial({ color, metalness: metal, roughness: rug });
    const pieza = (geo, m, p) => { const x = new T.Mesh(geo, m); x.position.set(...p); g.add(x); return x; };
    pieza(new T.BoxGeometry(0.8, 0.4, 1.2), mat(0xd9a13b, 0.35, 0.42), [0, 0, 0]);
    const riel = mat(0x7d8799, 0.4);
    for (const a of [-1, 1]) for (const b of [-1, 1]) pieza(new T.BoxGeometry(0.05, 0.05, 1.28), riel, [a * 0.4, b * 0.2, 0]);
    const celda = mat(0x1d3272, 0.2, 0.35), marco = mat(0xd5dce6);
    for (const s of [-1, 1]) {
      pieza(new T.BoxGeometry(0.02, 1.06, 1.16), marco, [0, s * 0.8, 0]);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
        pieza(new T.BoxGeometry(0.032, 0.32, 0.35), celda, [0, s * (0.46 + 0.34 * i), -0.375 + 0.375 * j]);
    }
    const lente = pieza(new T.CylinderGeometry(0.14, 0.16, 0.16, 28), mat(0x2a3350), [0, 0, 0.67]);
    lente.rotation.x = Math.PI / 2;
    grupo.add(g);
    return g;
  }
}
