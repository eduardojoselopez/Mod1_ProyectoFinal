// Render del DOM. Nunca se usa innerHTML con datos (RNF-011): solo createElement/createElementNS/textContent.
import { formatear } from './cart.js';

const PLACEHOLDER = 'assets/img/plant-placeholder.svg';
const SVG_NS = 'http://www.w3.org/2000/svg';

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

function svgEl(tag, attrs = {}, ...hijos) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    el.setAttribute(k, String(v));
  }
  for (const hijo of hijos.flat()) {
    if (hijo) el.append(hijo);
  }
  return el;
}

/** Iconos vectoriales botánicos contextuales para botones (aria-hidden="true") */
export function iconoPlanta(tipo) {
  const base = {
    class: 'icono-btn',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  };
  switch (tipo) {
    case 'ver-hoja':
      return svgEl('svg', base,
        svgEl('path', { d: 'M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z' }),
        svgEl('path', { d: 'M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12' }));
    case 'brote-mas':
      return svgEl('svg', base,
        svgEl('path', { d: 'M12 21v-8' }),
        svgEl('path', { d: 'M12 13c-4 0-6.5-2.6-5.5-5.8 3.6.4 5.5 2.4 5.5 5.8Z' }),
        svgEl('path', { d: 'M12 11c4 0 6.5-2.6 5.5-5.8-3.6.4-5.5 2.4-5.5 5.8Z' }),
        svgEl('path', { d: 'M18 16v4M16 18h4' }));
    case 'hoja-seca':
      return svgEl('svg', base,
        svgEl('path', { d: 'M4 4l16 16' }),
        svgEl('path', { d: 'M11 20A7 7 0 0 1 6.5 9.5M14 5.3C16.2 4.7 17.5 3.8 19 2c1 2 2 4.18 2 8 0 2.3-.8 4.4-2.2 6.1' }));
    case 'arbol-check':
      return svgEl('svg', base,
        svgEl('path', { d: 'M12 22v-7' }),
        svgEl('path', { d: 'M12 15c-4.5 0-7.5-2.8-7.5-6.5 0-2.3 1.8-4.2 4.1-4.2 1.3 0 2.5.6 3.4 1.5.9-.9 2.1-1.5 3.4-1.5 2.3 0 4.1 1.9 4.1 4.2 0 3.7-3 6.5-7.5 6.5Z' }),
        svgEl('path', { d: 'M8 22h8' }));
    case 'podar':
      return svgEl('svg', base,
        svgEl('circle', { cx: '6', cy: '6', r: '3' }),
        svgEl('circle', { cx: '6', cy: '18', r: '3' }),
        svgEl('path', { d: 'M20 4 8.12 15.88' }),
        svgEl('path', { d: 'M14.47 14.48 20 20' }),
        svgEl('path', { d: 'M8.12 8.12 12 12' }));
    case 'quitar-hoja':
      return svgEl('svg', base,
        svgEl('path', { d: 'M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z' }),
        svgEl('path', { d: 'M9 12h6' }));
    case 'regar':
      return svgEl('svg', base,
        svgEl('path', { d: 'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z' }));
    case 'descargar':
      return svgEl('svg', base,
        svgEl('path', { d: 'M12 3v12' }),
        svgEl('path', { d: 'm7 10 5 5 5-5' }),
        svgEl('path', { d: 'M5 20h14' }));
    case 'imprimir':
      return svgEl('svg', base,
        svgEl('path', { d: 'M6 9V2h12v7' }),
        svgEl('path', { d: 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' }),
        svgEl('rect', { x: '6', y: '14', width: '12', height: '8' }));
    default:
      return svgEl('svg', base,
        svgEl('path', { d: 'M12 22v-9' }),
        svgEl('path', { d: 'M12 13c-4.5 0-7-3-6-6.5 4 .5 6 2.8 6 6.5Z' }));
  }
}

export const vaciar = (el) => el.replaceChildren();

function imagen(url, alt, clase) {
  const img = h('img', { class: clase, src: url || PLACEHOLDER, alt, width: 400, height: 300, loading: 'lazy' });
  img.addEventListener('error', () => { img.onerror = null; if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER; }, { once: true }); // ERR-05
  return img;
}

function etiquetaStock(p) {
  if (p.stock <= 0) return h('span', { class: 'etiqueta etiqueta--agotado', texto: 'Agotado' });
  if (p.stock <= 3) return h('span', { class: 'etiqueta etiqueta--poco', texto: `¡Últimas ${p.stock} unidades!` });
  return h('span', { class: 'etiqueta', texto: `Stock: ${p.stock}` });
}

export function tarjeta(p, vivero, { alVer, alAgregar }) {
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
        h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'ver', 'aria-label': `Ver detalle de ${p.nombre_comun}`, onclick: (e) => alVer(p, e.currentTarget) },
          iconoPlanta('ver-hoja'), 'Ver detalle'),
        h('button', { type: 'button', class: 'btn btn--primario', 'data-accion': 'agregar', disabled: agotado, 'aria-label': agotado ? `${p.nombre_comun}: agotado` : `Agregar ${p.nombre_comun} al carrito`, onclick: () => alAgregar(p) },
          iconoPlanta(agotado ? 'hoja-seca' : 'brote-mas'), agotado ? 'Agotado' : 'Agregar'))));
}

