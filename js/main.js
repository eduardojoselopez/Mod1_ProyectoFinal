import { cargarDatosBase, construirCatalogo, CATEGORIAS } from './api.js';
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

const $ = (id) => document.getElementById(id);
let base = { viveros: [], plantas: [] };
let avisoPersistenciaMostrado = false;
const escritorio = window.matchMedia('(min-width: 1024px)');

// ---------- Carga ----------
async function cargar() {
  setState({ cargando: true, error: null });
  try {
    base = await cargarDatosBase();
    reconstruirCatalogo();
    setState({ cargando: false });
  } catch (err) {
    console.error('[main] Falló la carga del catálogo (ERR-01):', err);
    setState({ cargando: false, error: 'No pudimos cargar el catálogo. Revisa tu conexión o que el servidor local esté activo.' });
  }
}

function reconstruirCatalogo() {
  const custom = leer(CLAVES.custom, []);
  const { viveros, plantas } = construirCatalogo(base.viveros, base.plantas, custom);
  const stock = leer(CLAVES.stock, {}) ?? {};
  for (let i = 0; i < plantas.length; i++) {
    const cantidad = stock[plantas[i].planta_id];
    if (Number.isSafeInteger(cantidad) && cantidad >= 0) plantas[i] = { ...plantas[i], stock: cantidad };
  }
  const guardado = leer(CLAVES.carrito, null);
  const crudos = guardado && Array.isArray(guardado.items) ? guardado.items : [];
  const { items, avisos } = Cart.reconciliar(crudos, new Map(plantas.map((p) => [p.planta_id, p])));
  const fichaId = !$('modal-overlay').hidden && $('modal-contenido').querySelector('.ficha')?.dataset.producto;
  const fichaAnterior = state.plantasPorId.get(fichaId);
  setState({ viveros, plantas, carrito: items });
  poblarFiltros();
  if (esAdmin() && !$('vista-admin').hidden) refrescarGestion();
  if (fichaAnterior) {
    const fichaActual = state.plantasPorId.get(fichaId);
    if (!fichaActual) Modal.cerrar();
    else if (fichaActual.stock !== fichaAnterior.stock) renderFicha(fichaActual);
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
  const vv = sv.value, vc = sc.value;
  UI.vaciar(sv); UI.vaciar(sc);
  sv.append(UI.h('option', { value: '', texto: 'Todas las sucursales' }), ...state.viveros.filter(v => v.activo).map((v) => UI.h('option', { value: v.vivero_id, texto: v.nombre })));
  sc.append(UI.h('option', { value: '', texto: 'Todas las categorías' }), ...CATEGORIAS.map((c) => UI.h('option', { value: c, texto: c })));
  sv.value = vv; sc.value = vc;
}

function leerFiltros() {
  setState({ filtros: { texto: $('f-texto').value, viveroId: $('f-vivero').value, categoria: $('f-categoria').value, soloStock: $('f-stock').checked } });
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
  const r = Cart.agregar(state.carrito, p);
  if (r.resultado === 'agotado') { anunciar(`${p.nombre_comun} está agotada.`); return; }
  if (r.resultado === 'tope') {
    const m = `Ya tienes el máximo disponible de ${p.nombre_comun} (${p.stock}).`;
    anunciar(m); UI.mostrarAviso($('avisos'), m);
    return;
  }
  aplicarCarrito(r.items);
  anunciar(`${p.nombre_comun} agregada al carrito.`);
}

const handlersCarrito = {
  mas: (p) => { const r = Cart.incrementar(state.carrito, p); aplicarCarrito(r.items, { id: p.planta_id, accion: 'mas', alt: 'menos' }); },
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
  Modal.abrir({ dialogo: $('modal'), titulo: $('modal-titulo'), trigger, alCerrar: () => { $('modal-overlay').hidden = true; } });
}

function renderFicha(p) {
  UI.renderFicha($('modal-contenido'), p, state.viverosPorId.get(p.vivero_id), { alAgregar: agregarAlCarrito });
}

function abrirFicha(p, trigger) {
  renderFicha(p);
  abrirModal(trigger);
}

function totalesActuales() { return Cart.calcularTotales(state.carrito, state.plantasPorId, state.viverosPorId); }

function abrirCheckout() {
  if (!state.carrito.length) return;
  const trigger = escritorio.matches ? $('btn-checkout') : $('btn-carrito');
  UI.renderCheckout($('modal-contenido'), totalesActuales(), { alEnviar: enviarCheckout, usuario: usuarioActual() });
  abrirModal(trigger);
}

function enviarCheckout(fd) {
  const v = Checkout.validar({ nombre: fd.get('c-nombre'), contacto: fd.get('c-contacto'), modalidad: fd.get('modalidad') });
  UI.mostrarErroresCheckout(v.errores);
  if (!v.valido) return;
  const totales=totalesActuales();
  if(!totales.grupos.length){$('checkout-persistencia').textContent='El carrito está vacío.';return;}
  const comp = Checkout.crearComprobante(v.datos, totales);
  const r = Orders.registrar(comp);
  if(!r.ok){$('checkout-persistencia').textContent='No se pudo guardar la reserva. Tu carrito se conserva. Revisa el almacenamiento e inténtalo nuevamente.';return;}
  aplicarCarrito([]);
  UI.renderComprobante($('modal-contenido'), comp, {
    alDescargar: () => descargar(comp),
    alImprimir: () => window.print(),
    alCerrar: () => Modal.cerrar(),
  });
  abrirModal($('btn-carrito').offsetParent ? $('btn-carrito') : $('contenido'));
  anunciar(`Reserva registrada. Código ${comp.codigo}.`);
}

function descargar(comp) {
  const blob = new Blob([Checkout.comprobanteATexto(comp, Cart.formatear)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = UI.h('a', { href: url, download: `${comp.codigo}.txt` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Render ----------
function render() {
  const cat = $('catalogo');
  const estado = $('estado');
  cat.setAttribute('aria-busy', String(state.cargando));
  if (state.cargando) { UI.renderCarga(estado); UI.vaciar(cat); $('resumen').textContent = ''; }
  else if (state.error) { UI.renderError(estado, state.error, cargar); UI.vaciar(cat); $('resumen').textContent = ''; }
  else {
    const t0 = performance.now();
    const lista = filtrar(state.plantas, state.filtros, state.viverosPorId);
    UI.renderCatalogo(cat, lista, state.viverosPorId, {
      alVer: abrirFicha, alAgregar: agregarAlCarrito, actualizarStock: esAdmin() ? abrirStock : undefined,
    });
    const ms = performance.now() - t0;
    if (ms > 100) console.warn(`[rendimiento] Filtro+render tardó ${ms.toFixed(1)} ms (> 100 ms)`);
    if (lista.length) UI.limpiarEstado(estado); else UI.renderVacio(estado, limpiarFiltros);
    $('resumen').textContent = `${lista.length} ${lista.length === 1 ? 'producto encontrado' : 'productos encontrados'}`;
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
  OrdersUI.renderHistorial(Orders.historial(), {ver:verPedido,cancelar:cancelarPedido});
}
function verPedido(p,trigger) {
  if(!esAdmin())return;
  OrdersUI.renderDetalle($('modal-contenido'),p,{cerrar:()=>Modal.cerrar()});abrirModal(trigger);
}
function cancelarPedido(p,trigger) {
  if(!esAdmin())return;
  OrdersUI.renderCancelar($('modal-contenido'),p,{cerrar:()=>Modal.cerrar(),confirmar:motivo=>{
    const r=Orders.cancelar(p.codigo,motivo);
    if(!r.ok){$('cancel-error').textContent=r.error;$('cancel-motivo').focus();return;}
    Modal.cerrar({restaurarFoco:false});refrescarPedidos();$('t-pedidos').setAttribute('tabindex','-1');$('t-pedidos').focus();anunciar(`Pedido ${p.codigo} cancelado. Se conservó en el historial.`);
    $('pedidos-msg').textContent += ` · Pedido ${p.codigo} cancelado.`;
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
  anunciar(vista==='pedidos'?'Historial de pedidos':adm?'Gestión de vivero, demostración':'Catálogo de productos');
}

// ---------- Admin ----------
let productoStock;
let registrandoProducto = false;
const viverosActivos = () => state.viveros.filter(v => v.activo);

function refrescarInventario() {
  if (!esAdmin() || $('vista-admin').hidden) return;
  Admin.renderInventario(state.plantas, viverosActivos(), state.viverosPorId, abrirStock);
}

function refrescarGestion() {
  if (!esAdmin()) return;
  const viveros = viverosActivos();
  Admin.poblarSelects(viveros);
  refrescarInventario();
  Admin.renderAlertas(state.plantas, viveros, state.viverosPorId, abrirStock);
  mostrarStockElegido();
}

async function enviarAdmin(e) {
  e.preventDefault();
  if (!esAdmin() || registrandoProducto || state.cargando || state.error) return;
  const form = e.currentTarget;
  const msg = $('admin-msg');
  msg.textContent = '';
  const { planta, errores } = Admin.leerFormulario(form, viverosActivos());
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
    const custom = leer(CLAVES.custom, []);
    const lista = Array.isArray(custom) ? custom : [];
    const r = guardar(CLAVES.custom, [...lista, planta]);
    if (!r.ok) { msg.textContent = 'No se pudo guardar el producto. Revisa el espacio disponible en el navegador.'; return; }
    form.reset();
    Admin.limpiarImagen();
    reconstruirCatalogo();
    msg.textContent = 'Producto registrado y visible en el catálogo.';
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
    const ajustes = leer(CLAVES.stock, {}) ?? {};
    const stockGuardado = ajustes[producto.planta_id];
    if (Number.isSafeInteger(stockGuardado) && stockGuardado >= 0 && stockGuardado !== producto.stock) {
      reconstruirCatalogo();
      msg.textContent = 'Otra pestaña cambió el stock. Revisa la cantidad resultante y vuelve a confirmar.';
      return;
    }
    const r = guardar(CLAVES.stock, { ...ajustes, [producto.planta_id]: cantidad });
    if (!r.ok) { msg.textContent = 'No se pudo guardar el ajuste de stock.'; return; }
    $('stock-cantidad').value = '';
    reconstruirCatalogo();
    msg.textContent = `Inventario actualizado. Stock: ${cantidad} unidades.`;
  };
  try {
    if (navigator.locks) await navigator.locks.request(CLAVES.stock, guardarCambio);
    else guardarCambio();
  } catch {
    msg.textContent = 'No se pudo actualizar el inventario. Vuelve a intentarlo.';
  } finally { boton.disabled = false; }
}

// ---------- Arranque ----------
function iniciar() {
  suscribir(render);
  iniciarAuth({ anunciar, alEntrarAdmin: () => irA('admin'), alCambiar: (user) => {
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
    }
    if (user?.rol !== 'admin' && (!$('vista-admin').hidden || !$('vista-pedidos').hidden)) {Modal.cerrar({restaurarFoco:false});irA('catalogo');}
    render();
  } });
  $('filtros').addEventListener('submit', (e) => e.preventDefault());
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
  for(const id of ['p-fecha','p-vivero','p-estado'])$(id).addEventListener('change',refrescarPedidos);
  $('pedidos-filtros').addEventListener('reset',()=>setTimeout(refrescarPedidos,0));
  $('form-admin').addEventListener('submit', enviarAdmin);
  for (const id of ['a-vivero', 'a-categoria']) $(id).addEventListener('change', () => Admin.actualizarFormulario(viverosActivos()));
  $('a-imagen').addEventListener('change', Admin.mostrarVistaPrevia);
  $('a-quitar-imagen').addEventListener('click', () => { Admin.limpiarImagen(); $('a-imagen').focus(); });
  $('inventario-filtros').addEventListener('submit', e => e.preventDefault());
  $('i-texto').addEventListener('input', debounce(refrescarInventario, 200));
  for (const id of ['i-region', 'i-vivero', 'i-categoria', 'i-estado']) $(id).addEventListener('change', refrescarInventario);
  $('stock-modo').addEventListener('change', actualizarPrevisionStock);
  $('stock-cantidad').addEventListener('input', actualizarPrevisionStock);
  $('form-stock').addEventListener('submit', enviarStock);
  $('btn-borrar-custom').addEventListener('click', () => {
    if (!esAdmin() || !confirm('¿Borrar los productos registrados en este navegador?')) return;
    if (!guardar(CLAVES.custom, []).ok) { $('admin-msg').textContent = 'No se pudieron borrar los productos locales.'; return; }
    reconstruirCatalogo();
    $('admin-msg').textContent = 'Productos de demostración eliminados.';
  });
  escritorio.addEventListener('change', (e) => { if (e.matches && Modal.dialogoActivo() === $('carrito')) Modal.cerrar({ restaurarFoco: false }); });

  // RF-010 / ERR-04: sincronización entre pestañas
  window.addEventListener('storage', (e) => {
    if(e.key===null||e.key===CLAVES.pedidos||e.key===CLAVES.reserva)refrescarPedidos();
    if (e.key !== null && e.key !== CLAVES.carrito && e.key !== CLAVES.custom && e.key !== CLAVES.stock) return;
    if (state.cargando || state.error) return;
    reconstruirCatalogo();
    anunciar('Los datos se actualizaron desde otra pestaña.');
  });

  cargar();
}

iniciar();
