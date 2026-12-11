// Única capa que conoce el origen de los datos (RNF-009).
// En la v2 basta con cambiar estas URLs por '/api/viveros' y '/api/plantas'.
import { construirDirectorio, directorioVacio } from './directorio.js';
const URL_VIVEROS = 'data/viveros.json';
const URL_PLANTAS = 'data/plantas.json';
const URL_SUCURSALES = 'data/sucursales.json';
const URL_PLANTAS_RETIRADAS = 'data/plantas-retiradas.json';

export const estadoStock = (stock) => stock === 0 ? 'agotado' : stock <= 4 ? 'bajo' : 'disponible';
export const normalizarCodigo = (valor) => String(valor ?? '').trim().toUpperCase();
export const codigoValido = (codigo) => /^(?=.*[A-Z0-9])[A-Z0-9-]{3,25}$/.test(codigo);

function asignarCodigos(productos) {
  const usados = new Set();
  const asignados = new Map();
  for (const p of productos) {
    const codigo = normalizarCodigo(p.codigo);
    const id = normalizarCodigo(p.planta_id);
    const preferido = codigoValido(codigo) ? codigo : codigoValido(id) && !id.startsWith('PLT-L-') ? id : '';
    if (!preferido || usados.has(preferido)) continue;
    usados.add(preferido);
    asignados.set(p.planta_id, preferido);
  }
  return productos.map(p => {
    let codigo = asignados.get(p.planta_id);
    if (!codigo) {
      let hash = 2166136261;
      for (const c of p.planta_id) hash = Math.imul(hash ^ c.codePointAt(0), 16777619);
      const prefijo = 'LEG-' + (hash >>> 0).toString(36).toUpperCase().padStart(7, '0');
      codigo = prefijo;
      for (let i = 2; usados.has(codigo); i++) codigo = prefijo + '-' + i;
      usados.add(codigo);
    }
    return { ...p, codigo };
  });
}
const RE_VIVERO = /^VIV-(?:\d{3}|[a-f\d-]{36})$/;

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
export function motivoInvalida(p, idsViveros, categoriasPorId) {
  if (!p || typeof p !== 'object') return 'registro no es un objeto';
  if (!esTexto(p.planta_id)) return 'planta_id ausente';
  if (!esTexto(p.vivero_id) || !idsViveros.has(p.vivero_id)) return 'vivero_id inexistente (RN-001)';
  if (!esTexto(p.nombre_comun)) return 'nombre_comun ausente';
  const categoria = categoriasPorId.get(p.categoria);
  if (!categoria) return 'categoría inválida';
  if (typeof p.precio !== 'number' || !Number.isFinite(p.precio) || p.precio <= 0) return 'precio inválido (RN-002)';
  if (!Number.isSafeInteger(p.stock) || p.stock < 0) return 'stock inválido';
  if (categoria.tipo === 'planta' && (!esTexto(p.luz) || !esTexto(p.riego))) return 'luz/riego ausentes';
  return null;
}

/** Fusiona base + locales (gana el ID base, RN-008) y valida todo con las mismas reglas. */
export function construirCatalogo(viverosCrudos, plantasBase, plantasCustom = [], cambios = directorioVacio()) {
  const directorio = construirDirectorio(viverosCrudos, cambios);
  const viveros = directorio.viveros.filter(validarVivero);
  const categorias = directorio.categorias;
  const categoriasPorId = new Map(categorias.map(c => [c.id, c]));
  const ids = new Set(viveros.map(v => v.vivero_id));
  const descartes = [];
  const vistos = new Set();
  const plantas = [];
  const candidatas = productosRelacionados(plantasBase, plantasCustom, cambios);
  for (const p of candidatas) {
    const motivo = motivoInvalida(p, ids, categoriasPorId);
    if (motivo) { descartes.push({ id: p?.planta_id, motivo }); continue; }
    if (vistos.has(p.planta_id)) { descartes.push({ id: p.planta_id, motivo: 'ID duplicado' }); continue; }
    vistos.add(p.planta_id);
    const categoria = categoriasPorId.get(p.categoria);
    plantas.push({ ...p, categoriaNombre: categoria.nombre, esPlanta: categoria.tipo === 'planta' });
  }
  if (descartes.length) console.warn('[api] Registros descartados:', descartes);
  return { viveros, categorias, plantas: asignarCodigos(plantas), descartes };
}

export function productosRelacionados(base, custom, cambios) {
  return [...base, ...adaptarProductosLocales(custom)].map(p => {
    if (p && Object.hasOwn(cambios.asignaciones, p.planta_id)) return { ...p, categoria: cambios.asignaciones[p.planta_id] };
    return p;
  });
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
  const [viveros, plantas, retiradas] = await Promise.all([
    pedirJSON(URL_VIVEROS), pedirJSON(URL_PLANTAS), pedirJSON(URL_PLANTAS_RETIRADAS),
  ]);
  return { viveros, plantas, retiradas };
}

const esCoord = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const esTextoNoVacio = (v) => typeof v === 'string' && v.trim() !== '';

export async function cargarSucursales() {
  try {
    const resp = await fetch(URL_SUCURSALES, { cache: 'no-cache' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} al pedir ${URL_SUCURSALES}`);
    const datos = await resp.json();
    if (!Array.isArray(datos)) throw new Error(`${URL_SUCURSALES} no contiene un arreglo`);
    return datos.filter((s) => s && esTextoNoVacio(s.sucursal_id) && esTextoNoVacio(s.nombre) && esTextoNoVacio(s.direccion) &&
      esCoord(s.lat, -90, 90) && esCoord(s.lng, -180, 180));
  } catch (err) {
    console.error('[api] No se pudieron cargar las sucursales:', err);
    return [];
  }
}