export function renderCatalogo(contenedor, plantas, viverosPorId, handlers) {
  vaciar(contenedor);
  contenedor.append(...plantas.map((p) => tarjeta(p, viverosPorId.get(p.vivero_id), handlers)));
}

/** Animación de carga: planta creciendo desde una maceta */
export function renderCarga(el) {
  vaciar(el);
  el.className = 'estado';
  const plantaSvg = svgEl('svg', {
    class: 'anim-planta-carga',
    viewBox: '0 0 80 80',
    'aria-hidden': 'true',
    focusable: 'false',
  },
    svgEl('ellipse', { cx: '40', cy: '71', rx: '20', ry: '4', fill: '#cde4d2' }),
    svgEl('path', { d: 'M27 52h26l-3.5 18h-19L27 52Z', fill: '#9c5a25' }),
    svgEl('rect', { x: '24', y: '48', width: '32', height: '5', rx: '2.5', fill: '#7c4a21' }),
    svgEl('path', {
      class: 'anim-planta-carga__tallo',
      d: 'M40 48V18',
      stroke: '#1d4d2c',
      'stroke-width': '3.5',
      'stroke-linecap': 'round',
      fill: 'none',
    }),
    svgEl('path', {
      class: 'anim-planta-carga__hoja-izq',
      d: 'M40 37c-11 0-17-7-15-14 9 1 15 6 15 14Z',
      fill: '#256a3a',
    }),
    svgEl('path', {
      class: 'anim-planta-carga__hoja-der',
      d: 'M40 30c11 0 17-7 15-14-9 1-15 6-15 14Z',
      fill: '#2f8549',
    }),
    svgEl('path', {
      class: 'anim-planta-carga__brote',
      d: 'M40 19c-5-6-4-12 0-15 4 3 5 9 0 15Z',
      fill: '#48a868',
    }));
  el.append(plantaSvg, h('p', { class: 'estado__texto', texto: 'Cultivando catálogo de viveros…' }));
}

export function renderError(el, mensaje, alReintentar) {
  vaciar(el);
  el.className = 'estado estado--error';
  el.setAttribute('role', 'alert');
  el.append(
    h('p', { class: 'estado__texto', texto: mensaje }),
    h('button', { type: 'button', class: 'btn', onclick: alReintentar }, iconoPlanta('regar'), 'Reintentar'));
}

