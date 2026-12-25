// Gráfico de líneas en SVG, con cursor compartido. Un solo eje vertical por gráfico.
import { corto, sig } from './formato.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
const W = 460, H = 250, M = { i: 62, d: 24, s: 14, b: 32 };

function marcas(a, b, n = 4) {
  const bruto = (b - a) / n, p = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= bruto);
  const r = [];
  for (let v = Math.ceil(a / paso - 1e-9) * paso; v <= b + paso * 1e-6; v += paso) r.push(Math.abs(v) < paso * 1e-9 ? 0 : v);
  return r;
}

export class Grafico {
  constructor(caja, { titulo, unidad, series, alElegir, log = false }) {
    Object.assign(this, { titulo, unidad, series, log });
    const f = document.createElement('figure');
    f.className = 'grafico'; f.style.margin = 0;
    f.innerHTML = `<h3>${titulo} <span style="font-weight:400">(${unidad})</span></h3><div class="leyenda"></div>`;
    this.leyenda = f.querySelector('.leyenda');
    this.svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${titulo} en el tiempo` });
    f.append(this.svg);
    this.tabla = document.createElement('details');
    this.tabla.innerHTML = '<summary>Ver como tabla</summary><div class="desplaza"><table></table></div>';
    f.append(this.tabla);
    caja.append(f);
    const mover = (e, pasando = false) => {
      const r = this.svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W;
      alElegir(Math.max(0, Math.min(1, (x - M.i) / (W - M.i - M.d))), pasando);
    };
    this.svg.addEventListener('pointerdown', (e) => mover(e));
    this.svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mover(e, e.buttons === 0); });
  }
  /** banda: semiancho simétrico en torno a cero.  tope: recorta la escala a ±tope.
   *  fijada: { t, valores } de otra simulación, para comparar. */
  datos(t, valores, { banda, tope, sombra, fijada } = {}) {
    this.t = t; this.valores = valores;
    this.svg.replaceChildren();
    let a = Infinity, b = -Infinity;
    for (const v of [...valores, ...(fijada?.valores ?? [])]) for (const x of v) { if (x === null) continue; if (x < a) a = x; if (x > b) b = x; }
    if (tope) { a = -tope; b = tope; }
    if (this.log) { a = Math.log10(Math.max(a, b * 1e-5)); b = Math.log10(b); }
    if (b - a < 1e-12) { const c = Math.max(Math.abs(a) * 0.1, 1e-3); a -= c; b += c; }
    this.nulo = 1e-9 * Math.max(Math.abs(a), Math.abs(b)); // bajo esto es redondeo numérico
    const holgura = (b - a) * 0.06; a -= holgura; b += holgura;
    const T = t.at(-1);
    this.x = (s) => M.i + (s / T) * (W - M.i - M.d);
    const escala = (v) => H - M.b - ((v - a) / (b - a)) * (H - M.b - M.s);
    this.y = (v) => Math.max(M.s, Math.min(H - M.b, escala(this.log ? Math.log10(Math.max(v, 1e-12)) : v)));
    if (sombra) el('rect', { x: this.x(sombra[0]), width: this.x(sombra[1]) - this.x(sombra[0]), y: M.s, height: H - M.b - M.s, fill: '#e4eaf0' }, this.svg);
    const decadas = this.log ? Array.from({ length: 12 }, (_, i) => 10 ** (i - 7)).filter((v) => Math.log10(v) >= a && Math.log10(v) <= b) : null;
    for (const v of decadas ?? marcas(a, b)) {
      el('line', { x1: M.i, x2: W - M.d, y1: this.y(v), y2: this.y(v), stroke: v === 0 ? '#9aa7bb' : '#e4eaf0' }, this.svg);
      el('text', { x: M.i - 8, y: this.y(v) + 4, 'text-anchor': 'end' }, this.svg).textContent = corto(v);
    }
    const largo = T > 3600, k = largo ? 3600 : 1;
    for (const v of marcas(0, T / k)) el('text', { x: this.x(v * k), y: H - 11, 'text-anchor': 'middle' }, this.svg).textContent = `${corto(v)} ${largo ? 'h' : 's'}`;
    const salto = Math.max(1, Math.floor(t.length / 900));
    if (banda) {
      let s = '', i = '';
      for (let k = 0; k < t.length; k += salto) { const x = this.x(t[k]).toFixed(1); s += `L${x} ${this.y(banda[k]).toFixed(1)}`; i = `L${x} ${this.y(-banda[k]).toFixed(1)}${i}`; }
      el('path', { d: `M${s.slice(1)}${i}Z`, fill: this.series[0].color, 'fill-opacity': 0.16 }, this.svg);
    }
    const trazo = (tt, v, estilo) => {
      let d = '';
      let sigue = false; // null o NaN: todavía no hay dato, se corta la línea
      for (let i = 0; i < tt.length; i += salto) {
        const hay = v[i] !== null && Number.isFinite(v[i]);
        if (hay) d += `${sigue ? 'L' : 'M'}${this.x(tt[i]).toFixed(1)} ${this.y(v[i]).toFixed(1)}`;
        sigue = hay;
      }
      el('path', { d, fill: 'none', 'stroke-width': 2, 'stroke-linejoin': 'round', ...estilo }, this.svg);
    };
    fijada?.valores.forEach((v, n) => trazo(fijada.t, v, { stroke: this.series[n].color, 'stroke-dasharray': '2 5', 'stroke-opacity': 0.75 }));
    valores.forEach((v, n) => trazo(t, v, { stroke: this.series[n].color }));
    this.cursor = el('line', { y1: M.s, y2: H - M.b, stroke: '#16213f', 'stroke-width': 1 }, this.svg);
    this.puntos = this.series.map((s) => el('circle', { r: 4.5, fill: s.color, stroke: '#fff', 'stroke-width': 2 }, this.svg));
    const filas = Array.from({ length: 11 }, (_, i) => Math.round((i / 10) * (t.length - 1)));
    this.tabla.querySelector('table').innerHTML = `<tr><th>t (s)</th>${this.series.map((s) => `<th>${s.nombre}</th>`).join('')}</tr>` +
      filas.map((i) => `<tr><td>${sig(t[i])}</td>${valores.map((v) => `<td>${v[i] === null ? '–' : sig(v[i])}</td>`).join('')}</tr>`).join('');
  }
  marcar(i) {
    const x = this.x(this.t[i]);
    this.cursor.setAttribute('x1', x); this.cursor.setAttribute('x2', x);
    this.puntos.forEach((p, n) => { const v = this.valores[n][i]; p.style.display = v === null ? 'none' : ''; if (v === null) return; p.setAttribute('cx', x); p.setAttribute('cy', this.y(v)); });
    this.leyenda.innerHTML = this.series.map((s, n) => `<span><i style="background:${s.color}"></i>${s.nombre} ${this.valores[n][i] === null ? '–' : sig(Math.abs(this.valores[n][i]) < this.nulo ? 0 : this.valores[n][i])}</span>`).join('');
  }
}
