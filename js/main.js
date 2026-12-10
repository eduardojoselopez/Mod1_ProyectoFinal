import { cargarDatosBase, construirCatalogo, CATEGORIAS } from './api.js';
import { CLAVES, leer, guardar, borrar } from './storage.js';
import { state, setState, suscribir } from './state.js';
import { filtrar, debounce } from './filters.js';
import * as Cart from './cart.js';
import * as Checkout from './checkout.js';
import * as UI from './ui.js';
import * as Modal from './modal.js';
import { anunciar } from './a11y.js';
import * as Admin from './admin.js';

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
  const guardado = leer(CLAVES.carrito, null);
  const crudos = guardado && Array.isArray(guardado.items) ? guardado.items : [];
  const { items, avisos } = Cart.reconciliar(crudos, new Map(plantas.map((p) => [p.planta_id, p])));
  setState({ viveros, plantas, carrito: items });
  poblarFiltros();
  Admin.poblarSelects(viveros);
  Admin.renderLista($('lista-custom'), Array.isArray(custom) ? custom : [], state.viverosPorId);
  const activos = viveros.filter((v) => v.activo).length;
  const infoViveros = $('nosotros-viveros');
  if (infoViveros) {
    infoViveros.textContent = activos === 1
      ? 'Actualmente conectamos 1 vivero aliado activo en nuestra red.'
      : `Actualmente conectamos ${activos} viveros aliados activos en nuestra red.`;
  }
  if (avisos.length) { avisos.forEach((a) => UI.mostrarAviso($('avisos'), a)); persistirCarrito(); }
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
  sv.append(UI.h('option', { value: '', texto: 'Todos los viveros' }), ...state.viveros.filter((v) => v.activo).map((v) => UI.h('option', { value: v.vivero_id, texto: v.nombre })));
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
  $('modal-overlay').hidden = false;
  Modal.abrir({ dialogo: $('modal'), titulo: $('modal-titulo'), trigger, alCerrar: () => { $('modal-overlay').hidden = true; } });
}

function abrirFicha(p, trigger) {
  UI.renderFicha($('modal-contenido'), p, state.viverosPorId.get(p.vivero_id), { alAgregar: agregarAlCarrito });
  abrirModal(trigger);
}

function totalesActuales() { return Cart.calcularTotales(state.carrito, state.plantasPorId, state.viverosPorId); }

function abrirCheckout() {
  if (!state.carrito.length) return;
  const trigger = escritorio.matches ? $('btn-checkout') : $('btn-carrito');
  UI.renderCheckout($('modal-contenido'), totalesActuales(), { alEnviar: enviarCheckout });
  abrirModal(trigger);
}

function enviarCheckout(fd) {
  const v = Checkout.validar({ nombre: fd.get('c-nombre'), contacto: fd.get('c-contacto'), modalidad: fd.get('modalidad') });
  UI.mostrarErroresCheckout(v.errores);
  if (!v.valido) return;
  const comp = Checkout.crearComprobante(v.datos, totalesActuales());
  const r = guardar(CLAVES.reserva, comp);
  aplicarCarrito([]);
  UI.renderComprobante($('modal-contenido'), comp, {
    alDescargar: () => descargar(comp),
    alImprimir: () => window.print(),
    alCerrar: () => Modal.cerrar(),
  });
  if (!r.ok) $('modal-contenido').prepend(UI.h('p', { class: 'aviso aviso--error', texto: 'No se pudo guardar el comprobante en este navegador.' }));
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
    UI.renderCatalogo(cat, lista, state.viverosPorId, { alVer: abrirFicha, alAgregar: agregarAlCarrito });
    const ms = performance.now() - t0;
    if (ms > 100) console.warn(`[rendimiento] Filtro+render tardó ${ms.toFixed(1)} ms (> 100 ms)`);
    if (lista.length) UI.limpiarEstado(estado); else UI.renderVacio(estado, limpiarFiltros);
    $('resumen').textContent = `${lista.length} ${lista.length === 1 ? 'planta encontrada' : 'plantas encontradas'}`;
  }
  UI.renderCarrito($('carrito-cuerpo'), $('carrito-pie'), totalesActuales(), handlersCarrito);
  const n = Cart.unidades(state.carrito);
  const cont = $('contador-carrito');
  cont.textContent = String(n);
  cont.setAttribute('aria-label', `${n} ${n === 1 ? 'unidad' : 'unidades'} en el carrito`);
}

