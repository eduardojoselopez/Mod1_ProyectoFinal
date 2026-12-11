// Lógica pura del carrito. Los importes se calculan en centavos enteros (RN-005).
import { aceptaReservas } from './directorio.js';
export const aCentavos = (precio) => Math.round(precio * 100);
export const formatear = (cent) => `Bs. ${(cent / 100).toFixed(2)}`;

/** @returns {{items:object[], resultado:'ok'|'tope'|'agotado'}} */
export function agregar(items, planta) {
  if (planta.stock <= 0) return { items, resultado: 'agotado' };
  const i = items.findIndex((it) => it.planta_id === planta.planta_id);
  if (i === -1) {
    return { items: [...items, { planta_id: planta.planta_id, vivero_id: planta.vivero_id, cantidad: 1 }], resultado: 'ok' };
  }
  if (items[i].cantidad >= planta.stock) return { items, resultado: 'tope' };
  const copia = items.map((it, k) => (k === i ? { ...it, cantidad: it.cantidad + 1 } : it));
  return { items: copia, resultado: 'ok' };
}

export const incrementar = agregar;

export function decrementar(items, plantaId) {
  return items.flatMap((it) => {
    if (it.planta_id !== plantaId) return [it];
    return it.cantidad - 1 <= 0 ? [] : [{ ...it, cantidad: it.cantidad - 1 }]; // ERR-06
  });
}

export const eliminar = (items, plantaId) => items.filter((it) => it.planta_id !== plantaId);
export const unidades = (items) => items.reduce((s, it) => s + it.cantidad, 0);

/** Precios siempre desde el catálogo vigente, nunca desde el almacenamiento. */
export function calcularTotales(items, plantasPorId, viverosPorId) {
  const grupos = new Map();
  for (const it of items) {
    const p = plantasPorId.get(it.planta_id);
    if (!p) continue;
    const linea = { planta: p, cantidad: it.cantidad, precioCent: aCentavos(p.precio), subtotalCent: aCentavos(p.precio) * it.cantidad };
    if (!grupos.has(p.vivero_id)) grupos.set(p.vivero_id, { vivero: viverosPorId.get(p.vivero_id), lineas: [], subtotalCent: 0 });
    const g = grupos.get(p.vivero_id);
    g.lineas.push(linea);
    g.subtotalCent += linea.subtotalCent;
  }
  const lista = [...grupos.values()];
  return { grupos: lista, totalCent: lista.reduce((s, g) => s + g.subtotalCent, 0) };
}

/** RN-009: quita plantas inexistentes y ajusta cantidades al stock vigente. */
export function reconciliar(items, plantasPorId, viverosPorId) {
  const avisos = [];
  const salida = [];
  for (const it of Array.isArray(items) ? items : []) {
    const cantidad = Number.isInteger(it?.cantidad) ? it.cantidad : 0;
    const p = plantasPorId.get(it?.planta_id);
    if (!p) { avisos.push(`Se quitó del carrito un producto que ya no está disponible (${it?.planta_id ?? 'desconocido'}).`); continue; }
    if (cantidad <= 0) continue;
    if (viverosPorId && !aceptaReservas(viverosPorId.get(p.vivero_id))) {
      salida.push({ planta_id: p.planta_id, vivero_id: p.vivero_id, cantidad });
      continue;
    }
    if (p.stock <= 0) { avisos.push(`"${p.nombre_comun}" se agotó y se quitó del carrito.`); continue; }
    if (cantidad > p.stock) {
      avisos.push(`La cantidad de "${p.nombre_comun}" se ajustó a ${p.stock} por cambio de stock.`);
      salida.push({ planta_id: p.planta_id, vivero_id: p.vivero_id, cantidad: p.stock });
    } else {
      salida.push({ planta_id: p.planta_id, vivero_id: p.vivero_id, cantidad });
    }
  }
  return { items: salida, avisos };
}

/** Estructura persistida (7.2-C): solo IDs y cantidades. */
export const serializar = (items) => ({ version: 1, actualizado_en: new Date().toISOString(), items });
