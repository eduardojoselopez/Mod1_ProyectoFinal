// Render del DOM. Nunca se usa innerHTML con datos (RNF-011): solo createElement/textContent.
import { estadoStock } from './api.js';
import { ESTADOS, aceptaReservas, tieneComunicado, mostrarHoraBolivia } from './directorio.js';
import { formatear } from './cart.js';
import { costoEnvio, esVenta, PAGOS, NOTA_VENTA } from './checkout.js';

const PLACEHOLDER = 'assets/img/plant-placeholder.svg';

export function h(tag, attrs = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'texto') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const hijo of hijos.flat()) {
    if (hijo == null || hijo === false) continue;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
  return el;
}

export const vaciar = (el) => el.replaceChildren();

export function icono(nombre) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'ui-icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `assets/img/ui-icons.svg#${nombre}`);
  svg.append(use);
  return svg;
}

export function imagen(url, alt, clase) {
  const img = h('img', { class: clase, src: url || PLACEHOLDER, alt, width: 400, height: 300, loading: 'lazy' });
  img.addEventListener('error', () => { img.onerror = null; if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER; }, { once: true }); // ERR-05
  return img;
}

export function etiquetaStock(p, inventario = false) {
  const estado = estadoStock(p.stock);
  if (estado === 'agotado') return h('span', { class: 'etiqueta etiqueta--agotado', texto: 'Agotado' });
  if (estado === 'bajo') {
    const texto = inventario ? 'Stock bajo' : p.stock === 1 ? '¡Última unidad!' : `¡Últimas ${p.stock} unidades!`;
    return h('span', { class: 'etiqueta etiqueta--poco', texto });
  }
  return h('span', { class: 'etiqueta', texto: inventario ? 'Disponible' : `Stock: ${p.stock}` });
}

export function indicadorEstado(v) {
  return h('span', { class: `operacion-etiqueta operacion--${v.estado}`, texto: ESTADOS[v.estado] });
}

function comunicado(v) {
  return h('div', { class: 'comunicado-cuerpo' },
    h('p', { texto: v.mensaje }),
    h('p', { class: 'nota', texto: `Motivo: ${v.motivo} · Inicio: ${mostrarHoraBolivia(v.inicio)}` }),
    h('p', { texto: `Reapertura: ${v.reapertura ? mostrarHoraBolivia(v.reapertura) + ' (estimada)' : 'por confirmar'}` }));
}

export function renderComunicados(contenedor, viveros, seleccionado) {
  const abiertos = new Set([...contenedor.querySelectorAll('details[open]')].map(d => d.dataset.sucursal));
  vaciar(contenedor);
  const elegido = viveros.find(v => v.vivero_id === seleccionado && v.activo);
  const avisos = viveros.filter(tieneComunicado);
  contenedor.hidden = !elegido && !avisos.length;
  if (elegido) {
    contenedor.append(h('section', { class: 'comunicado-sucursal' },
      h('h3', { texto: elegido.nombre }), indicadorEstado(elegido),
      h('p', { class: 'nota', texto: [elegido.zona, elegido.telefono, elegido.horario].filter(Boolean).join(' · ') }),
      tieneComunicado(elegido) ? comunicado(elegido) : null));
  } else if (avisos.length) {
    contenedor.append(h('h3', {}, icono('warning'), `Comunicados de sucursales (${avisos.length})`),
      ...avisos.map(v => h('details', { 'data-sucursal': v.vivero_id, open: abiertos.has(v.vivero_id) },
        h('summary', {}, v.nombre, ' ', indicadorEstado(v)), comunicado(v))));
  }
}

