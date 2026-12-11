// Única capa que conoce el origen de los datos (RNF-009).
// En la v2 basta con cambiar estas URLs por '/api/viveros' y '/api/plantas'.
const URL_VIVEROS = 'data/viveros.json';
const URL_PLANTAS = 'data/plantas.json';
const URL_SUCURSALES = 'data/sucursales.json';

export const CATEGORIAS = ['Interior', 'Exterior', 'Suculentas', 'Aromáticas', 'Frutales'];
const RE_VIVERO = /^VIV-\d{3}$/;

async function pedirJSON(url) {
  const resp = await fetch(url, { cache: 'no-cache' });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} al pedir ${url}`);
  const datos = await resp.json();
  if (!Array.isArray(datos)) throw new Error(`${url} no contiene un arreglo`);
  return datos;
}

const esTexto = (v) => typeof v === 'string' && v.trim() !== '';

export function validarVivero(v) {
  return !!v && typeof v === 'object' && RE_VIVERO.test(v.vivero_id ?? '') && esTexto(v.nombre) &&
    esTexto(v.zona) && esTexto(v.telefono) && typeof v.activo === 'boolean';
}

/** Valida una planta contra el contrato (7.2-B). Devuelve el motivo del descarte o null. */
export function motivoInvalida(p, idsViveros) {
  if (!p || typeof p !== 'object') return 'registro no es un objeto';
  if (!esTexto(p.planta_id)) return 'planta_id ausente';
  if (!esTexto(p.vivero_id) || !idsViveros.has(p.vivero_id)) return 'vivero_id inexistente o inactivo (RN-001)';
  if (!esTexto(p.nombre_comun)) return 'nombre_comun ausente';
  if (!CATEGORIAS.includes(p.categoria)) return 'categoría inválida';
  if (typeof p.precio !== 'number' || !Number.isFinite(p.precio) || p.precio <= 0) return 'precio inválido (RN-002)';
  if (!Number.isInteger(p.stock) || p.stock < 0) return 'stock inválido';
  if (!esTexto(p.luz) || !esTexto(p.riego)) return 'luz/riego ausentes';
  return null;
}

/** Fusiona base + locales (gana el ID base, RN-008) y valida todo con las mismas reglas. */
export function construirCatalogo(viverosCrudos, plantasBase, plantasCustom = []) {
  const viveros = viverosCrudos.filter(validarVivero);
  const activos = new Set(viveros.filter((v) => v.activo).map((v) => v.vivero_id));
  const descartes = [];
  const vistos = new Set();
  const plantas = [];
  const candidatas = [...plantasBase, ...(Array.isArray(plantasCustom) ? plantasCustom : [])];
  for (const p of candidatas) {
    const motivo = motivoInvalida(p, activos);
    if (motivo) { descartes.push({ id: p?.planta_id, motivo }); continue; }
    if (vistos.has(p.planta_id)) { descartes.push({ id: p.planta_id, motivo: 'ID duplicado' }); continue; }
    vistos.add(p.planta_id);
    plantas.push(p);
  }
  if (descartes.length) console.warn('[api] Registros descartados:', descartes);
  return { viveros, plantas, descartes };
}

export async function cargarDatosBase() {
  const [viveros, plantas] = await Promise.all([pedirJSON(URL_VIVEROS), pedirJSON(URL_PLANTAS)]);
  return { viveros, plantas };
}

const esCoord = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;

/** Sucursales (mapa). Es información secundaria: si falla no rompe el catálogo. */
export async function cargarSucursales() {
  try {
    const datos = await pedirJSON(URL_SUCURSALES);
    return datos.filter((s) => s && esTexto(s.sucursal_id) && esTexto(s.nombre) && esTexto(s.direccion) &&
      esCoord(s.lat, -90, 90) && esCoord(s.lng, -180, 180));
  } catch (err) {
    console.error('[api] No se pudieron cargar las sucursales:', err);
    return [];
  }
}
