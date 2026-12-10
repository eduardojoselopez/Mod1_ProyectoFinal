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

export function generarCodigo(fecha = new Date()) {
  const sufijo = globalThis.crypto?.randomUUID?.().replaceAll('-', '').slice(0, 12) ?? Math.random().toString(36).slice(2) + fecha.getTime().toString(36);
  return `RES-${fecha.getFullYear()}-${sufijo.toUpperCase()}`;
}

export function crearComprobante(datos, totales, fecha = new Date()) {
  return {
    codigo: generarCodigo(fecha),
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
  const l = [
    'BotaniMarket - Comprobante de reserva (simulado)',
    `Código: ${c.codigo}`,
    `Fecha: ${new Date(c.fecha).toLocaleString('es-BO', {timeZone:'America/La_Paz'})}`,
    `Cliente: ${c.cliente.nombre}`,
    `Contacto: ${c.cliente.contacto}`,
    `Modalidad: ${c.cliente.modalidad === 'retiro' ? 'Retiro en vivero' : 'Envío a domicilio'}`,
    '',
  ];
  for (const g of c.grupos) {
    l.push(`== ${g.vivero.nombre} (${g.vivero.zona})${g.vivero.telefono ? ` Tel. ${g.vivero.telefono}` : ''}`);
    for (const x of g.lineas) l.push(`  ${x.cantidad} x ${x.nombre} @ ${formatear(x.precioCent)} = ${formatear(x.subtotalCent)}`);
    l.push(`  Subtotal: ${formatear(g.subtotalCent)}`, '');
  }
  l.push(`Productos: ${formatear(c.subtotalCent ?? c.totalCent)}`, `Envío: ${formatear(c.envioCent ?? 0)}`);
  l.push(`TOTAL: ${formatear(c.totalCent)}`, '', 'Reserva simulada: no se realizó ningún pago.');
  return l.join('\n');
}
