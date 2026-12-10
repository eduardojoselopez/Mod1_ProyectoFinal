// Única capa que conoce el origen de los datos (RNF-009).
// En la v2 basta con cambiar estas URLs por '/api/viveros' y '/api/plantas'.
const URL_VIVEROS = 'data/viveros.json';
const URL_PLANTAS = 'data/plantas.json';

const CATEGORIAS_PLANTAS = ['Interior', 'Exterior', 'Suculentas', 'Aromáticas', 'Frutales'];
export const CATEGORIAS = [...CATEGORIAS_PLANTAS, 'Adornos', 'Macetas', 'Herramientas', 'Fertilizantes', 'Sustratos'];
export const esPlanta = (categoria) => CATEGORIAS_PLANTAS.includes(categoria);
export const estadoStock = (stock) => stock === 0 ? 'agotado' : stock <= 4 ? 'bajo' : 'disponible';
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
    esTexto(v.municipio) && esTexto(v.direccion) && esTexto(v.region) && typeof v.activo === 'boolean';
}

/** Valida una planta contra el contrato (7.2-B). Devuelve el motivo del descarte o null. */
export function motivoInvalida(p, idsViveros) {
  if (!p || typeof p !== 'object') return 'registro no es un objeto';
  if (!esTexto(p.planta_id)) return 'planta_id ausente';
  if (!esTexto(p.vivero_id) || !idsViveros.has(p.vivero_id)) return 'vivero_id inexistente o inactivo (RN-001)';
  if (!esTexto(p.nombre_comun)) return 'nombre_comun ausente';
  if (!CATEGORIAS.includes(p.categoria)) return 'categoría inválida';
  if (typeof p.precio !== 'number' || !Number.isFinite(p.precio) || p.precio <= 0) return 'precio inválido (RN-002)';
  if (!Number.isSafeInteger(p.stock) || p.stock < 0) return 'stock inválido';
  if (esPlanta(p.categoria) && (!esTexto(p.luz) || !esTexto(p.riego))) return 'luz/riego ausentes';
  return null;
}

/** Fusiona base + locales (gana el ID base, RN-008) y valida todo con las mismas reglas. */
export function construirCatalogo(viverosCrudos, plantasBase, plantasCustom = []) {
  const viveros = viverosCrudos.filter(validarVivero);
  const activos = new Set(viveros.filter((v) => v.activo).map((v) => v.vivero_id));
  const descartes = [];
  const vistos = new Set();
  const plantas = [];
  const candidatas = [...plantasBase, ...adaptarProductosLocales(plantasCustom)];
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

// Las altas anteriores se adaptan en memoria. Los registros y sus IDs siguen guardados.
const DESTINOS_ANTERIORES = new Map([
  ['VIV-001', 'VIV-101'], ['VIV-002', 'VIV-103'], ['VIV-003', 'VIV-106'], ['VIV-004', 'VIV-105'],
]);
function adaptarProductosLocales(productos) {
  if (!Array.isArray(productos)) return [];
  return productos.map(p => DESTINOS_ANTERIORES.has(p?.vivero_id)
    ? { ...p, vivero_id: DESTINOS_ANTERIORES.get(p.vivero_id) }
    : p);
}

export async function cargarDatosBase() {
  const [viveros, plantas] = await Promise.all([pedirJSON(URL_VIVEROS), pedirJSON(URL_PLANTAS)]);
  return { viveros, plantas };
}
