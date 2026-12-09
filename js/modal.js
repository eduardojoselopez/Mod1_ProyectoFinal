// Gestión accesible de diálogos: foco inicial, focus trap, Esc, retorno de foco, inert.
const FOCUSABLES = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
let activo = null;

function marcarInert(dialogo) {
  const inertados = [];
  let nodo = dialogo;
  while (nodo && nodo !== document.body) {
    const padre = nodo.parentElement;
    if (!padre) break;
    for (const hermano of padre.children) {
      if (hermano !== nodo && !hermano.hasAttribute('inert') && !['SCRIPT', 'NOSCRIPT'].includes(hermano.tagName) && hermano.id !== 'anuncios') {
        hermano.setAttribute('inert', '');
        inertados.push(hermano);
      }
    }
    nodo = padre;
  }
  return inertados;
}

function alTeclear(e) {
  if (!activo) return;
  if (e.key === 'Escape') { e.preventDefault(); cerrar(); return; }
  if (e.key !== 'Tab') return;
  const items = [...activo.dialogo.querySelectorAll(FOCUSABLES)].filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (!items.length) { e.preventDefault(); return; }
  const primero = items[0], ultimo = items[items.length - 1];
  if (!activo.dialogo.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
  else if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
  else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
}

/**
 * @param {{dialogo:HTMLElement, titulo?:HTMLElement, trigger?:HTMLElement, alCerrar?:Function}} o
 */
export function abrir({ dialogo, titulo, trigger, alCerrar }) {
  if (activo) cerrar({ restaurarFoco: false });
  activo = { dialogo, trigger: trigger ?? document.activeElement, alCerrar, inertados: marcarInert(dialogo) };
  document.addEventListener('keydown', alTeclear);
  const destino = titulo ?? dialogo.querySelector('[tabindex="-1"]') ?? dialogo;
  if (!destino.hasAttribute('tabindex')) destino.setAttribute('tabindex', '-1');
  destino.focus();
}

export function cerrar({ restaurarFoco = true } = {}) {
  if (!activo) return;
  const { inertados, trigger, alCerrar } = activo;
  activo = null;
  document.removeEventListener('keydown', alTeclear);
  inertados.forEach((el) => el.removeAttribute('inert'));
  if (alCerrar) alCerrar();
  if (restaurarFoco && trigger && document.contains(trigger)) trigger.focus();
}

export const hayModalAbierto = () => activo !== null;
export const dialogoActivo = () => activo?.dialogo ?? null;