export function tarjeta(p, vivero, { alVer, alAgregar, actualizarStock }) {
  const agotado = p.stock <= 0;
  const suspendido = !aceptaReservas(vivero);
  const idT = `t-${p.planta_id}`;
  return h('article', { class: 'tarjeta', 'aria-labelledby': idT },
    h('div', { class: 'tarjeta__media' }, imagen(p.imagen_url, p.nombre_comun, 'tarjeta__img')),
    h('div', { class: 'tarjeta__cuerpo' },
      h('h3', { class: 'tarjeta__titulo', id: idT, texto: p.nombre_comun }),
      p.demostracion ? h('small', { texto: 'Producto de demostración' }) : null,
      p.nombre_cientifico ? h('p', { class: 'tarjeta__cient', texto: p.nombre_cientifico }) : null,
      h('p', { class: 'tarjeta__vivero' }, icono('store'), vivero?.nombre ?? 'Vivero'),
      suspendido ? indicadorEstado(vivero) : null,
      h('div', { class: 'tarjeta__compra' },
        h('p', { class: 'tarjeta__precio', texto: formatear(Math.round(p.precio * 100)) }),
        etiquetaStock(p)),
      h('div', { class: 'tarjeta__acciones' },
        h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'ver', 'aria-label': `Ver detalle de ${p.nombre_comun}`, onclick: (e) => alVer(p, e.currentTarget), texto: 'Ver detalle' }),
        h('button', { type: 'button', class: 'btn btn--primario', 'data-id': p.planta_id, 'data-accion': 'agregar', disabled: agotado || suspendido, 'aria-label': suspendido ? `${p.nombre_comun}: sucursal sin reservas` : agotado ? `${p.nombre_comun}: agotado` : `Agregar ${p.nombre_comun} al carrito`, onclick: () => alAgregar(p), texto: suspendido ? 'Sin reservas' : agotado ? 'Agotado' : 'Agregar' }),
        actualizarStock ? h('button', { type: 'button', class: 'btn tarjeta__inventario', onclick: () => actualizarStock(p), texto: 'Actualizar stock' }) : null)));
}

export function renderCatalogo(contenedor, plantas, viverosPorId, handlers) {
  vaciar(contenedor);
  contenedor.append(...plantas.map((p) => tarjeta(p, viverosPorId.get(p.vivero_id), handlers)));
}

export function renderCarga(el) {
  vaciar(el);
  el.className = 'estado';
  el.append(h('div', { class: 'spinner', 'aria-hidden': 'true' }), h('p', { texto: 'Cargando catálogo…' }));
}

export function renderError(el, mensaje, alReintentar) {
  vaciar(el);
  el.className = 'estado estado--error';
  el.setAttribute('role', 'alert');
  el.append(h('p', { texto: mensaje }), h('button', { type: 'button', class: 'btn', onclick: alReintentar, texto: 'Reintentar' }));
}

export function renderVacio(el, alLimpiar) {
  vaciar(el);
  el.className = 'estado';
  el.removeAttribute('role');
  el.append(h('p', { texto: 'No encontramos productos con esos criterios.' }), h('button', { type: 'button', class: 'btn', onclick: alLimpiar, texto: 'Limpiar filtros' }));
}

export function limpiarEstado(el) { vaciar(el); el.className = 'estado'; el.removeAttribute('role'); }

export function mostrarAviso(contenedor, mensaje, tipo = '') {
  const el = h('div', { class: `aviso ${tipo ? 'aviso--' + tipo : ''}` },
    h('span', { texto: mensaje }),
    h('button', { type: 'button', class: 'btn btn--icono', 'aria-label': 'Descartar aviso', onclick: () => el.remove(), texto: '✕' }));
  contenedor.append(el);
  return el;
}

