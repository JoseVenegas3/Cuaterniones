export const num = (x, d = 3) => {
  const r = Math.abs(x) < 0.5 * 10 ** -d ? 0 : x;
  return r.toFixed(d).replace('-', '−').replace('.', ',');
};
export const sig = (x) => {
  if (x === 0 || !Number.isFinite(x)) return '0';
  const a = Math.abs(x);
  if (a >= 0.001 && a < 10000) return num(x, a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.1 ? 3 : 4);
  const e = Math.floor(Math.log10(a));
  const sup = String(e).replace(/[-\d]/g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]);
  return `${num(x / 10 ** e, 2)}·10${sup}`;
};
/** Para las marcas de los ejes: sin ceros sobrantes. */
export const corto = (x) => (x !== 0 && Math.abs(x) < 1e-3 ? sig(x) : String(Number(x.toPrecision(6))).replace('-', '−').replace('.', ','));
export const vec = (v, d = 3) => `[${v.map((x) => num(x, d)).join('  ')}]`;
/** w + xi + yj + zk con cada componente en su color. */
export function cuaternionHTML([x, y, z, w], d = 3) {
  const t = (v, u, c) => ` ${v < -0.5 * 10 ** -d ? '−' : '+'} <span class="${c}">${num(Math.abs(v), d)}<i>${u}</i></span>`;
  return `<span class="r">${num(w, d)}</span>${t(x, 'i', 'i')}${t(y, 'j', 'j')}${t(z, 'k', 'k')}`;
}
export const GRADO = Math.PI / 180;
