// Escenas de las lecciones 7 a 9: deducir la actitud con sensores que se equivocan.
import { desdeEjeAngulo, matrizActitud, matvec, transpuesta, unitario } from './nucleo/cuaternion.js';
import { errorTipico, familia, filtroUnEje, giroSumando, mezclar, nube, ruidoNube, UN_EJE } from './nucleo/ideas.js';
import { enPlano } from './nucleo/rayo.js';
import { COLOR, T } from './escena3d.js';
import { GRADO, num } from './formato.js';

const VIOLETA = 0x7a3fa8, LILA = 0xc9b3dc;
const acotar = (x, a, b) => Math.max(a, Math.min(b, x));
const tramo = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

export function escenasEstimacion({ S, visor, grupo, asa, escribir }) {
  // ---- Una y dos direcciones ----------------------------------------------------
  const sol = unitario([0.75, -0.35, 0.55]), real = desdeEjeAngulo([0.3, 1, 0.4], 50 * GRADO), RESPUESTA = 215;
  const campo = unitario([-0.55, -0.35, 0.8]);
  function vectores(conCampo) {
    const g = grupo(), cuerpo = new T.Group(); g.add(cuerpo);
    visor.satelite(cuerpo).scale.setScalar(0.85); visor.triada(cuerpo, 1.25, true, '′', 0.016);
    visor.flecha(g, COLOR.w, 0.035).apuntar(sol.map((x) => 2.1 * x)); visor.rotulo(g, 'Sol', sol.map((x) => 2.35 * x), 'r');
    const L = 1.9, girar = (v, a) => matvec(transpuesta(matrizActitud(desdeEjeAngulo(sol, a * GRADO))), v);
    let medida, rot;
    if (conCampo) {
      visor.flecha(g, LILA, 0.045).apuntar(campo.map((x) => L * x));
      visor.linea(g, LILA, 1.5).poner(tramo(96, (t) => girar(campo, 360 * t).map((x) => L * x)));
      medida = visor.flecha(g, VIOLETA, 0.028); rot = visor.rotulo(g, 'campo', [0, 0, 0], 'violeta');
      // La punta recorre un círculo en torno al Sol: se busca el giro que la deja más cerca del puntero.
      const h = sol.reduce((s, x, i) => s + x * campo[i], 0), centro = sol.map((x) => L * h * x);
      const u = unitario(campo.map((x, i) => x - h * sol[i])), v = girar(u, 90);
      asa(g, () => girar(campo, S.giroSol - RESPUESTA).map((x) => L * x), (r) => {
        const p = enPlano(r, sol, centro); if (!p) return null;
        const d = p.map((x, i) => x - centro[i]), en = (w) => d.reduce((s, x, i) => s + x * w[i], 0);
        return { giroSol: (Math.round(Math.atan2(en(v), en(u)) / GRADO) + RESPUESTA + 360) % 360 };
      });
    }
    return {
      g, camara: [3.2, -5.6, 3.4],
      pintar() {
        const q = familia(real, sol, S.giroSol - RESPUESTA);
        cuerpo.quaternion.set(...q);
        const b = matvec(matrizActitud(q), sol), lee = `[${b.map((x) => num(x, 2)).join('&ensp;')}]`;
        if (!conCampo) escribir(`Sol en ejes del cuerpo: ${lee}`, `giro de ${num(S.giroSol, 0)}° en torno al Sol: la lectura no cambia`);
        else {
          const m = girar(campo, S.giroSol - RESPUESTA);
          medida.apuntar(m.map((x) => L * x)); rot.pos = m.map((x) => (L + 0.42) * x);
          const d = Math.acos(acotar(m.reduce((s, x, i) => s + x * campo[i], 0), -1, 1)) / GRADO;
          escribir(`diferencia con el Sol: 0°&emsp;con el campo: <span class="violeta">${num(d, 0)}°</span>`, 'la actitud correcta explica las dos lecturas');
        }
        visor.describir(`Satélite girado ${num(S.giroSol, 0)} grados en torno a la dirección del Sol`);
      },
    };
  }

  // ---- Nube de actitudes ----------------------------------------------------------
  function escenaNube() {
    const g = grupo(), q = [0, 0, 0, 1], SIGMA = 2, R = 1.7;
    visor.satelite(g).scale.setScalar(0.8); visor.triada(g, 1.55, true, '′', 0.01);
    const r1 = unitario([0.8, -0.6, 0.25]), u = unitario([0.35, 0.8, 0.68]);
    const h = r1.reduce((s, x, i) => s + x * u[i], 0), r1p = unitario(u.map((x, i) => x - h * r1[i]));
    const n = [r1[1] * r1p[2] - r1[2] * r1p[1], r1[2] * r1p[0] - r1[0] * r1p[2], r1[0] * r1p[1] - r1[1] * r1p[0]];
    const segundo = () => r1.map((x, i) => Math.cos(S.sep * GRADO) * x + Math.sin(S.sep * GRADO) * r1p[i]);
    visor.flecha(g, COLOR.w, 0.03).apuntar(r1.map((x) => 2.05 * x)); visor.rotulo(g, 'Sol', r1.map((x) => 2.3 * x), 'r');
    const f = visor.flecha(g, VIOLETA, 0.03), rot = visor.rotulo(g, 'campo', [0, 0, 0], 'violeta');
    const puntos = [COLOR.x, COLOR.y, COLOR.z].map((c) => ruidoNube.map(() => visor.bola(g, c, 0.028)));
    asa(g, () => segundo().map((x) => 2.05 * x), (r) => {
      const p = enPlano(r, n); if (!p) return null;
      const en = (w) => p.reduce((s, x, i) => s + x * w[i], 0), a = Math.atan2(en(r1p), en(r1)) / GRADO;
      return { sep: Math.round(a < -90 ? 175 : acotar(a, 5, 175)) };
    });
    return {
      g, camara: [5.4, -5.4, 3.7],
      pintar() {
        const r2 = segundo(), qs = nube(q, r1, r2, SIGMA, ruidoNube), e = errorTipico(q, r1, r2, SIGMA, qs);
        f.apuntar(r2.map((x) => 2.05 * x)); rot.pos = r2.map((x) => 2.32 * x);
        qs.forEach((qi, k) => matrizActitud(qi).forEach((fila, i) => puntos[i][k].position.set(...fila.map((x) => R * x)))); // fila i = eje i del cuerpo, en ejes inerciales
        escribir(`error típico: ${num(e.muestra, 1)}°`, `la teoría predice ${num(e.teoria, 1)}°, con 2° de ruido en cada sensor`);
        visor.describir(`Tres nubes de puntos con los vectores a ${num(S.sep, 0)} grados: error típico de ${num(e.muestra, 1)} grados`);
      },
    };
  }

  // ---- Mezcla de dos opiniones --------------------------------------------------------
  function escenaMezcla() {
    const g = grupo(), KX = 0.27, Y0 = -0.95, ALTO = 2.5; // unidades de escena por grado
    visor.linea(g, COLOR.gris, 1.5).poner([[-2.2, Y0, 0], [2.2, Y0, 0]]);
    for (let v = -6; v <= 6; v += 2) { visor.linea(g, COLOR.gris, 1.5).poner([[v * KX, Y0, 0], [v * KX, Y0 - 0.06, 0]]); visor.rotulo(g, `${v < 0 ? '−' : ''}${Math.abs(v)}°`, [v * KX, Y0 - 0.2, 0], 'marca'); }
    const curva = (c, grosor) => ({ l: visor.linea(g, c, grosor), eje: visor.linea(g, c, 1.5, 0.6) });
    const p = curva(COLOR.z, 3), m = curva(COLOR.x, 3), r = curva(COLOR.y, 5);
    const rp = visor.rotulo(g, 'predicción', [0, 0, 0], 'k'), rm = visor.rotulo(g, 'medida', [0, 0, 0], 'i'), rr = visor.rotulo(g, 'mezcla', [0, 0, 0], 'j');
    const bola = visor.bola(g, COLOR.x, 0.055);
    const y = (x, mu, s) => Y0 + (ALTO * 0.3 / s) * Math.exp(-0.5 * ((x - mu) / s) ** 2);
    const poner = (k, mu, s) => { k.l.poner(tramo(160, (t) => { const x = acotar(mu + 3.6 * s * (2 * t - 1), -8, 8); return [x * KX, y(x, mu, s), 0]; })); k.eje.poner([[mu * KX, Y0, 0], [mu * KX, y(mu, mu, s), 0]]); };
    asa(g, () => [S.medida * KX, Y0, 0], (ra) => { const q = enPlano(ra, [0, 0, 1]); return q && { medida: Math.round(10 * acotar(q[0] / KX, -6, 6)) / 10 }; });
    return {
      g, camara: [0, 0, 7.2], plana: true,
      pintar() {
        const f = mezclar(0, S.sigP, S.medida, S.sigM);
        poner(p, 0, S.sigP); poner(m, S.medida, S.sigM); poner(r, f.x, f.s);
        const lado = S.medida < 0 ? -1 : 1;
        // Los nombres van al costado de afuera de cada curva; la mezcla, sobre su punta.
        rp.pos = [-lado * (1.1 * S.sigP * KX + 0.42), y(1.1 * S.sigP, 0, S.sigP), 0];
        rm.pos = [S.medida * KX + lado * (1.1 * S.sigM * KX + 0.32), y(1.1 * S.sigM, 0, S.sigM), 0];
        rr.pos = [f.x * KX, y(f.x, f.x, f.s) + 0.14, 0];
        bola.position.set(S.medida * KX, Y0, 0);
        escribir(`<i>K</i> = ${num(f.K, 2)}&emsp;<span class="j">mezcla: ${num(f.x, 2)}° ± ${num(f.s, 2)}°</span>`, `predicción 0° ± ${num(S.sigP, 1)}°, medida ${num(S.medida, 1)}° ± ${num(S.sigM, 1)}°`);
        visor.describir(`Dos curvas de probabilidad y su mezcla, con ganancia ${num(f.K, 2)}`);
      },
    };
  }

  // ---- Filtro de un eje en el tiempo -----------------------------------------------------
  function escenaFiltro() {
    const g = grupo(), X = (t) => -1.85 + (3.9 * t) / UN_EJE.T, KY = 0.28, C = 0.02, y = (e) => C + KY * acotar(e, -4, 4);
    for (const v of [-4, -2, 0, 2, 4]) { visor.linea(g, v ? COLOR.claro : COLOR.gris, 1.5).poner([[X(0), y(v), 0], [X(UN_EJE.T), y(v), 0]]); visor.rotulo(g, `${v < 0 ? '−' : ''}${Math.abs(v)}°`, [X(0) - 0.17, y(v), 0], 'marca'); }
    for (const v of [30, 60, 90, 120]) visor.rotulo(g, `${v} s`, [X(v), y(-4) - 0.15, 0], 'marca');
    for (const v of [-1.5, 1.5]) visor.linea(g, COLOR.w, 1.5).poner([[X(60), y(v), 0], [X(120), y(v), 0]]);
    visor.rotulo(g, 'límite ±1,5°', [X(80), y(2.45), 0], 'r marca');
    const relleno = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: COLOR.z, transparent: true, opacity: 0.15, side: T.DoubleSide, depthWrite: false }));
    relleno.position.z = -0.02; relleno.frustumCulled = false; g.add(relleno);
    const arriba = visor.linea(g, COLOR.z, 2), abajo = visor.linea(g, COLOR.z, 2), error = visor.linea(g, COLOR.x, 3), ahora = visor.linea(g, COLOR.tinta, 1.5);
    const medidas = Array.from({ length: 60 }, () => visor.bola(g, COLOR.tinta, 0.03));
    let previo, F;
    asa(g, () => [X(S.reloj), y(-4), 0], (r) => { const q = enPlano(r, [0, 0, 1]); return q && { reloj: Math.round(acotar(((q[0] + 1.85) * UN_EJE.T) / 3.9, 0, UN_EJE.T)) }; });
    return {
      g, camara: [0, 0, 7.2], plana: true,
      pintar() {
        const cada = Math.round(S.cada);
        if (cada !== previo) { F = filtroUnEje(cada); previo = cada; }
        const v = F.filas.filter((f) => f.t <= S.reloj), u = v.at(-1), vertices = [];
        arriba.poner(v.map((f) => [X(f.t), y(3 * f.sigma), 0])); abajo.poner(v.map((f) => [X(f.t), y(-3 * f.sigma), 0]));
        error.poner(v.map((f) => [X(f.t), y(f.error), 0.02]));
        for (let i = 1; i < v.length; i++) {
          const [a, b] = [v[i - 1], v[i]], P = (f, s) => [X(f.t), y(3 * s * f.sigma), 0];
          vertices.push(...P(a, -1), ...P(b, -1), ...P(b, 1), ...P(a, -1), ...P(b, 1), ...P(a, 1));
        }
        relleno.geometry.dispose(); relleno.geometry = new T.BufferGeometry();
        relleno.geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3)); relleno.visible = vertices.length > 0;
        ahora.poner([[X(S.reloj), y(-4), 0], [X(S.reloj), y(4), 0]]);
        medidas.forEach((b, i) => { const m = F.medidas[i]; b.visible = !!m && m.t <= S.reloj; if (m) b.position.set(X(m.t), y(m.valor), 0.04); });
        escribir(`<span class="i">error ${num(u.error, 2)}°</span>&emsp;<span class="k">±3σ = ${num(3 * u.sigma, 2)}°</span>`, `sesgo real ${num(UN_EJE.sesgo, 2)} °/s; el filtro cree que es ${num(u.sesgo, 2)} °/s`);
        visor.describir(`Error de un filtro de Kalman que mide cada ${cada} segundos, hasta los ${num(S.reloj, 0)} segundos`);
      },
    };
  }

  // ---- Sumar contra multiplicar ---------------------------------------------------------------
  function escenaSumar() {
    const g = grupo(), R = 1.35, ang0 = -25 * GRADO, cx = -0.45, cy = -0.1, en = (a, r = R) => [cx + r * Math.cos(a), cy + r * Math.sin(a), 0];
    visor.linea(g, COLOR.tinta, 2).poner(tramo(120, (t) => en(2 * Math.PI * t)));
    visor.linea(g, COLOR.claro, 1.5).poner([[cx, cy, 0], en(ang0)]);
    const arco = visor.linea(g, COLOR.y, 5), tangente = visor.linea(g, COLOR.x, 3.5), vuelve = visor.linea(g, COLOR.x, 2, 0.5);
    visor.bola(g, COLOR.w, 0.06).position.set(...en(ang0)); visor.rotulo(g, 'q̂', en(ang0, R - 0.2), 'r');
    const bien = visor.bola(g, COLOR.y, 0.065), suma = visor.bola(g, COLOR.x, 0.055), corta = visor.bola(g, COLOR.x, 0.055);
    const rb = visor.rotulo(g, 'multiplicar', [0, 0, 0], 'j'), rs = visor.rotulo(g, 'sumar', [0, 0, 0], 'i');
    asa(g, () => en(ang0 + (S.corr / 2) * GRADO), (r) => {
      const p = enPlano(r, [0, 0, 1]); if (!p) return null;
      let a = (Math.atan2(p[1] - cy, p[0] - cx) - ang0) / GRADO; if (a < -135) a += 360;
      return { corr: Math.round(acotar(2 * a, 0, 180)) };
    });
    return {
      g, camara: [0, 0, 7.2], plana: true,
      pintar() {
        // En la hiperesfera se avanza la mitad del giro: δ/2.
        const m = (S.corr / 2) * GRADO, real = giroSumando(S.corr), a = ang0 + (real / 2) * GRADO, norma = Math.hypot(1, m);
        arco.poner(S.corr > 0 ? tramo(60, (t) => en(ang0 + m * t)) : []);
        const fin = en(a, R * norma);
        tangente.poner(S.corr > 0 ? [en(ang0), fin] : []); vuelve.poner(S.corr > 0 ? [fin, en(a)] : []);
        bien.position.set(...en(ang0 + m)); suma.position.set(...fin); corta.position.set(...en(a));
        const lejos = S.corr > 40;
        rb.pos = en(ang0 + m + 0.12, R - 0.42); rs.pos = [fin[0] + 0.32, fin[1] + 0.08, 0]; rb.visible = rs.visible = lejos;
        escribir(`multiplicar gira <span class="j">${num(S.corr, 0)}°</span>&emsp;sumar y normalizar, <span class="i">${num(real, 1)}°</span>`, `error del atajo: ${num(S.corr - real, 2)}°; la suma tenía norma ${num(norma, 3)}`);
        visor.describir(`Corrección de ${num(S.corr, 0)} grados aplicada sumando y multiplicando`);
      },
    };
  }
  return { unvector: vectores(false), dosvectores: vectores(true), nube: escenaNube(), mezcla: escenaMezcla(), filtro: escenaFiltro(), sumar: escenaSumar() };
}
