import { cargarDatosBase, construirCatalogo, motivoInvalida, cargarSucursales } from './api.js';
import { iniciarMapa } from './mapa.js';
import { aceptaReservas, construirDirectorio, directorioVacio, leerDirectorio } from './directorio.js';
import { iniciarDirectorio } from './directorio-admin.js';
import { CLAVES, leer, guardar } from './storage.js';
import { state, setState, suscribir } from './state.js';
import { filtrar, debounce } from './filters.js';
import * as Cart from './cart.js';
import * as Checkout from './checkout.js';
import * as UI from './ui.js';
import * as Modal from './modal.js';
import { anunciar } from './a11y.js';
import * as Admin from './admin.js';
import * as Orders from './orders.js';
import * as OrdersUI from './orders-ui.js';
import { iniciarAuth, esAdmin, usuarioActual } from './auth.js';
import * as Notificaciones from './notifications.js';
import * as Ventas from './ventas.js';
import { iniciarVentas } from './ventas-ui.js';

const $ = (id) => document.getElementById(id);
let base = { viveros: [], plantas: [] };
let avisoPersistenciaMostrado = false;
let gestionDirectorio;
let gestionVentas;
const escritorio = window.matchMedia('(min-width: 1024px)');

// ---------- Carga ----------
async function cargar() {
  setState({ cargando: true, error: null });
  try {
    const { viveros, plantas, retiradas } = await cargarDatosBase();
    // Inventario y operaciones existentes conservan las referencias retiradas de la exhibición.
    base = { viveros, plantas: [...plantas, ...retiradas] };
    reconstruirCatalogo();
    setState({ cargando: false });
  } catch (err) {
    console.error('[main] Falló la carga del catálogo (ERR-01):', err);
    setState({ cargando: false, error: 'No pudimos cargar el catálogo. Revisa tu conexión o que el servidor local esté activo.' });
  }
}

function catalogoConStock(stock, cambios) {
  const custom = leer(CLAVES.custom, []);
  const { viveros, plantas, categorias } = construirCatalogo(base.viveros, base.plantas, custom, cambios);
  for (let i = 0; i < plantas.length; i++) {
    const cantidad = stock[plantas[i].planta_id];
    if (Number.isSafeInteger(cantidad) && cantidad >= 0) plantas[i] = { ...plantas[i], stock: cantidad };
  }
  return { viveros, plantas, categorias };
}

function catalogoParaVenta(stock) {
  const cambios = leerDirectorio();
  return cambios && catalogoConStock(stock, cambios);
}

function reconstruirCatalogo() {
  const { viveros, plantas, categorias } = catalogoConStock(Ventas.leerControl()?.existencias ?? {}, leerDirectorio() ?? directorioVacio());
  const guardado = leer(CLAVES.carrito, null);
  const crudos = guardado && Array.isArray(guardado.items) ? guardado.items : [];
  const { items, avisos } = Cart.reconciliar(crudos, new Map(plantas.map((p) => [p.planta_id, p])), new Map(viveros.map(v => [v.vivero_id, v])));
  const fichaId = !$('modal-overlay').hidden && $('modal-contenido').querySelector('.ficha')?.dataset.producto;
  const fichaAnterior = state.plantasPorId.get(fichaId);
  const filtros = { ...state.filtros };
  if (!viveros.some(v => v.vivero_id === filtros.viveroId && v.activo)) filtros.viveroId = '';
  const idsPublicos = new Set(viveros.filter(v => v.activo).map(v => v.vivero_id));
  if (!categorias.some(c => c.id === filtros.categoria && (c.activa || plantas.some(p => !p.fuera_catalogo && p.categoria === c.id && idsPublicos.has(p.vivero_id))))) filtros.categoria = '';
  const cambioFiltro = filtros.categoria !== state.filtros.categoria || filtros.viveroId !== state.filtros.viveroId;
  setState({ viveros, plantas, categorias, carrito: items, filtros, paginaCatalogo: cambioFiltro ? 1 : state.paginaCatalogo });
  poblarFiltros();
  if (esAdmin() && !$('vista-admin').hidden) refrescarGestion();
  refrescarPedidos();
  mostrarBloqueoCheckout(totalesActuales());
  if (fichaAnterior) {
    const fichaActual = state.plantasPorId.get(fichaId);
    if (!fichaActual || !state.viverosPorId.get(fichaActual.vivero_id)?.activo) Modal.cerrar();
    else renderFicha(fichaActual);
  }
  const infoViveros = $('nosotros-viveros');
  if (infoViveros) {
    const activos = state.viveros.filter((v) => v.activo).length;
    infoViveros.textContent = activos === 1
      ? 'Actualmente conectamos 1 sucursal activa en nuestra red.'
      : `Actualmente conectamos ${activos} sucursales activas en nuestra red.`;
  }
  if (avisos.length) avisos.forEach((a) => UI.mostrarAviso($('avisos'), a));
  if (avisos.length || crudos.some((it, i) => it?.vivero_id !== items[i]?.vivero_id) || crudos.length !== items.length) persistirCarrito();
}

