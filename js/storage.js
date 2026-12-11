// Lectura/escritura segura de localStorage (ERR-02, ERR-03)
export const CLAVES = {
  carrito: 'bm_carrito_v1',
  stock: 'bm_stock_demo_v1',
  custom: 'bm_plantas_custom_v1',
  reserva: 'bm_reserva_ultima_v1',
  pedidos: 'bm_pedidos_v1',
  directorio: 'bm_directorio_v1',
};

export function leer(clave, porDefecto) {
  try {
    const crudo = localStorage.getItem(clave);
    if (crudo === null) return porDefecto;
    return JSON.parse(crudo);
  } catch (err) {
    console.error(`[storage] Clave "${clave}" corrupta o inaccesible.`, err);
    if (clave === CLAVES.carrito) {
      try { localStorage.removeItem(clave); } catch { /* sin acceso */ }
    }
    return porDefecto;
  }
}

/** @returns {{ok:boolean, error?:string}} */
export function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return { ok: true };
  } catch (err) {
    const cuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
    console.error(`[storage] No se pudo guardar "${clave}".`, err);
    return { ok: false, error: cuota ? 'cuota' : 'inaccesible' };
  }
}

export function borrar(clave) {
  try { localStorage.removeItem(clave); } catch { /* ignorar */ }
}
