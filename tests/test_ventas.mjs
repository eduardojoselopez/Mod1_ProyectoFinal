import assert from 'node:assert/strict';
import { iniciarAuth } from '../js/auth.js';
import { CLAVES } from '../js/storage.js';
import { comprobanteATexto, generarCodigo } from '../js/checkout.js';
import { formatear } from '../js/cart.js';
import { anular, cotizar, historialVentas, leerControl, registrar } from '../js/ventas.js';

const sesion = new Map([[ 'bm_sesion_demo_v1', JSON.stringify({ id: 'admin', expira: Date.now() + 60000 }) ]]);
const local = new Map();
let simularFallo = false;
globalThis.sessionStorage = { getItem: id => sesion.get(id) ?? null, removeItem: id => sesion.delete(id) };
globalThis.localStorage = {
  getItem: id => local.get(id) ?? null,
  setItem: (id, valor) => {
    if (simularFallo) throw new Error('Cuota simulada');
    local.set(id, valor);
  },
};
class Elemento extends EventTarget {
  focus() {}
}
const elementos = new Map([
  'login-dialog', 'login-form', 'login-email', 'login-password', 'login-toggle', 'btn-login',
  'btn-logout', 'cuenta-estado', 'login-error', 'login-contexto', 'login-cerrar', 'login-invitado',
].map(id => [id, new Elemento()]));
globalThis.document = { getElementById: id => elementos.get(id) };
iniciarAuth({ alCambiar() {}, alEntrarAdmin() {}, anunciar() {} });

try {
  let estado = 'abierta';
  let precio = 12.35;
  const obtener = existencias => ({
    viveros: [{ vivero_id: 'VIV-101', nombre: 'BotaniMarket América', estado }],
    plantas: [
      { planta_id: 'A', vivero_id: 'VIV-101', nombre_comun: 'Rosa', precio, stock: existencias.A ?? 8 },
      { planta_id: 'B', vivero_id: 'VIV-101', nombre_comun: 'Maceta', precio: 5.60, stock: existencias.B ?? 15 },
      { planta_id: 'C', vivero_id: 'VIV-102', nombre_comun: 'Rosa', precio, stock: existencias.C ?? 12 },
    ],
  });
  const antiguo = JSON.stringify({ A: 10, B: 5, C: 16 });
  local.set(CLAVES.stock, antiguo);
  local.set(CLAVES.pedidos, JSON.stringify([{ codigo: 'RES-ORIGINAL' }]));
  const reservas = local.get(CLAVES.pedidos);
  const fecha = new Date('2027-01-01T02:00:00Z');
  const codigo = generarCodigo(fecha, 'VTA');
  assert.match(codigo, /^VTA-2026-/);
  const solicitud = { codigo, viveroId: 'VIV-101', pago: 'qr', nombre: ' ', items: [{ planta_id: 'A', cantidad: 3 }, { planta_id: 'B', cantidad: 2 }] };
  const vista = obtener(leerControl().existencias);
  const previa = cotizar(solicitud, vista);
  assert.equal(previa.totales.totalCent, 4825);
  for (const [cambios, mensaje] of [
    [{ pago: '' }, /método/],
    [{ items: [{ planta_id: 'A', cantidad: 11 }] }, /insuficiente/],
    [{ items: [{ planta_id: 'A', cantidad: 1.5 }] }, /entera positiva/],
    [{ items: [{ planta_id: 'C', cantidad: 1 }] }, /pertenecer/],
    [{ items: [{ planta_id: 'FALTA', cantidad: 1 }] }, /pertenecer/],
  ]) {
    assert.match((await registrar({ ...solicitud, ...cambios }, previa, obtener)).error, mensaje);
    assert.equal(local.get(CLAVES.stock), antiguo);
  }
  estado = 'cerrada';
  assert.match((await registrar(solicitud, previa, obtener)).error, /abierta/);
  estado = 'abierta';
  precio = 12.50;
  assert.match((await registrar(solicitud, previa, obtener)).error, /precio/);
  precio = 12.35;

  simularFallo = true;
  assert.equal((await registrar(solicitud, previa, obtener)).ok, false);
  assert.equal(local.get(CLAVES.stock), antiguo);
  simularFallo = false;
  const [registrada, repetida] = await Promise.all([
    registrar(solicitud, previa, obtener, fecha), registrar(solicitud, previa, obtener, fecha),
  ]);
  assert.equal(registrada.ok, true);
  assert.match(repetida.error, /ya fue registrada/);
  assert.equal(registrada.venta.cliente.nombre, 'Cliente presencial');
  assert.equal(registrada.venta.envioCent, 0);
  assert.equal(registrada.venta.totalCent, 4825);
  assert.match(comprobanteATexto(registrada.venta, formatear), /Método de pago: QR/);
  assert.match(comprobanteATexto(registrada.venta, formatear), /no es una factura fiscal/i);
  assert.deepEqual(leerControl().existencias, { A: 7, B: 3, C: 16 });

  const despuesVenta = local.get(CLAVES.stock);
  assert.match((await registrar(solicitud, previa, obtener)).error, /ya fue registrada/);
  simularFallo = true;
  assert.equal((await anular(codigo, 'Error de caja', obtener)).ok, false);
  assert.equal(local.get(CLAVES.stock), despuesVenta);
  simularFallo = false;
  assert.match((await anular(codigo, ' ', obtener)).error, /motivo/);
  estado = 'inactiva';
  const [anulada, reintento] = await Promise.all([
    anular(codigo, 'Error de caja', obtener), anular(codigo, 'Reintento', obtener),
  ]);
  assert.equal(anulada.ok, true);
  assert.match(reintento.error, /ya fue anulada/);
  assert.deepEqual(leerControl().existencias, { A: 10, B: 5, C: 16 });
  assert.equal(historialVentas().ventas[0].estado, 'anulada');
  assert.equal(historialVentas().ventas[0].anulacion.motivo, 'Error de caja');
  assert.match((await anular(codigo, 'Reintento', obtener)).error, /ya fue anulada/);
  assert.deepEqual(leerControl().existencias, { A: 10, B: 5, C: 16 });
  assert.equal(local.get(CLAVES.pedidos), reservas);
} finally {
  elementos.get('btn-logout').dispatchEvent(new Event('click'));
}

assert.equal(historialVentas().ok, false);
assert.match((await registrar({}, {}, () => null)).error, /administrador/);
assert.match((await anular('VTA-2026-X', 'Motivo', () => null)).error, /administrador/);
console.log('OK: stock previo, total, reglas de venta, guardado atómico, duplicados, anulación, historial y permisos.');