// ---------- Persistencia ----------
function persistirCarrito() {
  const r = guardar(CLAVES.carrito, Cart.serializar(state.carrito));
  if (!r.ok && !avisoPersistenciaMostrado) {
    avisoPersistenciaMostrado = true;
    UI.mostrarAviso($('avisos'), 'No se pudo guardar el carrito en este navegador. Seguirá disponible solo mientras la página esté abierta.', 'error');
  }
}

// ---------- Filtros ----------
function poblarFiltros() {
  const sv = $('f-vivero'), sc = $('f-categoria');
  const { viveroId: vv, categoria: vc } = state.filtros;
  UI.vaciar(sv); UI.vaciar(sc);
  sv.append(UI.h('option', { value: '', texto: 'Todas las sucursales' }), ...state.viveros.filter(v => v.activo).map((v) => UI.h('option', { value: v.vivero_id, texto: v.nombre })));
  sc.append(UI.h('option', { value: '', texto: 'Todas las categorías' }), ...state.categorias
    .filter(c => c.activa || state.plantas.some(p => !p.fuera_catalogo && p.categoria === c.id && state.viverosPorId.get(p.vivero_id)?.activo))
    .map(c => UI.h('option', { value: c.id, texto: c.nombre })));
  sv.value = vv; sc.value = vc;
}

function leerFiltros() {
  const filtros = { texto: $('f-texto').value, viveroId: $('f-vivero').value, categoria: $('f-categoria').value, soloStock: $('f-stock').checked };
  if (Object.keys(filtros).some(clave => filtros[clave] !== state.filtros[clave])) {
    setState({ filtros, paginaCatalogo: 1 });
  }
}
const leerFiltrosDebounced = debounce(leerFiltros, 200);

function limpiarFiltros() {
  $('filtros').reset();
  leerFiltros();
  $('f-texto').focus();
}

// ---------- Acciones de carrito ----------
function aplicarCarrito(items, foco) {
  setState({ carrito: items });
  persistirCarrito();
  if (foco) restaurarFoco(foco);
}
function restaurarFoco({ id, accion, alt }) {
  requestAnimationFrame(() => {
    const el = document.querySelector(`#carrito [data-id="${id}"][data-accion="${accion}"]:not([disabled])`)
      ?? (alt && document.querySelector(`#carrito [data-id="${id}"][data-accion="${alt}"]:not([disabled])`))
      ?? $('carrito-titulo');
    el?.focus();
  });
}

function agregarAlCarrito(p) {
  p = state.plantasPorId.get(p.planta_id);
  if (!p) { anunciar('El producto ya no está disponible.'); return; }
  if (!sucursalAdmiteReservas(p.vivero_id)) return;
  const r = Cart.agregar(state.carrito, p);
  if (r.resultado === 'agotado') { anunciar(`${p.nombre_comun} está agotada.`); return; }
  if (r.resultado === 'tope') {
    const m = `Ya tienes el máximo disponible de ${p.nombre_comun} (${p.stock}).`;
    anunciar(m); UI.mostrarAviso($('avisos'), m);
    return;
  }
  aplicarCarrito(r.items);
  const cont = $('contador-carrito');
  if (cont) {
    cont.classList.remove('contador--brote');
    void cont.offsetWidth;
    cont.classList.add('contador--brote');
  }
  anunciar(`${p.nombre_comun} agregada al carrito.`);
}

const handlersCarrito = {
  mas: (p) => {
    if (!sucursalAdmiteReservas(p.vivero_id)) return;
    const r = Cart.incrementar(state.carrito, p);
    aplicarCarrito(r.items, { id: p.planta_id, accion: 'mas', alt: 'menos' });
  },
  menos: (p) => {
    const antes = state.carrito.length;
    const items = Cart.decrementar(state.carrito, p.planta_id);
    aplicarCarrito(items, { id: p.planta_id, accion: 'menos' });
    if (items.length < antes) anunciar(`${p.nombre_comun} eliminada del carrito.`);
    if (!items.length) anunciar('Carrito vacío.');
  },
  quitar: (p) => {
    aplicarCarrito(Cart.eliminar(state.carrito, p.planta_id));
    anunciar(state.carrito.length ? `${p.nombre_comun} eliminada del carrito.` : 'Carrito vacío.');
    $('carrito-titulo').focus();
  },
  vaciar: () => { aplicarCarrito([]); anunciar('Carrito vacío.'); $('carrito-titulo').focus(); },
  checkout: abrirCheckout,
};

