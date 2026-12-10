// Funciones puras de búsqueda y filtrado (RN-006)
import { estadoStock } from './api.js';
export function normalizar(texto) {
  return String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/**
 * @param {object[]} plantas
 * @param {{texto?:string, viveroId?:string, categoria?:string, soloStock?:boolean, region?:string, estado?:string}} f
 * @param {Map<string,object>} viverosPorId
 */
export function filtrar(plantas, f, viverosPorId) {
  const q = normalizar(f.texto);
  return plantas.filter((p) => {
    if (f.viveroId && p.vivero_id !== f.viveroId) return false;
    if (f.categoria && p.categoria !== f.categoria) return false;
    if (f.soloStock && p.stock <= 0) return false;
    if (f.estado && estadoStock(p.stock) !== f.estado) return false;
    const vivero = viverosPorId.get(p.vivero_id);
    if (f.region && vivero?.region !== f.region) return false;
    if (!q) return true;
    const pajar = normalizar(`${p.nombre_comun} ${p.nombre_cientifico ?? ''} ${vivero ? vivero.nombre : ''} ${p.categoriaNombre ?? ''} ${f.codigo ? p.codigo : ''}`);
    return pajar.includes(q);
  });
}

export function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