// ---------- Carrito ----------
export function renderCarrito(cuerpo, pie, totales, hs) {
  vaciar(cuerpo); vaciar(pie);
  if (!totales.grupos.length) {
    cuerpo.append(h('p', { class: 'carrito__vacio', texto: 'Tu carrito está vacío. Agrega productos desde el catálogo.' }));
    return;
  }
  const bloqueado = totales.grupos.some(g => !aceptaReservas(g.vivero));
  for (const g of totales.grupos) {
    const nombre = g.vivero?.nombre ?? 'Vivero';
    const suspendido = !aceptaReservas(g.vivero);
    const sec = h('section', { class: 'grupo', 'aria-label': `Pedido a ${nombre}` }, h('h3', { class: 'grupo__titulo', texto: nombre }));
    if (suspendido) {
      sec.append(indicadorEstado(g.vivero));
      sec.append(tieneComunicado(g.vivero) ? comunicado(g.vivero) : h('p', { class: 'linea__det', texto: 'Esta sucursal no admite reservas.' }));
    }
    for (const l of g.lineas) {
      const p = l.planta;
      const enTope = l.cantidad >= p.stock;
      sec.append(h('div', { class: 'linea' },
        h('div', { class: 'linea__producto' }, imagen(p.imagen_url, '', 'carrito-imagen'),
          h('div', {}, h('div', { class: 'linea__nombre', texto: p.nombre_comun }), h('div', { class: 'linea__det', texto: `${formatear(l.precioCent)} c/u` }))),
        h('div', { class: 'linea__det', texto: formatear(l.subtotalCent) }),
        h('div', { class: 'linea__ctrl' },
          h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'menos', 'aria-label': `Quitar una unidad de ${p.nombre_comun}`, onclick: () => hs.menos(p), texto: '−' }),
          h('span', { class: 'cant', 'aria-label': `Cantidad: ${l.cantidad}`, texto: String(l.cantidad) }),
          h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'mas', disabled: enTope || suspendido, 'aria-label': suspendido ? 'Sucursal sin reservas' : enTope ? `${p.nombre_comun}: stock máximo alcanzado` : `Agregar una unidad de ${p.nombre_comun}`, onclick: () => hs.mas(p), texto: '+' }),
          h('button', { type: 'button', class: 'btn btn--peligro', 'data-id': p.planta_id, 'data-accion': 'quitar', 'aria-label': `Eliminar ${p.nombre_comun} del carrito`, onclick: () => hs.quitar(p), texto: 'Quitar' }),
          enTope ? h('span', { class: 'linea__det', texto: 'Máx. disponible' }) : null)));
    }
    sec.append(h('div', { class: 'subtotal' }, h('span', { texto: 'Subtotal' }), h('span', { texto: formatear(g.subtotalCent) })));
    cuerpo.append(sec);
  }
  pie.append(h('div', { class: 'total' }, h('span', { texto: 'Total general' }), h('span', { texto: formatear(totales.totalCent) })));
  if (bloqueado) pie.append(h('p', { class: 'carrito-restriccion', role: 'status', texto: 'Retira los productos de las sucursales suspendidas para continuar con la reserva.' }));
  pie.append(
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn btn--primario', id: 'btn-checkout', disabled: bloqueado, onclick: hs.checkout, texto: 'Reservar pedido' }),
      h('button', { type: 'button', class: 'btn', onclick: hs.vaciar, texto: 'Vaciar' })));
}

