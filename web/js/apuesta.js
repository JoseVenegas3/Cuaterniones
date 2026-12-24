/** Pregunta para responder antes de mirar. opciones: [texto, pista] o [texto] si es la correcta. */
export function apuesta(caja, { pregunta, opciones, explica }) {
  caja.className = 'mision';
  caja.innerHTML = `<p>${pregunta}</p><div class="opciones">${opciones.map(([t]) => `<button type="button">${t}</button>`).join('')}</div><p class="estado" role="status"></p>`;
  const estado = caja.querySelector('.estado');
  caja.querySelectorAll('button').forEach((b, i) => {
    b.onclick = () => {
      if (caja.classList.contains('lista')) return;
      const pista = opciones[i][1];
      b.classList.add(pista ? 'mal' : 'bien');
      if (!pista) caja.classList.add('lista');
      estado.textContent = pista ?? `Correcto. ${explica}`;
    };
  });
}
export async function copiar(boton, codigo) {
  const antes = boton.dataset.texto ??= boton.textContent;
  try { await navigator.clipboard.writeText(codigo.textContent); boton.textContent = 'Copiado'; }
  catch { getSelection().selectAllChildren(codigo); boton.textContent = 'Seleccionado: usa Ctrl+C'; }
  setTimeout(() => { boton.textContent = antes; }, 1800);
}
