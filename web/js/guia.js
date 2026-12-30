// Reproductor de explicaciones: avanza solo, se detiene cuando el lector toca algo y sigue desde ahí.
export const suave = (u) => u * u * (3 - 2 * u);
/** Tiempo para leer un texto con calma, en segundos. */
export const lectura = (texto) => 1.6 + texto.length * 0.055;

export class Guia {
  constructor(caja, { S, alPintar, alCerrar }) {
    Object.assign(this, { S, alPintar, alCerrar });
    this.el = document.createElement('div');
    this.el.className = 'guia'; this.el.hidden = true;
    this.el.setAttribute('role', 'group'); this.el.setAttribute('aria-label', 'Explicación paso a paso');
    this.el.innerHTML = `<p class="guia-texto" aria-live="polite"></p><p class="guia-nota" hidden>En pausa. Prueba lo que quieras: la explicación sigue desde donde lo dejes.</p>
      <div class="guia-mandos"><button type="button" class="boton lleno" data-a="play">Pausar</button><button type="button" class="boton" data-a="previo">Anterior</button><button type="button" class="boton" data-a="sig">Siguiente</button><ol></ol><button type="button" class="boton" data-a="cerrar">Cerrar</button></div>`;
    caja.append(this.el);
    this.$ = (s) => this.el.querySelector(s);
    this.$('[data-a=play]').onclick = () => {
      if (this.quieto) { this.permitido = true; this.ir(this.n); } // lo pidió: se anima aunque el sistema prefiera menos movimiento
      else if (this.andando) this.pausar(); else if (this.fin) this.ir(0); else this.seguir();
    };
    this.$('[data-a=previo]').onclick = () => this.ir(this.n - 1);
    this.$('[data-a=sig]').onclick = () => (this.n + 1 < this.guion.cuadros.length ? this.ir(this.n + 1) : this.cerrar());
    this.$('[data-a=cerrar]').onclick = () => this.cerrar();
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.cerrar(); });
  }
  get abierta() { return !this.el.hidden; }
  get quieto() { return !this.permitido && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  abrir(guion, boton) {
    Object.assign(this, { guion, boton });
    this.el.hidden = false;
    this.$('ol').innerHTML = guion.cuadros.map(() => '<li></li>').join('');
    this.ir(0);
    this.$(`[data-a=${this.quieto ? 'sig' : 'play'}]`).focus({ preventScroll: true });
  }
  /** Estado al empezar el cuadro n: el de partida más todo lo que cambiaron los anteriores. */
  estado(n) { return Object.assign({}, this.guion.desde, ...this.guion.cuadros.slice(0, n).map((c) => c.a)); }
  ir(n) {
    this.n = n;
    Object.assign(this.S, this.estado(n));
    this.$('.guia-texto').textContent = this.guion.cuadros[n].texto;
    this.$('[data-a=previo]').disabled = n === 0;
    this.$('[data-a=sig]').textContent = n + 1 < this.guion.cuadros.length ? 'Siguiente' : 'Terminar';
    [...this.$('ol').children].forEach((li, i) => { li.className = i < n ? 'pasado' : i === n ? 'ahora' : ''; });
    if (this.quieto) { Object.assign(this.S, this.estado(n + 1)); this.andando = false; this.mostrarPausa(false); this.alPintar(); return; }
    this.espera = 0;
    this.seguir();
  }
  /** Parte de donde estén los controles ahora, aunque el lector los haya movido. */
  seguir() {
    const meta = this.estado(this.n + 1);
    this.de = Object.fromEntries(Object.keys(meta).map((k) => [k, this.S[k]]));
    this.meta = meta;
    const mueve = Object.keys(meta).some((k) => Math.abs(this.de[k] - meta[k]) > 1e-6);
    this.dur = mueve ? Math.max(2.6, 0.75 * lectura(this.guion.cuadros[this.n].texto)) : 0;
    this.andando = true; this.t = 0; this.antes = null;
    this.mostrarPausa(false);
    cancelAnimationFrame(this.cuadro);
    this.cuadro = requestAnimationFrame((x) => this.latir(x));
    this.alPintar();
  }
  latir(ahora) {
    if (!this.andando) return;
    const dt = Math.min(0.1, (ahora - (this.antes ?? ahora)) / 1000);
    this.antes = ahora; this.t += dt; this.espera += dt;
    const u = this.dur ? suave(Math.min(1, this.t / this.dur)) : 1;
    for (const k in this.meta) this.S[k] = u === 1 ? this.meta[k] : this.de[k] + u * (this.meta[k] - this.de[k]);
    this.alPintar();
    if (this.t >= this.dur + 0.8 && this.espera >= lectura(this.guion.cuadros[this.n].texto)) {
      if (this.n + 1 < this.guion.cuadros.length) { this.ir(this.n + 1); return; }
      this.pausar(false); this.fin = true; this.$('[data-a=play]').textContent = 'Ver de nuevo';
      return;
    }
    this.cuadro = requestAnimationFrame((x) => this.latir(x));
  }
  mostrarPausa(si) {
    this.$('.guia-nota').hidden = !si;
    const b = this.$('[data-a=play]');
    b.textContent = this.andando ? 'Pausar' : this.quieto ? 'Animar' : 'Seguir';
    this.fin = false;
  }
  pausar(nota = true) { this.andando = false; cancelAnimationFrame(this.cuadro); this.mostrarPausa(nota); }
  /** El lector movió algo. */
  interrumpir() { if (this.andando) this.pausar(); }
  cerrar(callado = false) {
    if (!this.abierta) return;
    const conFoco = this.el.contains(document.activeElement);
    this.andando = false; cancelAnimationFrame(this.cuadro);
    this.el.hidden = true;
    if (conFoco) this.boton?.focus({ preventScroll: true });
    if (!callado) this.alCerrar();
  }
}
