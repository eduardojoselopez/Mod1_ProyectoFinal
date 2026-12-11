// Validación, sanitización y comprobante (RF-008, RN-010). Sin acceso al DOM.
const LIMITES = { nombre: 80, contacto: 80 };

export function sanitizar(texto, max = 80) {
  return String(texto ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** @returns {{valido:boolean, errores:Record<string,string>, datos:object}} */
export function validar({ nombre, contacto, modalidad }) {
  const datos = {
    nombre: sanitizar(nombre, LIMITES.nombre),
    contacto: sanitizar(contacto, LIMITES.contacto),
    modalidad: modalidad === 'retiro' || modalidad === 'envio' ? modalidad : '',
  };
  const errores = {};
  const letras = (datos.nombre.match(/\p{L}/gu) || []).length;
  if (letras < 3) errores.nombre = 'Ingresa tu nombre completo (mínimo 3 letras).';
  const digitos = datos.contacto.replace(/[\s()+-]/g, '');
  const esTel = /^\d{7,}$/.test(digitos) && /^[\d\s()+-]+$/.test(datos.contacto);
  if (!(esTel || RE_EMAIL.test(datos.contacto))) errores.contacto = 'Ingresa un teléfono (mínimo 7 dígitos) o un correo válido.';
  if (!datos.modalidad) errores.modalidad = 'Selecciona una modalidad de entrega.';
  return { valido: Object.keys(errores).length === 0, errores, datos };
}

export const ENVIO_CENT = 1500;
export const costoEnvio = modalidad => modalidad === 'envio' ? ENVIO_CENT : 0;
export const PAGOS = Object.freeze({ efectivo: 'Efectivo', qr: 'QR', tarjeta: 'Tarjeta', transferencia: 'Transferencia bancaria' });
export const esVenta = operacion => operacion.tipo === 'venta-local';
export const NOTA_VENTA = 'Comprobante interno de una aplicación académica. No es una factura fiscal autorizada.';

export function generarCodigo(fecha = new Date(), prefijo = 'RES') {
  const sufijo = globalThis.crypto?.randomUUID?.().replaceAll('-', '').slice(0, 12) ?? Math.random().toString(36).slice(2) + fecha.getTime().toString(36);
  const anio = prefijo === 'VTA' ? new Intl.DateTimeFormat('es-BO', { year: 'numeric', timeZone: 'America/La_Paz' }).format(fecha) : fecha.getFullYear();
  return `${prefijo}-${anio}-${sufijo.toUpperCase()}`;
}

export function crearComprobante(datos, totales, fecha = new Date(), codigo = generarCodigo(fecha)) {
  return {
    codigo,
    fecha: fecha.toISOString(),
    cliente: datos,
    grupos: totales.grupos.map((g) => ({
      vivero: { id: g.vivero?.vivero_id ?? '', nombre: g.vivero?.nombre ?? '', zona: g.vivero?.zona ?? '', telefono: g.vivero?.telefono ?? '' },
      lineas: g.lineas.map((l) => ({ id: l.planta.planta_id, nombre: l.planta.nombre_comun, cantidad: l.cantidad, precioCent: l.precioCent, subtotalCent: l.subtotalCent })),
      subtotalCent: g.subtotalCent,
    })),
    subtotalCent: totales.totalCent,
    envioCent: costoEnvio(datos.modalidad),
    totalCent: totales.totalCent + costoEnvio(datos.modalidad),
  };
}

export function comprobanteATexto(c, formatear) {
  const venta = esVenta(c);
  const l = [
    venta ? 'BotaniMarket - Comprobante de venta' : 'BotaniMarket - Comprobante de reserva (simulado)',
    `Código: ${c.codigo}`,
    `Fecha: ${new Date(c.fecha).toLocaleString('es-BO', {timeZone:'America/La_Paz'})}`,
    `Cliente: ${c.cliente.nombre}`,
    ...(c.cliente.contacto || !venta ? [`Contacto: ${c.cliente.contacto}`] : []),
    ...(venta ? [`Método de pago: ${PAGOS[c.pago]}`, `Estado: ${c.estado === 'anulada' ? 'Venta anulada' : 'Venta realizada'}`]
      : [`Modalidad: ${c.cliente.modalidad === 'retiro' ? 'Retiro en vivero' : 'Envío a domicilio'}`]),
    '',
  ];
  for (const g of c.grupos) {
    l.push(`== ${g.vivero.nombre} (${g.vivero.zona})${g.vivero.telefono ? ` Tel. ${g.vivero.telefono}` : ''}`);
    for (const x of g.lineas) l.push(`  ${x.cantidad} x ${x.nombre} @ ${formatear(x.precioCent)} = ${formatear(x.subtotalCent)}`);
    l.push(`  Subtotal: ${formatear(g.subtotalCent)}`, '');
  }
  l.push(`Productos: ${formatear(c.subtotalCent ?? c.totalCent)}`);
  if (!venta) l.push(`Envío: ${formatear(c.envioCent ?? 0)}`);
  l.push(`TOTAL: ${formatear(c.totalCent)}`, '', venta ? NOTA_VENTA : 'Reserva simulada: no se realizó ningún pago.');
  return l.join('\n');
}