// ---------- Drawer del carrito (< 1024px) ----------
function abrirCarrito() {
  const c = $('carrito');
  c.classList.add('abierto');
  c.setAttribute('role', 'dialog');
  c.setAttribute('aria-modal', 'true');
  $('backdrop').hidden = false;
  Modal.abrir({ dialogo: c, titulo: $('carrito-titulo'), trigger: $('btn-carrito'), alCerrar: ocultarCarrito });
}
function ocultarCarrito() {
  const c = $('carrito');
  c.classList.remove('abierto');
  c.removeAttribute('role');
  c.removeAttribute('aria-modal');
  $('backdrop').hidden = true;
}

// ---------- Modal genérico ----------
function abrirModal(trigger) {
  if (Modal.hayModalAbierto()) Modal.cerrar({restaurarFoco:false});
  $('modal-overlay').hidden = false;
  Modal.abrir({ dialogo: $('modal'), titulo: $('modal-titulo'), trigger, alCerrar: () => {
    $('modal-overlay').hidden = true;
  } });
}

function renderFicha(p) {
  UI.renderFicha($('modal-contenido'), p, state.viverosPorId.get(p.vivero_id), { alAgregar: agregarAlCarrito });
}

function abrirFicha(p, trigger) {
  renderFicha(p);
  abrirModal(trigger);
}

function totalesActuales() { return Cart.calcularTotales(state.carrito, state.plantasPorId, state.viverosPorId); }

function sucursalAdmiteReservas(id) {
  const datos = leerDirectorio();
  if (datos && aceptaReservas(construirDirectorio(base.viveros, datos).viveros.find(v => v.vivero_id === id))) return true;
  const mensaje = 'Esta sucursal no admite nuevas reservas.';
  anunciar(mensaje);
  UI.mostrarAviso($('avisos'), mensaje);
  reconstruirCatalogo();
  return false;
}

function mostrarBloqueoCheckout(totales, error = '') {
  const zona = $('checkout-operacion');
  if (!zona) return;
  const bloqueadas = totales.grupos.filter(g => !aceptaReservas(g.vivero)).map(g => g.vivero?.nombre ?? 'Sucursal no disponible');
  const texto = error || (bloqueadas.length ? `Reserva bloqueada. Retira del carrito los productos de: ${bloqueadas.join(', ')}.` : '');
  zona.textContent = texto;
  $('form-checkout').querySelector('[type=submit]').disabled = !!texto;
}

function abrirCheckout() {
  if (!state.carrito.length) return;
  const trigger = escritorio.matches ? $('btn-checkout') : $('btn-carrito');
  const totales = totalesActuales();
  UI.renderCheckout($('modal-contenido'), totales, { alEnviar: enviarCheckout, usuario: usuarioActual() });
  mostrarBloqueoCheckout(totales);
  abrirModal(trigger);
}

let mostrandoReserva = false;
async function enviarCheckout(fd) {
  if (mostrandoReserva) return;
  const persistencia = $('checkout-persistencia');
  persistencia.textContent = '';
  const v = Checkout.validar({ nombre: fd.get('c-nombre'), contacto: fd.get('c-contacto'), modalidad: fd.get('modalidad') });
  UI.mostrarErroresCheckout(v.errores);
  if (!v.valido) return;
  const form = $('form-checkout');
  const usuario = usuarioActual();
  const registrar = () => {
    if (form !== $('form-checkout') || $('modal-overlay').hidden || usuarioActual() !== usuario) return {};
    const datos = leerDirectorio();
    if (!datos) return { bloqueo: 'No se pudo verificar el estado de las sucursales.' };
    const { viveros } = construirDirectorio(base.viveros, datos);
    const totales = Cart.calcularTotales(state.carrito, state.plantasPorId, new Map(viveros.map(v => [v.vivero_id, v])));
    const suspendidas = totales.grupos.filter(g => !aceptaReservas(g.vivero));
    if (suspendidas.length) return { bloqueo: `Reserva bloqueada: ${suspendidas.map(g => g.vivero?.nombre ?? 'Sucursal no disponible').join(', ')}. Retira los productos afectados del carrito.`, totales };
    if (!totales.grupos.length) return { bloqueo: 'El carrito está vacío.' };
    const comp = Checkout.crearComprobante(v.datos, totales);
    return { comp, r: Orders.registrar(comp) };
  };
  mostrandoReserva = true;
  let resultado;
  try { resultado = navigator.locks ? await navigator.locks.request(CLAVES.directorio, registrar) : registrar(); }
  catch { resultado = { bloqueo: 'No se pudo verificar la disponibilidad para esta reserva.' }; }
  finally { mostrandoReserva = false; }
  const { comp, r, bloqueo, totales } = resultado;
  if (bloqueo) {
    reconstruirCatalogo();
    mostrarBloqueoCheckout(totales ?? totalesActuales(), bloqueo);
    return;
  }
  if (!r) return;
  if (!r.ok) {
    const mensaje = 'No se pudo guardar la reserva. Tu carrito y tus datos se conservan. Inténtalo nuevamente.';
    persistencia.textContent = mensaje;
    if (Notificaciones.disponible()) {
      mostrandoReserva = true;
      const foco = document.activeElement;
      Modal.cerrar({ restaurarFoco: false });
      try { await Notificaciones.error('No se pudo guardar la reserva', { texto: mensaje, foco: null }); }
      finally {
        abrirModal($('btn-checkout') ?? $('btn-carrito'));
        if ($('modal').contains(foco)) foco.focus();
        mostrandoReserva = false;
      }
    }
    return;
  }
  mostrandoReserva = true;
  aplicarCarrito([]);
  Modal.cerrar({ restaurarFoco: false });
  const mensaje = `Reserva registrada. Código ${comp.codigo}.`;
  try {
    if (Notificaciones.disponible()) await Notificaciones.exito('Reserva registrada', { texto: `Código ${comp.codigo}`, foco: null });
    else anunciar(mensaje);
  } finally {
    UI.renderComprobante($('modal-contenido'), comp, {
      alDescargar: () => descargar(comp),
      alImprimir: () => imprimir(comp),
      alCerrar: () => Modal.cerrar(),
    });
    abrirModal($('btn-carrito').offsetParent ? $('btn-carrito') : $('contenido'));
    mostrandoReserva = false;
  }
}