// ---------- Ficha técnica (modal) ----------
export function renderFicha(cont, p, v, { alAgregar }) {
  vaciar(cont);
  const agotado = p.stock <= 0;
  const suspendido = !aceptaReservas(v);
  cont.append(h('div', { class: 'ficha', 'data-producto': p.planta_id },
    h('h2', { id: 'modal-titulo', tabindex: '-1', texto: p.nombre_comun }),
    imagen(p.imagen_url, `Foto de ${p.nombre_comun}`, 'tarjeta__img'),
    p.descripcion ? h('p', { texto: p.descripcion }) : null,
    h('h3', { texto: p.esPlanta ? 'Cuidados' : 'Datos del producto' }),
    h('dl', {},
      p.nombre_cientifico ? [h('dt', { texto: 'Nombre científico' }), h('dd', { texto: p.nombre_cientifico })] : null,
      h('dt', { texto: 'Categoría' }), h('dd', { texto: p.categoriaNombre }),
      p.esPlanta ? [
        h('dt', { texto: 'Luz' }), h('dd', { texto: p.luz }),
        h('dt', { texto: 'Riego' }), h('dd', { texto: p.riego }),
        h('dt', { texto: 'Mascotas' }), h('dd', { texto: p.pet_friendly === true ? 'Apta para mascotas' : p.pet_friendly === false ? 'No apta para mascotas' : 'Sin información' })
      ] : null,
      h('dt', { texto: 'Precio' }), h('dd', { texto: formatear(Math.round(p.precio * 100)) }),
      h('dt', { texto: 'Stock' }), h('dd', {}, etiquetaStock(p))),
    h('h3', { texto: 'Sucursal' }),
    v ? h('dl', {},
      h('dt', { texto: 'Nombre' }), h('dd', { texto: v.nombre }),
      h('dt', { texto: 'Municipio' }), h('dd', { texto: v.municipio }),
      h('dt', { texto: 'Dirección' }), h('dd', { texto: v.direccion }),
      h('dt', { texto: 'Región' }), h('dd', { texto: v.region }),
      v.telefono ? [h('dt', { texto: 'Teléfono' }), h('dd', { texto: v.telefono })] : null,
      v.horario ? [h('dt', { texto: 'Horario' }), h('dd', { texto: v.horario })] : null,
      v.especialidad ? [h('dt', { texto: 'Especialidad' }), h('dd', { texto: v.especialidad })] : null) : null,
    indicadorEstado(v),
    tieneComunicado(v) ? comunicado(v) : null,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn btn--primario', disabled: agotado || suspendido, onclick: () => alAgregar(p), texto: suspendido ? 'Sucursal sin reservas' : agotado ? 'Agotado' : 'Agregar al carrito' }))));
}

// ---------- Checkout ----------
function campoTexto(id, etiqueta, attrs = {}) {
  return h('div', { class: 'campo' },
    h('label', { for: id, texto: etiqueta }),
    h('input', { id, name: id, type: 'text', maxlength: '80', 'aria-describedby': `${id}-err`, ...attrs }),
    h('p', { class: 'error', id: `${id}-err` }));
}

export function renderCheckout(cont, totales, { alEnviar, usuario }) {
  vaciar(cont);
  const form = h('form', {
    id: 'form-checkout', class: 'checkout-form', novalidate: true,
    onsubmit: (e) => { e.preventDefault(); if (form.isConnected) alEnviar(new FormData(form)); },
  },
    h('section', { class: 'checkout-datos', 'aria-labelledby': 'checkout-cliente' },
      h('h3', { id: 'checkout-cliente', texto: 'Datos del cliente' }),
      usuario ? h('p', { class: 'checkout-cuenta' }, icono('user'), `Cuenta de reserva: ${usuario.nombre} · ${usuario.email}`) : null,
      h('div', { class: 'checkout-campos' },
        campoTexto('c-nombre', 'Nombre completo', { autocomplete: 'name', required: true, value: usuario?.nombre ?? '' }),
        campoTexto('c-contacto', 'Teléfono o correo electrónico', { autocomplete: 'off', required: true, value: usuario?.email ?? '' }))),
    h('fieldset', { class: 'checkout-entrega', 'aria-describedby': 'c-modalidad-err' },
      h('legend', { texto: 'Modalidad de entrega' }),
      h('div', { class: 'checkout-opciones' },
        opcionEntrega('retiro', 'Retiro en vivero', 'Sin recargo', 'store'),
        opcionEntrega('envio', 'Envío a domicilio', `${formatear(costoEnvio('envio'))} por reserva`, 'truck')),
      h('p', { class: 'error', id: 'c-modalidad-err' })),
    h('section', { class: 'checkout-importes', 'aria-labelledby': 'checkout-resumen' },
      h('h3', { id: 'checkout-resumen', texto: 'Resumen económico' }),
      h('p', { class: 'subtotal' }, 'Subtotal de productos', h('strong', { texto: formatear(totales.totalCent) })),
      h('p', { class: 'subtotal' }, 'Envío', h('strong', { id: 'checkout-envio', texto: formatear(0) })),
      h('p', { class: 'total', role: 'status' }, 'Total a reservar', h('strong', { id: 'checkout-total', texto: formatear(totales.totalCent) }))),
    h('p', { class: 'nota checkout-nota', texto: 'Esta reserva es simulada. No realizarás un pago.' }),
    h('p', { id: 'checkout-operacion', class: 'error', role: 'status' }),
    h('p', { id:'checkout-persistencia', class:'error', role:'alert' }),
    h('button', { type: 'submit', class: 'btn btn--primario checkout-submit' }, icono('check'), 'Confirmar reserva'));
  form.addEventListener('change', () => {
    const envio = costoEnvio(new FormData(form).get('modalidad'));
    form.querySelector('#checkout-envio').textContent = formatear(envio);
    form.querySelector('#checkout-total').textContent = formatear(totales.totalCent + envio);
  });
  cont.append(h('h2', { id: 'modal-titulo', tabindex: '-1', texto: 'Confirmar reserva' }), form);
}

function opcionEntrega(valor, nombre, detalle, icon) {
  return h('label', { class: 'checkout-opcion' },
    h('input', { type: 'radio', name: 'modalidad', value: valor, required: true }),
    icono(icon),
    h('span', {}, h('strong', { texto: nombre }), h('small', { texto: detalle })));
}

export function mostrarErroresCheckout(errores) {
  const mapa = { nombre: 'c-nombre', contacto: 'c-contacto' };
  let primero = null;
  for (const [campo, id] of Object.entries(mapa)) {
    const input = document.getElementById(id);
    const msg = document.getElementById(`${id}-err`);
    msg.textContent = errores[campo] ?? '';
    if (errores[campo]) { input.setAttribute('aria-invalid', 'true'); primero ??= input; } else input.removeAttribute('aria-invalid');
  }
  document.getElementById('c-modalidad-err').textContent = errores.modalidad ?? '';
  if (errores.modalidad) primero ??= document.querySelector('input[name="modalidad"]');
  primero?.focus();
}

// El comprobante de pantalla y el documento imprimible leen la misma instantánea.
function detalleSucursal({ vivero, lineas, subtotalCent }) {
  return h('section', { class: 'reserva-sucursal' },
    h('div', { class: 'reserva-sucursal-cab' },
      h('h3', { texto: vivero.nombre }),
      vivero.zona ? h('p', { class: 'nota', texto: vivero.zona }) : null,
      vivero.telefono ? h('p', { class: 'nota', texto: `Tel. ${vivero.telefono}` }) : null),
    h('table', { class: 'reserva-tabla', 'aria-label': `Productos de ${vivero.nombre}` },
      h('thead', {}, h('tr', {}, ['Producto', 'Cant.', 'Precio unitario', 'Importe'].map(texto => h('th', { scope: 'col', texto })))),
      h('tbody', {}, lineas.map(l => h('tr', {},
        h('th', { scope: 'row', texto: l.nombre }), h('td', { texto: l.cantidad }),
        h('td', { texto: formatear(l.precioCent) }), h('td', { texto: formatear(l.subtotalCent) })))),
      h('tbody', { class: 'reserva-subtotal' }, h('tr', {}, h('th', { scope: 'row', colspan: 3, texto: 'Subtotal de la sucursal' }),
        h('td', { texto: formatear(subtotalCent) })))));
}

function parDetalle(titulo, valor) {
  return h('div', {}, h('dt', { texto: titulo }), h('dd', { texto: valor }));
}

export function crearComprobante(c) {
  const fecha = new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(c.fecha));
  const venta = esVenta(c);
  const modalidad = c.cliente.modalidad === 'retiro' ? 'Retiro en vivero' : 'Envío a domicilio';
  return h('article', { class: 'comprobante' },
    h('header', { class: 'reserva-cabecera' },
      h('div', {},
        h('p', { class: 'reserva-marca' }, icono('leaf'), 'BotaniMarket'),
        h('h2', { texto: venta ? 'Comprobante de venta' : 'Comprobante de reserva' })),
      h('span', { class: c.estado === 'anulada' ? 'etiqueta etiqueta--agotado' : 'etiqueta' },
        icono(c.estado === 'anulada' ? 'warning' : 'check'), venta ? (c.estado === 'anulada' ? 'Venta anulada' : 'Venta realizada') : 'Reserva registrada'),
      h('dl', { class: 'reserva-meta' }, parDetalle(venta ? 'Código de venta' : 'Código de reserva', c.codigo), parDetalle('Fecha y hora de Bolivia', fecha))),
    h('section', { class: 'reserva-cliente' },
      h('h3', { texto: 'Datos del cliente' }),
      h('dl', { class: 'reserva-meta' },
        parDetalle('Nombre completo', c.cliente.nombre),
        c.cliente.contacto || !venta ? parDetalle('Contacto', c.cliente.contacto) : null,
        venta ? parDetalle('Método de pago', PAGOS[c.pago]) : parDetalle('Modalidad', modalidad))),
    c.anulacion ? h('section', { class: 'reserva-cliente' },
      h('h3', { texto: 'Motivo de anulación' }), h('p', { texto: c.anulacion.motivo })) : null,
    h('div', { class: 'reserva-sucursales' }, c.grupos.map(detalleSucursal)),
    h('dl', { class: 'reserva-total' },
      parDetalle('Subtotal de productos', formatear(c.subtotalCent ?? c.totalCent)),
      venta ? null : parDetalle('Envío', formatear(c.envioCent ?? 0)),
      parDetalle(venta ? 'Total de la venta' : 'Total de la reserva', formatear(c.totalCent))),
    h('p', { class: 'nota reserva-nota', texto: venta ? NOTA_VENTA : 'Reserva simulada: no se realizó ningún pago ni se descontó stock.' }));
}

export function renderComprobante(cont, c, { alDescargar, alImprimir, alCerrar }) {
  cont.replaceChildren(
    h('h2', { id: 'modal-titulo', class: 'sr-only', tabindex: '-1', texto: esVenta(c) ? 'Comprobante de venta' : '¡Reserva registrada!' }),
    crearComprobante(c),
    h('div', { class: 'acciones reserva-acciones' },
      h('button', { type: 'button', class: 'btn', onclick: alDescargar }, icono('download'), 'Descargar (.txt)'),
      h('button', { type: 'button', class: 'btn', onclick: alImprimir }, icono('print'), 'Imprimir'),
      h('button', { type: 'button', class: 'btn btn--primario', onclick: alCerrar }, icono('arrow'), esVenta(c) ? 'Cerrar comprobante' : 'Seguir comprando')));
}