export function renderVacio(el, alLimpiar) {
  vaciar(el);
  el.className = 'estado';
  el.removeAttribute('role');
  const hojaSvg = svgEl('svg', {
    class: 'anim-hoja-vacio',
    viewBox: '0 0 64 64',
    'aria-hidden': 'true',
    focusable: 'false',
  },
    svgEl('path', { d: 'M32 54V22', stroke: '#256a3a', 'stroke-width': '3', 'stroke-linecap': 'round', fill: 'none' }),
    svgEl('path', { d: 'M32 38c-13 0-20-9-17-17 11 1.5 17 7.5 17 17Z', fill: '#cde4d2', stroke: '#256a3a', 'stroke-width': '2' }),
    svgEl('path', { d: 'M32 30c13 0 20-9 17-17-11 1.5-17 7.5-17 17Z', fill: '#e4f1e6', stroke: '#256a3a', 'stroke-width': '2' }));
  el.append(
    hojaSvg,
    h('p', { class: 'estado__texto', texto: 'No encontramos plantas con esos criterios.' }),
    h('button', { type: 'button', class: 'btn', onclick: alLimpiar }, iconoPlanta('ver-hoja'), 'Limpiar filtros'));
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
    cuerpo.append(h('p', { class: 'carrito__vacio', texto: 'Tu carrito está vacío. Agrega plantas desde el catálogo.' }));
    return;
  }
  for (const g of totales.grupos) {
    const nombre = g.vivero?.nombre ?? 'Vivero';
    const sec = h('section', { class: 'grupo', 'aria-label': `Pedido a ${nombre}` }, h('h3', { class: 'grupo__titulo', texto: nombre }));
    for (const l of g.lineas) {
      const p = l.planta;
      const enTope = l.cantidad >= p.stock;
      sec.append(h('div', { class: 'linea' },
        h('div', {}, h('div', { class: 'linea__nombre', texto: p.nombre_comun }), h('div', { class: 'linea__det', texto: `${formatear(l.precioCent)} c/u` })),
        h('div', { class: 'linea__det', texto: formatear(l.subtotalCent) }),
        h('div', { class: 'linea__ctrl' },
          h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'menos', 'aria-label': `Quitar una unidad de ${p.nombre_comun}`, onclick: () => hs.menos(p), texto: '−' }),
          h('span', { class: 'cant', 'aria-label': `Cantidad: ${l.cantidad}`, texto: String(l.cantidad) }),
          h('button', { type: 'button', class: 'btn', 'data-id': p.planta_id, 'data-accion': 'mas', disabled: enTope, 'aria-label': enTope ? `${p.nombre_comun}: stock máximo alcanzado` : `Agregar una unidad de ${p.nombre_comun}`, onclick: () => hs.mas(p), texto: '+' }),
          h('button', { type: 'button', class: 'btn btn--peligro', 'data-id': p.planta_id, 'data-accion': 'quitar', 'aria-label': `Eliminar ${p.nombre_comun} del carrito`, onclick: () => hs.quitar(p) },
            iconoPlanta('quitar-hoja'), 'Quitar'),
          enTope ? h('span', { class: 'linea__det', texto: 'Máx. disponible' }) : null)));
    }
    sec.append(h('div', { class: 'subtotal' }, h('span', { texto: 'Subtotal' }), h('span', { texto: formatear(g.subtotalCent) })));
    cuerpo.append(sec);
  }
  pie.append(
    h('div', { class: 'total' }, h('span', { texto: 'Total general' }), h('span', { texto: formatear(totales.totalCent) })),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn btn--primario', id: 'btn-checkout', onclick: hs.checkout },
        iconoPlanta('arbol-check'), 'Reservar pedido'),
      h('button', { type: 'button', class: 'btn', onclick: hs.vaciar },
        iconoPlanta('podar'), 'Vaciar')));
}

