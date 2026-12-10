import { aCentavos, calcularTotales } from './cart.js';
import { crearComprobante, generarCodigo, PAGOS, sanitizar } from './checkout.js';
import { aceptaReservas } from './directorio.js';
import { esAdmin, usuarioActual } from './auth.js';
import { CLAVES, guardar } from './storage.js';

const fallo = mensaje => ({ ok: false, error: mensaje });
const enteroPositivo = n => Number.isSafeInteger(n) && n > 0;
const esMapa = dato => dato && typeof dato === 'object' && !Array.isArray(dato);
const esVentaValida = v => v?.tipo === 'venta-local' && typeof v.codigo === 'string' &&
  ['realizada', 'anulada'].includes(v.estado) && Number.isFinite(Date.parse(v.fecha)) &&
  Number.isSafeInteger(v.totalCent) && Object.hasOwn(PAGOS, v.pago) && v.cliente &&
  Array.isArray(v.grupos) && v.grupos.length === 1 && typeof v.grupos[0]?.vivero?.id === 'string' &&
  Array.isArray(v.grupos[0].lineas) && v.grupos[0].lineas.length > 0 &&
  v.grupos[0].lineas.every(l => typeof l?.id === 'string' && enteroPositivo(l.cantidad));

// Una escritura actualiza el inventario y el registro de ventas juntos.
export function leerControl() {
  try {
    const crudo = localStorage.getItem(CLAVES.stock);
    const datos = crudo === null ? {} : JSON.parse(crudo);
    if (!esMapa(datos)) return null;
    const control = datos.version === 2 ? datos : { version: 2, existencias: datos, ventas: [] };
    if (!esMapa(control.existencias) || !Object.values(control.existencias).every(n => Number.isSafeInteger(n) && n >= 0) ||
        !Array.isArray(control.ventas) || !control.ventas.every(esVentaValida)) return null;
    return control;
  } catch { return null; }
}

export function historialVentas() {
  const control = esAdmin() ? leerControl() : null;
  return { ok: !!control, ventas: control?.ventas ?? [] };
}

export function cotizar(solicitud, catalogo) {
  const { viveros, plantas } = catalogo;
  const vivero = viveros.find(v => v.vivero_id === solicitud.viveroId);
  if (!aceptaReservas(vivero)) return fallo('Selecciona una sucursal abierta para registrar la venta.');
  if (!Object.hasOwn(PAGOS, solicitud.pago)) return fallo('Selecciona un método de pago.');
  if (!solicitud.items.length) return fallo('Agrega al menos un producto.');

  const productos = new Map(plantas.filter(p => p.vivero_id === vivero.vivero_id).map(p => [p.planta_id, p]));
  const vistos = new Set();
  for (const item of solicitud.items) {
    const producto = productos.get(item.planta_id);
    if (!producto || vistos.has(item.planta_id)) return fallo('Cada producto debe existir y pertenecer a la sucursal seleccionada.');
    if (!enteroPositivo(item.cantidad)) return fallo(`Ingresa una cantidad entera positiva para ${producto.nombre_comun}.`);
    if (item.cantidad > producto.stock) return fallo(`Stock insuficiente de ${producto.nombre_comun}. Disponibles: ${producto.stock}.`);
    if (!enteroPositivo(aCentavos(producto.precio) * item.cantidad)) return fallo('El importe de un producto está fuera del rango permitido.');
    vistos.add(item.planta_id);
  }
  const totales = calcularTotales(solicitud.items, productos, new Map([[vivero.vivero_id, vivero]]));
  if (!enteroPositivo(totales.totalCent)) return fallo('El importe total está fuera del rango permitido.');
  return { ok: true, vivero, totales };
}

async function transaccion(obtenerCatalogo, actualizar) {
  const admin = usuarioActual();
  if (!esAdmin()) return fallo('Acceso exclusivo de administrador.');
  const ejecutar = () => {
    if (usuarioActual() !== admin || !esAdmin()) return fallo('La sesión de administrador ya no está activa.');
    const control = leerControl();
    const catalogo = control && obtenerCatalogo(control.existencias);
    if (!catalogo) return fallo('No se pudo verificar el inventario y las ventas locales.');
    return actualizar(control, catalogo, admin);
  };
  try {
    if (!globalThis.navigator?.locks) return ejecutar();
    return await navigator.locks.request(CLAVES.directorio, () => navigator.locks.request(CLAVES.stock, ejecutar));
  } catch { return fallo('No se pudo completar la operación. El inventario y la venta deben guardarse juntos.'); }
}

export function registrar(solicitud, previa, obtenerCatalogo, fecha = new Date()) {
  return transaccion(obtenerCatalogo, (control, catalogo, admin) => {
    if (typeof solicitud.codigo !== 'string' || !/^VTA-\d{4}-[A-Z0-9]+$/.test(solicitud.codigo)) return fallo('Código de venta inválido.');
    if (control.ventas.some(v => v.codigo === solicitud.codigo)) return fallo('Esta venta ya fue registrada.');
    const actual = cotizar(solicitud, catalogo);
    if (!actual.ok) return actual;
    const lineas = actual.totales.grupos[0].lineas;
    if (previa.totales.totalCent !== actual.totales.totalCent ||
        lineas.some((l, i) => l.precioCent !== previa.totales.grupos[0].lineas[i]?.precioCent)) {
      return fallo('Cambió el precio de un producto. Revisa el total y confirma nuevamente.');
    }
    const cliente = { nombre: sanitizar(solicitud.nombre) || 'Cliente presencial', contacto: sanitizar(solicitud.contacto) };
    const venta = {
      ...crearComprobante(cliente, actual.totales, fecha, solicitud.codigo),
      tipo: 'venta-local', estado: 'realizada', pago: solicitud.pago, registradaPor: admin.email,
    };
    for (const l of lineas) control.existencias[l.planta.planta_id] = l.planta.stock - l.cantidad;
    control.ventas.push(venta);
    return guardar(CLAVES.stock, control).ok ? { ok: true, venta } : fallo('No se pudo guardar la venta. El stock se conserva.');
  });
}

export function anular(codigo, motivo, obtenerCatalogo, fecha = new Date()) {
  return transaccion(obtenerCatalogo, (control, catalogo, admin) => {
    const texto = sanitizar(motivo, 250);
    if (!texto) return fallo('Indica el motivo de anulación.');
    const venta = control.ventas.find(v => v.codigo === codigo);
    if (!venta || venta.estado !== 'realizada') return fallo('La venta no existe o ya fue anulada.');
    const grupo = venta.grupos[0];
    const productos = new Map(catalogo.plantas.filter(p => p.vivero_id === grupo.vivero.id).map(p => [p.planta_id, p]));
    const restituciones = new Map();
    for (const l of grupo.lineas) {
      const producto = productos.get(l.id);
      if (!producto) return fallo('Un producto de la venta ya no está disponible para reponer su stock.');
      const siguiente = (restituciones.get(l.id) ?? producto.stock) + l.cantidad;
      if (!enteroPositivo(siguiente)) return fallo('La cantidad a restituir supera el rango permitido.');
      restituciones.set(l.id, siguiente);
    }
    for (const [id, stock] of restituciones) control.existencias[id] = stock;
    venta.estado = 'anulada';
    venta.anulacion = { fecha: fecha.toISOString(), motivo: texto, por: admin.email };
    return guardar(CLAVES.stock, control).ok ? { ok: true, venta } : fallo('No se pudo guardar la anulación. El stock se conserva.');
  });
}

export const codigoVenta = () => generarCodigo(new Date(), 'VTA');
