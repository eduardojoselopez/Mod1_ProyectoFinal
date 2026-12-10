// Render del DOM. Nunca se usa innerHTML con datos (RNF-011): solo createElement/textContent.
import { esPlanta, estadoStock } from './api.js';
import { formatear } from './cart.js';
import { costoEnvio } from './checkout.js';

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

export function tarjeta(p, vivero, { alVer, alAgregar, actualizarStock }) {
  const agotado = p.stock <= 0;
  const idT = `t-${p.planta_id}`;
  return h('article', { class: 'tarjeta', 'aria-labelledby': idT },
    imagen(p.imagen_url, `Foto de ${p.nombre_comun}`, 'tarjeta__img'),
    h('div', { class: 'tarjeta__cuerpo' },
      h('h3', { class: 'tarjeta__titulo', id: idT, texto: p.nombre_comun }),
      p.nombre_cientifico ? h('p', { class: 'tarjeta__cient', texto: p.nombre_cientifico }) : null,
      h('p', { class: 'tarjeta__vivero', texto: `🏡 ${vivero ? vivero.nombre : 'Vivero'}` }),
      etiquetaStock(p),
      h('p', { class: 'tarjeta__precio', texto: formatear(Math.round(p.precio * 100)) }),
      h('div', { class: 'tarjeta__acciones' },
        h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'ver', 'aria-label': `Ver detalle de ${p.nombre_comun}`, onclick: (e) => alVer(p, e.currentTarget), texto: 'Ver detalle' }),
        h('button', { type: 'button', class: 'btn btn--primario', 'data-accion': 'agregar', disabled: agotado, 'aria-label': agotado ? `${p.nombre_comun}: agotado` : `Agregar ${p.nombre_comun} al carrito`, onclick: () => alAgregar(p), texto: agotado ? 'Agotado' : 'Agregar' }),
        actualizarStock ? h('button', { type: 'button', class: 'btn', onclick: () => actualizarStock(p), texto: 'Actualizar stock' }) : null)));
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
  for (const g of totales.grupos) {
    const nombre = g.vivero?.nombre ?? 'Vivero';
    const sec = h('section', { class: 'grupo', 'aria-label': `Pedido a ${nombre}` }, h('h3', { class: 'grupo__titulo', texto: nombre }));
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
          h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'mas', disabled: enTope, 'aria-label': enTope ? `${p.nombre_comun}: stock máximo alcanzado` : `Agregar una unidad de ${p.nombre_comun}`, onclick: () => hs.mas(p), texto: '+' }),
          h('button', { type: 'button', class: 'btn btn--peligro', 'data-id': p.planta_id, 'data-accion': 'quitar', 'aria-label': `Eliminar ${p.nombre_comun} del carrito`, onclick: () => hs.quitar(p), texto: 'Quitar' }),
          enTope ? h('span', { class: 'linea__det', texto: 'Máx. disponible' }) : null)));
    }
    sec.append(h('div', { class: 'subtotal' }, h('span', { texto: 'Subtotal' }), h('span', { texto: formatear(g.subtotalCent) })));
    cuerpo.append(sec);
  }
  pie.append(
    h('div', { class: 'total' }, h('span', { texto: 'Total general' }), h('span', { texto: formatear(totales.totalCent) })),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn btn--primario', id: 'btn-checkout', onclick: hs.checkout, texto: 'Reservar pedido' }),
      h('button', { type: 'button', class: 'btn', onclick: hs.vaciar, texto: 'Vaciar' })));
}