// ---------- Ficha técnica (modal) ----------
export function renderFicha(cont, p, v, { alAgregar }) {
  vaciar(cont);
  const agotado = p.stock <= 0;
  cont.append(h('div', { class: 'ficha' },
    h('h2', { id: 'modal-titulo', tabindex: '-1', texto: p.nombre_comun }),
    imagen(p.imagen_url, `Foto de ${p.nombre_comun}`, 'tarjeta__img'),
    p.descripcion ? h('p', { texto: p.descripcion }) : null,
    h('h3', { texto: 'Cuidados' }),
    h('dl', {},
      p.nombre_cientifico ? [h('dt', { texto: 'Nombre científico' }), h('dd', { texto: p.nombre_cientifico })] : null,
      h('dt', { texto: 'Categoría' }), h('dd', { texto: p.categoria }),
      h('dt', { texto: 'Luz' }), h('dd', { texto: p.luz }),
      h('dt', { texto: 'Riego' }), h('dd', { texto: p.riego }),
      h('dt', { texto: 'Mascotas' }), h('dd', { texto: p.pet_friendly === true ? 'Apta para mascotas' : p.pet_friendly === false ? 'Tóxica para mascotas' : 'Sin información' }),
      h('dt', { texto: 'Precio' }), h('dd', { texto: formatear(Math.round(p.precio * 100)) }),
      h('dt', { texto: 'Stock' }), h('dd', { texto: agotado ? 'Agotado' : `${p.stock} unidades` })),
    h('h3', { texto: 'Vivero' }),
    v ? h('dl', {},
      h('dt', { texto: 'Nombre' }), h('dd', { texto: v.nombre }),
      h('dt', { texto: 'Zona' }), h('dd', { texto: v.zona }),
      h('dt', { texto: 'Teléfono' }), h('dd', { texto: v.telefono }),
      v.horario ? [h('dt', { texto: 'Horario' }), h('dd', { texto: v.horario })] : null) : null,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn btn--primario', disabled: agotado, onclick: () => alAgregar(p) },
        iconoPlanta(agotado ? 'hoja-seca' : 'brote-mas'), agotado ? 'Agotado' : 'Agregar al carrito'))));
}

// ---------- Checkout ----------
function campoTexto(id, etiqueta, attrs = {}) {
  return h('div', { class: 'campo' },
    h('label', { for: id, texto: etiqueta }),
    h('input', { id, name: id, type: 'text', maxlength: '80', 'aria-describedby': `${id}-err`, ...attrs }),
    h('p', { class: 'error', id: `${id}-err` }));
}

export function renderCheckout(cont, totales, { alEnviar }) {
  vaciar(cont);
  const form = h('form', { id: 'form-checkout', novalidate: true, onsubmit: (e) => { e.preventDefault(); alEnviar(new FormData(form)); } },
    campoTexto('c-nombre', 'Nombre completo', { autocomplete: 'name', required: true }),
    campoTexto('c-contacto', 'Teléfono o correo electrónico', { autocomplete: 'off', required: true }),
    h('fieldset', { 'aria-describedby': 'c-modalidad-err' },
      h('legend', { texto: 'Modalidad de entrega' }),
      h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'modalidad', value: 'retiro' }), ' Retiro en vivero'),
      h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'modalidad', value: 'envio' }), ' Envío a domicilio'),
      h('p', { class: 'error', id: 'c-modalidad-err' })),
    h('p', { class: 'nota', texto: `Total a reservar: ${formatear(totales.totalCent)} (sin pago real).` }),
    h('div', { class: 'acciones' },
      h('button', { type: 'submit', class: 'btn btn--primario' },
        iconoPlanta('arbol-check'), 'Confirmar reserva')));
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

