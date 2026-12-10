import { esAdmin, usuarioActual } from './auth.js';
import { aCentavos, formatear } from './cart.js';
import { PAGOS } from './checkout.js';
import { aceptaReservas } from './directorio.js';
import { normalizar } from './filters.js';
import { h, vaciar } from './ui.js';
import { anunciar } from './a11y.js';
import * as Avisos from './notifications.js';
import * as Ventas from './ventas.js';

const $ = id => document.getElementById(id);
export function iniciarVentas({ state, obtenerCatalogo, actualizar, verComprobante }) {
  const form = $('form-venta');
  const error = $('v-error');
  const boton = $('v-confirmar');
  const items = new Map();
  let ocupado = false;
  const habilitado = () => esAdmin() && !$('vista-admin').hidden;

  $('v-pagos').append(...Object.entries(PAGOS).map(([valor, texto]) =>
    h('label', { class: 'checkout-opcion' }, h('input', { type: 'radio', name: 'pago', value: valor, required: true }), texto)));

  function actualizarImportes() {
    let total = 0;
    for (const fila of $('v-lineas').querySelectorAll('[data-producto]')) {
      const p = state.plantasPorId.get(fila.dataset.producto);
      const cantidad = items.get(fila.dataset.producto);
      const subtotal = p && Number.isSafeInteger(cantidad) && cantidad > 0 ? aCentavos(p.precio) * cantidad : 0;
      fila.lastElementChild.textContent = formatear(subtotal);
      total += subtotal;
    }
    $('v-total').value = formatear(total);
  }

  function renderLineas() {
    const contenedor = $('v-lineas');
    vaciar(contenedor);
    contenedor.hidden = !items.size;
    if (!items.size) { actualizarImportes(); return; }
    const filas = [...items].map(([id, cantidad]) => {
      const p = state.plantasPorId.get(id);
      const nombre = p?.nombre_comun ?? 'Producto no disponible';
      const input = h('input', {
        type: 'number', min: 1, max: p?.stock ?? 0, step: 1, value: Number.isFinite(cantidad) ? cantidad : '',
        'aria-label': `Cantidad de ${nombre}`,
        oninput: e => {
          if (!habilitado() || ocupado) return;
          items.set(id, e.currentTarget.valueAsNumber); error.textContent = ''; actualizarImportes();
        },
      });
      return h('tr', { 'data-producto': id },
        h('th', { scope: 'row' }, nombre, h('small', { texto: p?.codigo })),
        h('td', { texto: p?.stock ?? '—' }), h('td', {}, input),
        h('td', {}, h('button', { class: 'btn btn--peligro admin-accion', type: 'button',
          texto: 'Quitar', 'aria-label': `Quitar ${nombre}`, onclick: () => {
            if (!habilitado() || ocupado) return;
            items.delete(id); renderLineas(); $('v-buscar').focus();
          } })),
        h('td', { class: 'admin-numero' }));
    });
    contenedor.append(h('table', {},
      h('thead', {}, h('tr', {}, ['Producto', 'Stock', 'Cantidad', 'Acción', 'Importe']
        .map(texto => h('th', { scope: 'col', texto })))),
      h('tbody', {}, filas)));
    actualizarImportes();
  }

  function renderResultados() {
    if (!habilitado()) return;
    const cont = $('v-resultados');
    const viveroId = $('v-sucursal').value;
    const abierto = aceptaReservas(state.viverosPorId.get(viveroId));
    const filtro = normalizar($('v-buscar').value);
    const lista = abierto ? state.plantas.filter(p => p.vivero_id === viveroId &&
      normalizar(`${p.codigo} ${p.nombre_comun}`).includes(filtro)) : [];
    $('v-resultados-resumen').textContent = !viveroId ? 'Selecciona una sucursal para consultar sus productos.'
      : !abierto ? 'Esta sucursal no admite ventas.' : `${lista.length} ${lista.length === 1 ? 'producto encontrado' : 'productos encontrados'}`;
    vaciar(cont);
    cont.hidden = !lista.length;
    for (const p of lista) {
      cont.append(h('div', { class: 'venta-resultado' },
        h('div', {}, h('strong', { texto: p.nombre_comun }), h('p', { class: 'nota', texto: `${p.codigo} · Stock: ${p.stock} · ${formatear(aCentavos(p.precio))}` })),
        h('button', { type: 'button', class: 'btn admin-accion', texto: 'Agregar', disabled: p.stock === 0,
          'aria-label': `Agregar ${p.nombre_comun} a la venta`, onclick: () => {
            if (!habilitado() || ocupado || p.vivero_id !== $('v-sucursal').value) return;
            const cantidad = items.get(p.planta_id);
            if (cantidad === undefined || !Number.isSafeInteger(cantidad) || cantidad < 1) items.set(p.planta_id, 1);
            else if (cantidad < p.stock) items.set(p.planta_id, cantidad + 1);
            else { error.textContent = `Solo hay ${p.stock} unidades de ${p.nombre_comun}.`; return; }
            error.textContent = ''; renderLineas();
          } })));
    }
  }

  function refrescar() {
    if (!habilitado()) return;
    const select = $('v-sucursal');
    const actual = select.value;
    const abiertas = state.viveros.filter(aceptaReservas);
    const anterior = state.viverosPorId.get(actual);
    select.replaceChildren(h('option', { value: '', texto: 'Selecciona una sucursal' }),
      ...abiertas.map(v => h('option', { value: v.vivero_id, texto: v.nombre })));
    if (anterior && !aceptaReservas(anterior)) select.append(h('option', { value: actual, texto: anterior.nombre + ' (sin ventas)', disabled: true }));
    select.value = anterior ? actual : '';
    renderResultados();
    renderLineas();
  }

  function limpiar() {
    form.reset();
    items.clear();
    error.textContent = '';
    vaciar($('v-resultados')); $('v-resultados').hidden = true;
    $('v-resultados-resumen').textContent = '';
    renderLineas();
  }

  $('v-sucursal').addEventListener('change', () => {
    const teniaProductos = items.size > 0;
    items.clear();
    error.textContent = teniaProductos ? 'Se retiraron los productos de la sucursal anterior.' : '';
    $('v-buscar').value = '';
    refrescar();
  });
  $('v-buscar').addEventListener('input', renderResultados);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!habilitado() || ocupado) return;
    error.textContent = '';
    const solicitud = {
      codigo: Ventas.codigoVenta(), viveroId: $('v-sucursal').value, nombre: $('v-nombre').value,
      contacto: $('v-contacto').value, pago: new FormData(form).get('pago'),
      items: [...items].map(([planta_id, cantidad]) => ({ planta_id, cantidad })),
    };
    const previa = Ventas.cotizar(solicitud, state);
    if (!previa.ok) { error.textContent = previa.error; return; }
    const admin = usuarioActual();
    ocupado = boton.disabled = true;
    try {
      const unidades = solicitud.items.reduce((total, item) => total + item.cantidad, 0);
      const confirmar = await Avisos.confirmar('¿Confirmar venta en local?', {
        texto: `${previa.vivero.nombre} · ${solicitud.items.length} productos / ${unidades} unidades · ${formatear(previa.totales.totalCent)} · ${PAGOS[solicitud.pago]}. La venta descontará existencias.`,
        etiqueta: 'Registrar venta', foco: null,
      });
      if (!confirmar.isConfirmed || !habilitado() || usuarioActual() !== admin) return;
      const resultado = await Ventas.registrar(solicitud, previa, obtenerCatalogo);
      if (!habilitado() || usuarioActual() !== admin) return;
      if (!resultado.ok) {
        actualizar();
        error.textContent = resultado.error;
        if (Avisos.disponible()) await Avisos.error('Venta no registrada', { texto: resultado.error, foco: null });
        return;
      }
      limpiar(); actualizar();
      if (Avisos.disponible()) await Avisos.exito('Venta registrada', { texto: resultado.venta.codigo, foco: null });
      else anunciar(`Venta registrada. Código ${resultado.venta.codigo}.`);
      if (habilitado() && usuarioActual() === admin) verComprobante(resultado.venta, $('gestion-ventas').querySelector('summary'));
    } finally {
      ocupado = boton.disabled = false;
      if (habilitado() && document.activeElement === document.body) boton.focus({ preventScroll: true });
    }
  });
  return { refrescar, limpiar };
}