// ---------- Ficha técnica (modal) ----------
export function renderFicha(cont, p, v, { alAgregar }) {
  vaciar(cont);
  const agotado = p.stock <= 0;
  cont.append(h('div', { class: 'ficha', 'data-producto': p.planta_id },
    h('h2', { id: 'modal-titulo', tabindex: '-1', texto: p.nombre_comun }),
    imagen(p.imagen_url, `Foto de ${p.nombre_comun}`, 'tarjeta__img'),
    p.descripcion ? h('p', { texto: p.descripcion }) : null,
    h('h3', { texto: esPlanta(p.categoria) ? 'Cuidados' : 'Datos del producto' }),
    h('dl', {},
      p.nombre_cientifico ? [h('dt', { texto: 'Nombre científico' }), h('dd', { texto: p.nombre_cientifico })] : null,
      h('dt', { texto: 'Categoría' }), h('dd', { texto: p.categoria }),
      esPlanta(p.categoria) ? [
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
      v.especialidad ? [h('dt', { texto: 'Especialidad' }), h('dd', { texto: v.especialidad })] : null) : null,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn btn--primario', disabled: agotado, onclick: () => alAgregar(p), texto: agotado ? 'Agotado' : 'Agregar al carrito' }))));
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
  const form = h('form', { id: 'form-checkout', novalidate: true, onsubmit: (e) => { e.preventDefault(); alEnviar(new FormData(form)); } },
    usuario ? h('p', {class:'nota', texto:`Cuenta de reserva: ${usuario.nombre} · ${usuario.email}`}) : null,
    campoTexto('c-nombre', 'Nombre completo', { autocomplete: 'name', required: true, value: usuario?.nombre ?? '' }),
    campoTexto('c-contacto', 'Teléfono o correo electrónico', { autocomplete: 'off', required: true, value: usuario?.email ?? '' }),
    h('fieldset', { 'aria-describedby': 'c-modalidad-err' },
      h('legend', { texto: 'Modalidad de entrega' }),
      h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'modalidad', value: 'retiro' }), ' Retiro en vivero'),
      h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'modalidad', value: 'envio' }), ' Envío a domicilio'),
      h('p', { class: 'error', id: 'c-modalidad-err' })),
    h('div', { class: 'checkout-importes', role: 'status', 'aria-live': 'polite' },
      h('p', { class: 'subtotal' }, 'Productos', h('strong', {texto:formatear(totales.totalCent)})),
      h('p', { class: 'subtotal' }, 'Envío', h('strong', {id:'checkout-envio',texto:formatear(0)})),
      h('p', { class: 'total' }, 'Total a reservar', h('strong', {id:'checkout-total',texto:formatear(totales.totalCent)}))),
    h('p', { class:'nota', texto:'Envío a domicilio: tarifa fija de Bs. 15 por reserva. Sin pago real.' }),
    h('p', { id:'checkout-persistencia', class:'error', role:'alert' }),
    h('div', { class: 'acciones' }, h('button', { type: 'submit', class: 'btn btn--primario', texto: 'Confirmar reserva' })));
  form.addEventListener('change', () => {
    const envio = costoEnvio(new FormData(form).get('modalidad'));
    form.querySelector('#checkout-envio').textContent = formatear(envio);
    form.querySelector('#checkout-total').textContent = formatear(totales.totalCent + envio);
  });
  cont.append(h('h2', { id: 'modal-titulo', tabindex: '-1', texto: 'Confirmar reserva' }), form);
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

// ---------- Comprobante ----------
export function renderComprobante(cont, c, { alDescargar, alImprimir, alCerrar }) {
  vaciar(cont);
  cont.append(
    h('h2', { id: 'modal-titulo', tabindex: '-1', texto: '¡Reserva registrada!' }),
    h('div', { class: 'comprobante' },
      h('p', { texto: 'Código de reserva' }),
      h('p', { class: 'codigo', texto: c.codigo }),
      h('p', { texto: `Fecha: ${new Date(c.fecha).toLocaleString('es-BO', {timeZone:'America/La_Paz'})}` }),
      h('p', { texto: `Cliente: ${c.cliente.nombre}` }),
      h('p', { texto: `Contacto: ${c.cliente.contacto}` }),
      h('p', { texto: `Modalidad: ${c.cliente.modalidad === 'retiro' ? 'Retiro en vivero' : 'Envío a domicilio'}` }),
      c.grupos.map((g) => h('section', { class: 'grupo', 'aria-label': g.vivero.nombre },
        h('h3', { class: 'grupo__titulo', texto: `${g.vivero.nombre} · ${g.vivero.zona}` }),
        g.vivero.telefono ? h('p', { class: 'linea__det', texto: `Tel. ${g.vivero.telefono}` }) : null,
        g.lineas.map((l) => h('div', { class: 'subtotal' }, h('span', { texto: `${l.cantidad} × ${l.nombre}` }), h('span', { texto: formatear(l.subtotalCent) }))),
        h('div', { class: 'subtotal' }, h('strong', { texto: 'Subtotal' }), h('strong', { texto: formatear(g.subtotalCent) })))),
      h('div', { class: 'subtotal' }, 'Productos', h('strong', {texto:formatear(c.subtotalCent ?? c.totalCent)})),
      h('div', { class: 'subtotal' }, 'Envío', h('strong', {texto:formatear(c.envioCent ?? 0)})),
      h('div', { class: 'total' }, h('span', { texto: 'Total' }), h('span', { texto: formatear(c.totalCent) })),
      h('p', { class: 'nota', texto: 'Reserva simulada: no se realizó ningún pago ni se descontó stock.' })),
    h('div', { class: 'acciones no-imprimir' },
      h('button', { type: 'button', class: 'btn', onclick: alDescargar, texto: 'Descargar (.txt)' }),
      h('button', { type: 'button', class: 'btn', onclick: alImprimir, texto: 'Imprimir' }),
      h('button', { type: 'button', class: 'btn btn--primario', onclick: alCerrar, texto: 'Seguir comprando' })));
}
