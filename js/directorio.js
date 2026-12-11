import { CLAVES } from './storage.js';

export const REGIONES = ['Eje Metropolitano', 'Valle Alto', 'Trópico y Cono Sur'];
export const ESTADOS = { abierta: 'Abierta', cerrada: 'Cerrada temporalmente', mantenimiento: 'En mantenimiento', inactiva: 'Inactiva' };
export const TIPOS = { planta: 'Planta', complemento: 'Producto complementario' };
const CATEGORIAS_INICIALES = [
  ['Interior', 'INT', 'planta'], ['Exterior', 'EXT', 'planta'], ['Suculentas', 'SUC', 'planta'],
  ['Aromáticas', 'ARO', 'planta'], ['Frutales', 'FRU', 'planta'], ['Adornos', 'ADO', 'complemento'],
  ['Macetas', 'MAC', 'complemento'], ['Herramientas', 'HER', 'complemento'],
  ['Fertilizantes', 'FER', 'complemento'], ['Sustratos', 'SUS', 'complemento'],
].map(([nombre, codigo, tipo]) => ({ id: nombre, nombre, codigo, tipo, activa: true }));

export const directorioVacio = () => ({ viveros: {}, categorias: {}, asignaciones: {} });
export const aceptaReservas = (vivero) => vivero?.estado === 'abierta';
export const tieneComunicado = (vivero) => ['cerrada', 'mantenimiento'].includes(vivero?.estado);

export function leerDirectorio() {
  try {
    const guardado = localStorage.getItem(CLAVES.directorio);
    if (guardado === null) return directorioVacio();
    const datos = JSON.parse(guardado);
    return ['viveros', 'categorias', 'asignaciones'].every(k => datos?.[k] && typeof datos[k] === 'object' && !Array.isArray(datos[k])) ? datos : null;
  } catch { return null; }
}

function aplicarCambios(base, cambios, campoId) {
  const registros = new Map(base.map(elemento => [elemento[campoId], elemento]));
  for (const [id, cambio] of Object.entries(cambios)) {
    if (cambio === null) registros.delete(id);
    else registros.set(id, { ...registros.get(id), ...cambio, [campoId]: id });
  }
  return [...registros.values()];
}

export function construirDirectorio(viverosBase, cambios = directorioVacio()) {
  const viveros = aplicarCambios(viverosBase, cambios.viveros, 'vivero_id').map(v => {
    const estado = v.estado ?? (v.activo === false ? 'inactiva' : 'abierta');
    return { ...v, codigo: v.codigo ?? v.vivero_id, estado, activo: estado !== 'inactiva' };
  });
  return { viveros, categorias: aplicarCambios(CATEGORIAS_INICIALES, cambios.categorias, 'id') };
}

export function horaLocalBolivia(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(fecha);
  const { year, month, day, hour, minute } = Object.fromEntries(partes.map(p => [p.type, p.value]));
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

export function mostrarHoraBolivia(fecha) {
  if (!fecha) return '';
  const [dia, hora] = fecha.split('T');
  return `${dia.split('-').reverse().join('/')} a las ${hora} (Bolivia)`;
}