function imprimir(comp) {
  const contenedor = $('impresion-reserva');
  contenedor.replaceChildren(UI.crearComprobante(comp));
  document.body.classList.add('imprimiendo-reserva');
  try { window.print(); } catch (error) { limpiarImpresion(); throw error; }
}

function limpiarImpresion() {
  document.body.classList.remove('imprimiendo-reserva');
  $('impresion-reserva').replaceChildren();
}

function descargar(comp) {
  const blob = new Blob([Checkout.comprobanteATexto(comp, Cart.formatear)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = UI.h('a', { href: url, download: `${comp.codigo}.txt` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Render ----------
const FILAS_CATALOGO = 4;
let columnasCatalogo;

function leerColumnasCatalogo() {
  return Number(getComputedStyle($('catalogo')).getPropertyValue('--columnas-catalogo')) || 1;
}

function cambiarPagina(delta) {
  setState({ paginaCatalogo: state.paginaCatalogo + delta });
  if ($('vista-catalogo').hidden) return;
  const titulo = $('t-catalogo');
  titulo.focus({ preventScroll: true });
  titulo.scrollIntoView({ block: 'start' });
}

function render() {
  const cat = $('catalogo');
  const estado = $('estado');
  cat.setAttribute('aria-busy', String(state.cargando));
  if (state.cargando || state.error) $('catalogo-paginas').hidden = true;
  if (state.cargando) { UI.renderCarga(estado); UI.vaciar(cat); $('resumen').textContent = ''; }
  else if (state.error) { UI.renderError(estado, state.error, cargar); UI.vaciar(cat); $('resumen').textContent = ''; }
  else {
    const t0 = performance.now();
    const lista = filtrar(state.plantas.filter(p => !p.fuera_catalogo && state.viverosPorId.get(p.vivero_id)?.activo), state.filtros, state.viverosPorId);
    UI.renderComunicados($('comunicados'), state.viveros, state.filtros.viveroId);
    columnasCatalogo = leerColumnasCatalogo();
    const cupo = FILAS_CATALOGO * columnasCatalogo;
    const totalPaginas = Math.max(1, Math.ceil(lista.length / cupo));
    const pagina = Math.min(totalPaginas, Math.max(1, state.paginaCatalogo));
    state.paginaCatalogo = pagina;
    const inicio = (pagina - 1) * cupo;
    const focoCatalogo = cat.contains(document.activeElement) ? document.activeElement.dataset : null;
    UI.renderCatalogo(cat, lista.slice(inicio, inicio + cupo), state.viverosPorId, {
      alVer: abrirFicha, alAgregar: agregarAlCarrito, actualizarStock: esAdmin() ? abrirStock : undefined,
    });
    if (focoCatalogo?.id) {
      const tarjeta = $(`t-${focoCatalogo.id}`)?.closest('.tarjeta');
      const destino = tarjeta?.querySelector(`[data-accion="${focoCatalogo.accion}"]:not([disabled])`);
      (destino ?? tarjeta?.querySelector('[data-accion="ver"]'))?.focus({ preventScroll: true });
    }
    const ms = performance.now() - t0;
    if (ms > 100) console.warn(`[rendimiento] Filtro+render tardó ${ms.toFixed(1)} ms (> 100 ms)`);
    if (lista.length) UI.limpiarEstado(estado); else UI.renderVacio(estado, limpiarFiltros);
    $('resumen').textContent = `${lista.length} ${lista.length === 1 ? 'producto encontrado' : 'productos encontrados'}`;
    $('catalogo-paginas').hidden = totalPaginas === 1;
    const indicador = `Página ${pagina} de ${totalPaginas}`;
    if ($('catalogo-pagina-actual').textContent !== indicador) $('catalogo-pagina-actual').textContent = indicador;
    $('catalogo-anterior').disabled = pagina === 1;
    $('catalogo-siguiente').disabled = pagina === totalPaginas;
  }
  UI.renderCarrito($('carrito-cuerpo'), $('carrito-pie'), totalesActuales(), handlersCarrito);
  const n = Cart.unidades(state.carrito);
  const cont = $('contador-carrito');
  cont.textContent = String(n);
  cont.setAttribute('aria-label', `${n} ${n === 1 ? 'unidad' : 'unidades'} en el carrito`);
}

// ---------- Navegación ----------
function refrescarPedidos() {
  if(!esAdmin() || $('vista-pedidos').hidden) return;
  OrdersUI.renderHistorial(Orders.historial(), Ventas.historialVentas(),
    {ver:verPedido,cancelar:cancelarPedido,viveros:state.viverosPorId});
}
function verPedido(p,trigger) {
  if(!esAdmin())return;
  if (Checkout.esVenta(p)) { verComprobanteVenta(p, trigger); return; }
  OrdersUI.renderDetalle($('modal-contenido'),p,{cerrar:()=>Modal.cerrar(),viveros:state.viverosPorId});abrirModal(trigger);
}

function verComprobanteVenta(venta, trigger) {
  if (!esAdmin()) return;
  UI.renderComprobante($('modal-contenido'), venta, {
    alDescargar: () => descargar(venta), alImprimir: () => imprimir(venta), alCerrar: () => Modal.cerrar(),
  });
  abrirModal(trigger);
}

function cancelarPedido(p,trigger) {
  if(!esAdmin())return;
  const venta = Checkout.esVenta(p);
  const admin = usuarioActual();
  OrdersUI.renderCancelar($('modal-contenido'),p,{cerrar:()=>Modal.cerrar(),confirmar:async motivo=>{
    if (!esAdmin() || usuarioActual() !== admin || Modal.dialogoActivo() !== $('modal')) return;
    if (!motivo.trim()) { $('cancel-error').textContent = venta ? 'Indica el motivo de anulación.' : 'Indica el motivo de cancelación.'; $('cancel-motivo').focus(); return; }
    Modal.cerrar({ restaurarFoco: false });
    const decision = await Notificaciones.confirmar(venta ? '¿Anular esta venta?' : '¿Cancelar esta reserva?', {
      texto: venta ? `${p.codigo}. Se restituirán las unidades vendidas a la sucursal.` : p.codigo,
      etiqueta: venta ? 'Anular venta' : 'Cancelar reserva', peligro: true, foco: null,
    });
    if (usuarioActual() !== admin || $('vista-pedidos').hidden) return;
    if (!decision.isConfirmed) { abrirModal(trigger); $('cancel-motivo').focus(); return; }
    const r = venta ? await Ventas.anular(p.codigo, motivo, catalogoParaVenta) : Orders.cancelar(p.codigo, motivo);
    if (usuarioActual() !== admin || $('vista-pedidos').hidden) return;
    if(!r.ok){abrirModal(trigger);$('cancel-error').textContent=r.error;$('cancel-motivo').focus();return;}
    if (venta) reconstruirCatalogo();
    else refrescarPedidos();
    $('t-pedidos').setAttribute('tabindex','-1');$('t-pedidos').focus();
    const mensaje = venta ? 'Venta anulada. Stock restituido.' : 'Reserva cancelada';
    $('pedidos-msg').textContent += ` · ${mensaje}`;
    if (Notificaciones.disponible()) await Notificaciones.exito(mensaje, { texto: p.codigo });
  }});abrirModal(trigger);
}
function irA(vista) {
  const adm = vista !== 'catalogo';
  if (adm && !esAdmin()) return;
  if (Modal.hayModalAbierto()) Modal.cerrar({ restaurarFoco: false });
  for(const v of ['catalogo','admin','pedidos']){
    $('vista-'+v).hidden=v!==vista;
    $('nav-'+v).removeAttribute('aria-current');
  }
  $('nav-'+vista).setAttribute('aria-current','page');
  document.querySelector('.app').classList.toggle('app--admin',adm);
  $('carrito').hidden=adm;$('btn-carrito').hidden=adm;
  if(vista==='pedidos')refrescarPedidos();
  else {UI.vaciar($('pedidos-tabla'));UI.vaciar($('pedidos-indicadores'));}
  if (vista === 'admin') refrescarGestion();
  $('contenido').focus();
  anunciar(vista==='pedidos'?'Historial de pedidos y ventas':adm?'Gestión de vivero, demostración':'Catálogo de productos');
}

// ---------- Admin ----------
let productoStock;
let registrandoProducto = false;
const viverosActivos = () => state.viveros.filter(v => v.activo);

function refrescarInventario() {
  if (!esAdmin() || $('vista-admin').hidden) return;
  Admin.renderInventario(state.plantas, state.viveros, state.viverosPorId, state.categorias, abrirStock);
}

function refrescarGestion() {
  if (!esAdmin()) return;
  const viveros = viverosActivos();
  Admin.poblarSelects(viveros, state.categorias);
  refrescarInventario();
  Admin.renderAlertas(state.plantas, viveros, state.viverosPorId, abrirStock);
  mostrarStockElegido();
  gestionDirectorio?.listar();
  gestionVentas?.refrescar();
}

async function enviarAdmin(e) {
  e.preventDefault();
  if (!esAdmin() || registrandoProducto || state.cargando || state.error) return;
  const form = e.currentTarget;
  const msg = $('admin-msg');
  msg.textContent = '';
  const { planta, errores } = Admin.leerFormulario(form, viverosActivos(), state.plantas, state.categorias);
  Admin.mostrarErrores(errores);
  if (Object.keys(errores).length) return;
  const boton = form.querySelector('button[type=submit]');
  const admin = usuarioActual();
  const archivo = $('a-imagen').files[0];
  registrandoProducto = true;
  boton.disabled = true;
  try {
    try {
      planta.imagen_url = await Admin.prepararImagen(archivo);
    } catch (error) {
      if ($('a-imagen').files[0] === archivo) Admin.mostrarErrores({ imagen: error.message });
      return;
    }
    if (usuarioActual() !== admin || $('vista-admin').hidden || $('a-imagen').files[0] !== archivo) return;
    const registrar = () => {
      if (usuarioActual() !== admin || $('vista-admin').hidden || $('a-imagen').files[0] !== archivo) return;
      const custom = leer(CLAVES.custom, []);
      const lista = Array.isArray(custom) ? custom : [];
      const cambios = leerDirectorio();
      if (!cambios) return { ok: false };
      const { plantas, viveros, categorias } = construirCatalogo(base.viveros, base.plantas, lista, cambios);
      if (plantas.some(p => p.codigo === planta.codigo)) { Admin.mostrarErrores({ codigo: 'Este código comercial ya existe.' }); return; }
      if (!viveros.some(v => v.vivero_id === planta.vivero_id && v.activo)) { Admin.mostrarErrores({ vivero: 'La sucursal ya no está activa.' }); return; }
      if (!categorias.some(c => c.id === planta.categoria && c.activa) ||
          motivoInvalida(planta, new Set(viveros.map(v => v.vivero_id)), new Map(categorias.map(c => [c.id, c])))) {
        Admin.mostrarErrores({ categoria: 'Revisa la categoría y sus campos requeridos.' }); return;
      }
      return guardar(CLAVES.custom, [...lista, planta]);
    };
    const r = navigator.locks ? await navigator.locks.request(CLAVES.directorio, registrar) : registrar();
    if (!r) return;
    if (!r.ok) {
      msg.textContent = 'No se pudo guardar el producto. Revisa el espacio disponible en el navegador.';
      if (Notificaciones.disponible()) await Notificaciones.error('No se pudo guardar el producto', { texto: msg.textContent });
      return;
    }
    form.reset(); Admin.limpiarImagen(); reconstruirCatalogo();
    msg.textContent = 'Producto registrado y visible en el catálogo.';
    if (Notificaciones.disponible()) await Notificaciones.exito('Producto registrado', { texto: planta.codigo, foco: $('gestion-registro').querySelector('summary') });
  } finally {
    registrandoProducto = false;
    boton.disabled = false;
  }
}

function abrirStock(producto) {
  if (!esAdmin() || !state.plantasPorId.has(producto.planta_id)) return;
  if ($('vista-admin').hidden) irA('admin');
  productoStock = producto.planta_id;
  $('gestion-inventario').open = true;
  $('form-stock').reset();
  $('stock-msg').textContent = '';
  mostrarStockElegido();
  $('stock-producto').focus();
}

function mostrarStockElegido() {
  const producto = state.plantasPorId.get(productoStock);
  $('form-stock').hidden = !producto;
  if (!producto) return;
  $('stock-producto').textContent = `${producto.nombre_comun} · ${state.viverosPorId.get(producto.vivero_id).nombre}`;
  $('stock-codigo').textContent = `Código comercial: ${producto.codigo} · ${producto.categoriaNombre}`;
  $('stock-actual').textContent = `Stock actual: ${producto.stock} unidades`;
  actualizarPrevisionStock();
}

function actualizarPrevisionStock() {
  const modo = $('stock-modo').value;
  const input = $('stock-cantidad');
  const actual = state.plantasPorId.get(productoStock)?.stock;
  $('stock-etiqueta').textContent = modo === 'reponer' ? 'Unidades a reponer' : 'Nuevo stock total';
  input.min = modo === 'reponer' ? 1 : 0;
  $('stock-resultado').value = Admin.calcularStock(actual, modo, input.valueAsNumber) ?? '—';
}

async function enviarStock(e) {
  e.preventDefault();
  const admin = usuarioActual();
  const producto = state.plantasPorId.get(productoStock);
  if (!esAdmin() || $('vista-admin').hidden || !producto) return;
  const modo = $('stock-modo').value;
  const cantidad = Admin.calcularStock(producto.stock, modo, $('stock-cantidad').valueAsNumber);
  const msg = $('stock-msg');
  if (cantidad === null) {
    msg.textContent = modo === 'reponer' ? 'Ingresa una cantidad entera mayor a 0.' : 'Ingresa un stock entero igual o mayor a 0.';
    $('stock-cantidad').focus();
    return;
  }
  const boton = e.currentTarget.querySelector('button[type=submit]');
  if (boton.disabled) return;
  boton.disabled = true;
  const guardarCambio = () => {
    if (usuarioActual() !== admin || productoStock !== producto.planta_id || $('vista-admin').hidden || !state.plantasPorId.has(productoStock)) return;
    const control = Ventas.leerControl();
    if (!control) { msg.textContent = 'No se pudo verificar el inventario guardado.'; return false; }
    const stockGuardado = control.existencias[producto.planta_id];
    if (Number.isSafeInteger(stockGuardado) && stockGuardado >= 0 && stockGuardado !== producto.stock) {
      reconstruirCatalogo();
      msg.textContent = 'Otra pestaña cambió el stock. Revisa la cantidad resultante y vuelve a confirmar.';
      return;
    }
    control.existencias[producto.planta_id] = cantidad;
    const r = guardar(CLAVES.stock, control);
    if (!r.ok) { msg.textContent = 'No se pudo guardar el ajuste de stock.'; return false; }
    $('stock-cantidad').value = '';
    reconstruirCatalogo();
    msg.textContent = `Inventario actualizado. Stock: ${cantidad} unidades.`;
    return true;
  };
  try {
    const guardado = navigator.locks ? await navigator.locks.request(CLAVES.stock, guardarCambio) : guardarCambio();
    if (guardado && Notificaciones.disponible()) await Notificaciones.exito('Inventario actualizado', { texto: msg.textContent, foco: $('stock-cantidad') });
    if (guardado === false && Notificaciones.disponible()) await Notificaciones.error(msg.textContent, { foco: $('stock-cantidad') });
  } catch {
    msg.textContent = 'No se pudo actualizar el inventario. Vuelve a intentarlo.';
  } finally { boton.disabled = false; }
}

// ---------- Arranque ----------
function iniciar() {
  gestionDirectorio = iniciarDirectorio({ state, obtenerBase: () => base, reconstruir: reconstruirCatalogo, abrirModal, cerrarModal: Modal.cerrar });
  gestionVentas = iniciarVentas({ state, obtenerCatalogo: catalogoParaVenta, actualizar: reconstruirCatalogo, verComprobante: verComprobanteVenta });
  suscribir(render);
  iniciarAuth({ anunciar, notificaciones: Notificaciones, alEntrarAdmin: () => irA('admin'), alCambiar: (user) => {
    $('nav-admin').hidden = user?.rol !== 'admin';
    $('nav-pedidos').hidden = user?.rol !== 'admin';
    if (user?.rol !== 'admin') {
      productoStock = undefined;
      $('form-stock').hidden = true;
      $('form-admin').reset();
      Admin.limpiarImagen();
      Admin.mostrarErrores({});
      $('admin-msg').textContent = '';
      $('stock-msg').textContent = '';
      gestionVentas.limpiar();
    }
    if (user?.rol !== 'admin' && (!$('vista-admin').hidden || !$('vista-pedidos').hidden)) {Modal.cerrar({restaurarFoco:false});irA('catalogo');}
    render();
  } });
  $('filtros').addEventListener('submit', (e) => e.preventDefault());
  $('catalogo-anterior').addEventListener('click', () => cambiarPagina(-1));
  $('catalogo-siguiente').addEventListener('click', () => cambiarPagina(1));
  new ResizeObserver(() => {
    if (!state.cargando && !state.error && columnasCatalogo !== leerColumnasCatalogo()) render();
  }).observe($('catalogo'));
  $('f-texto').addEventListener('input', leerFiltrosDebounced);
  for (const id of ['f-vivero', 'f-categoria', 'f-stock']) $(id).addEventListener('change', leerFiltros);
  $('btn-carrito').addEventListener('click', abrirCarrito);
  $('cerrar-carrito').addEventListener('click', () => Modal.cerrar());
  $('backdrop').addEventListener('click', () => Modal.cerrar());
  $('modal-cerrar').addEventListener('click', () => Modal.cerrar());
  $('modal-overlay').addEventListener('click', (e) => { if (e.target === $('modal-overlay')) Modal.cerrar(); });
  $('nav-catalogo').addEventListener('click', () => irA('catalogo'));
  $('nav-admin').addEventListener('click', () => { if (esAdmin()) irA('admin'); });
  $('nav-pedidos').addEventListener('click',()=>irA('pedidos'));
  $('pedidos-filtros').addEventListener('submit',e=>e.preventDefault());
  $('p-texto').addEventListener('input',refrescarPedidos);
  for(const id of ['p-fecha','p-vivero','p-estado','p-tipo'])$(id).addEventListener('change',refrescarPedidos);
  $('pedidos-filtros').addEventListener('reset',()=>setTimeout(refrescarPedidos,0));
  $('form-admin').addEventListener('submit', enviarAdmin);
  $('a-sugerir').addEventListener('click', () => { if (esAdmin()) Admin.sugerirCodigo(state.plantas); });
  for (const id of ['a-vivero', 'a-categoria']) $(id).addEventListener('change', () => Admin.actualizarFormulario(viverosActivos(), state.categorias));
  $('a-imagen').addEventListener('change', Admin.mostrarVistaPrevia);
  $('a-quitar-imagen').addEventListener('click', () => { Admin.limpiarImagen(); $('a-imagen').focus(); });
  $('inventario-filtros').addEventListener('submit', e => e.preventDefault());
  $('i-texto').addEventListener('input', debounce(refrescarInventario, 200));
  for (const id of ['i-region', 'i-vivero', 'i-categoria', 'i-estado']) $(id).addEventListener('change', refrescarInventario);
  $('stock-modo').addEventListener('change', actualizarPrevisionStock);
  $('stock-cantidad').addEventListener('input', actualizarPrevisionStock);
  $('form-stock').addEventListener('submit', enviarStock);
  window.addEventListener('afterprint', limpiarImpresion);
  $('btn-borrar-custom').addEventListener('click', async () => {
    if (!esAdmin()) return;
    const admin = usuarioActual();
    const decision = await Notificaciones.confirmar('¿Borrar productos de demostración?', {
      texto: 'Se eliminarán los productos registrados en este navegador.', etiqueta: 'Borrar productos', peligro: true,
    });
    const borrar = () => {
      if (usuarioActual() !== admin || $('vista-admin').hidden) return;
      const productos = leer(CLAVES.custom, []);
      if (!Array.isArray(productos)) return { ok: false, error: 'No se pudieron verificar los productos locales.' };
      const idsLocales = new Set(productos.map(p => p?.planta_id));
      const { ok, ventas } = Ventas.historialVentas();
      if (!ok || ventas.some(v => v.estado === 'realizada' && v.grupos.some(g => g.lineas.some(l => idsLocales.has(l.id))))) {
        return { ok: false, error: 'Conserva los productos locales de ventas realizadas para poder restituir el stock si se anulan.' };
      }
      return guardar(CLAVES.custom, []);
    };
    if (!decision.isConfirmed) return;
    const resultado = navigator.locks ? await navigator.locks.request(CLAVES.directorio, borrar) : borrar();
    if (!resultado) return;
    if (!resultado.ok) { $('admin-msg').textContent = resultado.error || 'No se pudieron borrar los productos locales.'; return; }
    reconstruirCatalogo();
    $('admin-msg').textContent = 'Productos de demostración eliminados.';
    if (Notificaciones.disponible()) await Notificaciones.exito('Productos de demostración eliminados');
  });
  escritorio.addEventListener('change', (e) => { if (e.matches && Modal.dialogoActivo() === $('carrito')) Modal.cerrar({ restaurarFoco: false }); });

  // RF-010 / ERR-04: sincronización entre pestañas
  window.addEventListener('storage', (e) => {
    if(e.key===null||e.key===CLAVES.pedidos||e.key===CLAVES.reserva)refrescarPedidos();
    if (e.key !== null && ![CLAVES.carrito, CLAVES.custom, CLAVES.stock, CLAVES.directorio].includes(e.key)) return;
    if (state.cargando || state.error) return;
    reconstruirCatalogo();
    anunciar('Los datos se actualizaron desde otra pestaña.');
  });

  cargar();
  cargarSucursales().then((sucursales) => {
    if (!sucursales.length) return;
    iniciarMapa({ select: $('m-sucursal'), iframe: $('mapa-frame'), detalle: $('mapa-detalle'), sucursales });
    $('panel-mapa').hidden = false;
  });
}

iniciar();