/** Animación de confirmación: árbol creciendo y floreciendo */
function crearAnimacionArbol() {
  const arbolSvg = svgEl('svg', {
    class: 'anim-arbol-ok',
    viewBox: '0 0 96 96',
    'aria-hidden': 'true',
    focusable: 'false',
  },
    svgEl('ellipse', { cx: '48', cy: '86', rx: '28', ry: '5', fill: '#cde4d2' }),
    svgEl('path', {
      class: 'anim-arbol-ok__tronco',
      d: 'M44 85V48h8v37h-8ZM46 58l-9-8 3-3 8 7Zm4-4 9-8-3-3-8 7Z',
      fill: '#7c4a21',
    }),
    svgEl('circle', { class: 'anim-arbol-ok__copa-base', cx: '48', cy: '44', r: '18', fill: '#1d4d2c' }),
    svgEl('circle', { class: 'anim-arbol-ok__copa-izq', cx: '33', cy: '42', r: '14', fill: '#256a3a' }),
    svgEl('circle', { class: 'anim-arbol-ok__copa-der', cx: '63', cy: '42', r: '14', fill: '#256a3a' }),
    svgEl('circle', { class: 'anim-arbol-ok__copa-cima', cx: '48', cy: '27', r: '15', fill: '#2f8549' }),
    svgEl('circle', { class: 'anim-arbol-ok__destello', cx: '36', cy: '33', r: '3', fill: '#f6d365' }),
    svgEl('circle', { class: 'anim-arbol-ok__destello', cx: '60', cy: '35', r: '2.8', fill: '#f6d365' }),
    svgEl('circle', { class: 'anim-arbol-ok__destello', cx: '48', cy: '20', r: '3.2', fill: '#fff4d6' }));
  return h('div', { class: 'confirmacion-arbol' }, arbolSvg);
}

// ---------- Comprobante ----------
export function renderComprobante(cont, c, { alDescargar, alImprimir, alCerrar }) {
  vaciar(cont);
  cont.append(
    crearAnimacionArbol(),
    h('h2', { id: 'modal-titulo', tabindex: '-1', texto: '¡Reserva registrada!' }),
    h('div', { class: 'comprobante' },
      h('p', { texto: 'Código de reserva' }),
      h('p', { class: 'codigo', texto: c.codigo }),
      h('p', { texto: `Fecha: ${new Date(c.fecha).toLocaleString('es-BO')}` }),
      h('p', { texto: `Cliente: ${c.cliente.nombre}` }),
      h('p', { texto: `Contacto: ${c.cliente.contacto}` }),
      h('p', { texto: `Modalidad: ${c.cliente.modalidad === 'retiro' ? 'Retiro en vivero' : 'Envío a domicilio'}` }),
      c.grupos.map((g) => h('section', { class: 'grupo', 'aria-label': g.vivero.nombre },
        h('h3', { class: 'grupo__titulo', texto: `${g.vivero.nombre} · ${g.vivero.zona}` }),
        h('p', { class: 'linea__det', texto: `Tel. ${g.vivero.telefono}` }),
        g.lineas.map((l) => h('div', { class: 'subtotal' }, h('span', { texto: `${l.cantidad} × ${l.nombre}` }), h('span', { texto: formatear(l.subtotalCent) }))),
        h('div', { class: 'subtotal' }, h('strong', { texto: 'Subtotal' }), h('strong', { texto: formatear(g.subtotalCent) })))),
      h('div', { class: 'total' }, h('span', { texto: 'Total' }), h('span', { texto: formatear(c.totalCent) })),
      h('p', { class: 'nota', texto: 'Reserva simulada: no se realizó ningún pago ni se descontó stock.' })),
    h('div', { class: 'acciones no-imprimir' },
      h('button', { type: 'button', class: 'btn', onclick: alDescargar }, iconoPlanta('descargar'), 'Descargar (.txt)'),
      h('button', { type: 'button', class: 'btn', onclick: alImprimir }, iconoPlanta('imprimir'), 'Imprimir'),
      h('button', { type: 'button', class: 'btn btn--primario', onclick: alCerrar }, iconoPlanta('ver-hoja'), 'Seguir comprando')));
}