// ---------- Navegación ----------
function irA(vista) {
  const adm = vista === 'admin';
  $('vista-catalogo').hidden = adm;
  $('vista-admin').hidden = !adm;
  $('nav-catalogo').removeAttribute('aria-current');
  $('nav-admin').removeAttribute('aria-current');
  (adm ? $('nav-admin') : $('nav-catalogo')).setAttribute('aria-current', 'page');
  $('contenido').focus();
  anunciar(adm ? 'Gestión de vivero, demostración' : 'Catálogo de plantas');
}

// ---------- Admin ----------
function enviarAdmin(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const { planta, errores } = Admin.leerFormulario(form, state.viveros);
  Admin.mostrarErrores(errores);
  if (Object.keys(errores).length) return;
  const custom = leer(CLAVES.custom, []);
  const lista = Array.isArray(custom) ? custom : [];
  lista.push(planta);
  const r = guardar(CLAVES.custom, lista);
  const msg = $('admin-msg');
  if (!r.ok) {
    // ERR-03: el estado queda en memoria durante la sesión
    const { viveros, plantas } = construirCatalogo(base.viveros, [...base.plantas, ...lista]);
    setState({ viveros, plantas });
    msg.textContent = 'La planta se agregó solo a la sesión actual: no se pudo guardar en el navegador (almacenamiento lleno).';
  } else {
    reconstruirCatalogo();
    msg.textContent = `"${planta.nombre_comun}" registrada correctamente y visible en el catálogo.`;
  }
  form.reset();
  Admin.poblarSelects(state.viveros);
}

// ---------- Arranque ----------
function iniciar() {
  suscribir(render);
  $('filtros').addEventListener('submit', (e) => e.preventDefault());
  $('f-texto').addEventListener('input', leerFiltrosDebounced);
  for (const id of ['f-vivero', 'f-categoria', 'f-stock']) $(id).addEventListener('change', leerFiltros);
  $('btn-carrito').addEventListener('click', abrirCarrito);
  $('cerrar-carrito').addEventListener('click', () => Modal.cerrar());
  $('backdrop').addEventListener('click', () => Modal.cerrar());
  $('modal-cerrar').addEventListener('click', () => Modal.cerrar());
  $('modal-overlay').addEventListener('click', (e) => { if (e.target === $('modal-overlay')) Modal.cerrar(); });
  $('nav-catalogo').addEventListener('click', () => irA('catalogo'));
  $('nav-nosotros')?.addEventListener('click', () => {
    if ($('vista-catalogo').hidden) {
      $('vista-catalogo').hidden = false;
      $('vista-admin').hidden = true;
      $('nav-admin').removeAttribute('aria-current');
      $('nav-catalogo').setAttribute('aria-current', 'page');
    }
  });
  $('nav-admin').addEventListener('click', () => irA('admin'));
  $('form-admin').addEventListener('submit', enviarAdmin);
  $('btn-borrar-custom').addEventListener('click', () => {
    borrar(CLAVES.custom); reconstruirCatalogo(); $('admin-msg').textContent = 'Plantas de demostración eliminadas.';
  });
  escritorio.addEventListener('change', (e) => { if (e.matches && Modal.dialogoActivo() === $('carrito')) Modal.cerrar({ restaurarFoco: false }); });

  // RF-010 / ERR-04: sincronización entre pestañas
  window.addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== CLAVES.carrito && e.key !== CLAVES.custom) return;
    if (state.cargando || state.error) return;
    reconstruirCatalogo();
    anunciar('El carrito se actualizó desde otra pestaña.');
  });

  cargar();
}

iniciar();
