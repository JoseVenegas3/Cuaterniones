// La Tierra, la órbita, la sombra y el satélite (muy agrandado), en ejes inerciales.
import { matrizActitud, matvec, norma, transpuesta } from './nucleo/cuaternion.js';
import { entorno } from './nucleo/mision.js';
import { COLOR, T } from './escena3d.js';

export class EscenaOrbita extends T.Group {
  constructor(visor, sitioGrados, radioTierra) {
    super(); this.visor = visor; this.Re = radioTierra; visor.escena.add(this);
    this.tierra = new T.Group(); this.add(this.tierra);
    const textura = new T.TextureLoader().load('vendor/tierra.png', () => visor.pedir());
    textura.colorSpace = T.SRGBColorSpace;
    const globo = new T.Mesh(new T.SphereGeometry(1, 96, 64), new T.MeshStandardMaterial({ map: textura, roughness: 1 }));
    globo.rotation.x = Math.PI / 2; this.tierra.add(globo); // el polo de la esfera pasa de y a z
    const [la, lo] = sitioGrados.map((x) => (x * Math.PI) / 180);
    const sitio = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
    visor.bola(this.tierra, COLOR.x, 0.018).position.set(...sitio);
    visor.rotulo(this.tierra, 'Santiago', sitio.map((x) => 1.13 * x));
    visor.linea(this, COLOR.gris, 1.5).poner([[0, 0, -1.25], [0, 0, 1.25]]);
    this.anillo = visor.linea(this, COLOR.gris, 1.5); this.estela = visor.linea(this, COLOR.w, 3.5); this.rayo = visor.linea(this, COLOR.z, 3);
    this.sombra = new T.Mesh(new T.CylinderGeometry(1, 1, 1.6, 64, 1, true), new T.MeshBasicMaterial({ color: COLOR.tinta, transparent: true, opacity: 0.09, side: T.DoubleSide, depthWrite: false }));
    this.add(this.sombra);
    this.sol = visor.flecha(this, COLOR.w, 0.014); this.rSol = visor.rotulo(this, 'Sol', [0, 0, 0], 'r');
    this.satelite = new T.Group(); this.satelite.scale.setScalar(0.11); this.add(this.satelite); visor.satelite(this.satelite);
  }
  /** Mira desde el lado iluminado, un poco por delante del punto de la órbita en t. */
  encuadrar(t, M) {
    const e = entorno(t, M), d = [0, 1, 2].map((i) => e.rhat[i] + 0.5 * M.sol[i] + 0.55 * e.normal[i]), n = norma(d);
    this.visor.mirar(d.map((x) => (5 * x) / n));
  }
  poner(t, q, M, camara) {
    const lugar = (tt) => entorno(tt, M).rhat.map((x) => (x * M.r) / this.Re), p = lugar(t), T0 = (2 * Math.PI) / M.n, s = M.sol, puntos = [];
    this.tierra.rotation.z = entorno(t, M).tierra;
    this.anillo.poner(Array.from({ length: 181 }, (_, i) => lugar(t + (i / 180) * T0)));
    for (let k = Math.max(0, t - 1500); k <= t; k += 30) puntos.push(lugar(k));
    puntos.push(p); this.estela.poner(puntos);
    this.satelite.position.set(...p); this.satelite.quaternion.set(...q);
    this.sol.apuntar(s.map((x) => 1.42 * x)); this.rSol.pos = s.map((x) => 1.52 * x);
    this.sombra.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...s)); this.sombra.position.set(...s.map((x) => -0.8 * x));
    // Hacia dónde mira la cámara, hasta tocar la superficie.
    const z = matvec(transpuesta(matrizActitud(q)), [0, 0, 1]), b = p[0] * z[0] + p[1] * z[1] + p[2] * z[2], disc = b * b - (p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - 1);
    this.rayo.poner(camara ? [p, p.map((x, i) => x + z[i] * (disc > 0 && b < 0 ? -b - Math.sqrt(disc) : 0.5))] : []);
    this.visor.iluminar(s, 3.2, 1.1);
  }
}
