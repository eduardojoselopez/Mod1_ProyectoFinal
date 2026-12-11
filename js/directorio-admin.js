import { h, vaciar, indicadorEstado } from './ui.js';
import { normalizar } from './filters.js';
import { codigoValido, normalizarCodigo, productosRelacionados } from './api.js';
import { REGIONES, ESTADOS, TIPOS, construirDirectorio, leerDirectorio, horaLocalBolivia, mostrarHoraBolivia, tieneComunicado } from './directorio.js';
import { esAdmin, usuarioActual } from './auth.js';
import { CLAVES, guardar } from './storage.js';
import { historial } from './orders.js';
import { historialVentas } from './ventas.js';
import * as Avisos from './notifications.js';
import { anunciar } from './a11y.js';

const $ = id => document.getElementById(id);
const opciones = pares => pares.map(([value, texto]) => h('option', { value, texto }));
const limpiar = valor => String(valor ?? '').trim().replace(/\s+/g, ' ');
function leerProductosLocales() {
  try {
    const crudo = localStorage.getItem(CLAVES.custom);
    const productos = crudo === null ? [] : JSON.parse(crudo);
    return Array.isArray(productos) ? productos : null;
  } catch { return null; }
}
const configuracion = {
  viveros: { nombre: 'sucursal', id: 'vivero_id', prefijo: 'VIV-', panel: 'gestion-sucursales', tabla: 'suc-tabla', texto: 'suc-texto' },
  categorias: { nombre: 'categoría', id: 'id', prefijo: 'CAT-', panel: 'gestion-categorias', tabla: 'cat-tabla', texto: 'cat-texto' },
};

function campo(nombre, etiqueta, { tipo = 'text', valor = '', limite, lista, requerido = false } = {}) {
  const id = 'dir-' + nombre;
  const attrs = { id, name: nombre, required: requerido, maxlength: limite, 'aria-describedby': id + '-error' };
  const input = lista ? h('select', attrs, opciones(lista)) : tipo === 'textarea'
    ? h('textarea', { ...attrs, rows: 3 }) : h('input', { ...attrs, type: tipo });
  input.value = valor;
  return h('div', { class: `campo${tipo === 'textarea' ? ' campo--ancho' : ''}` }, h('label', { for: id, texto: etiqueta }),
    input, h('p', { id: id + '-error', class: 'error', role: 'status' }));
}

function validarFecha(texto) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto)) return false;
  const fecha = new Date(texto + ':00Z');
  return Number.isFinite(+fecha) && fecha.toISOString().slice(0, 16) === texto;
}

export function iniciarDirectorio({ state, obtenerBase, reconstruir, abrirModal, cerrarModal }) {
  const adminActivo = () => esAdmin() && !$('vista-admin').hidden;
  const buscar = (grupo, id) => state[grupo].find(e => e[configuracion[grupo].id] === id);

  function relaciones(grupo, id, datos, custom) {
    const productos = productosRelacionados(obtenerBase().plantas, custom, datos).filter(p =>
      grupo === 'viveros' ? p?.vivero_id === id : p?.categoria === id);
    if (grupo === 'categorias') return { productos, pedidos: 0, ventas: 0, verificable: true };
    const h = historial();
    const ventas = historialVentas();
    const nombre = normalizar(buscar(grupo, id)?.nombre);
    return { productos, pedidos: h.pedidos.filter(p => p.grupos.some(g =>
      g.vivero.id === id || (nombre && !g.vivero.id && normalizar(g.vivero.nombre) === nombre))).length,
      ventas: ventas.ventas.filter(v => v.grupos.some(g => g.vivero.id === id)).length, verificable: h.ok && ventas.ok };
  }

  const error = texto => ({ error: texto });
  async function guardarCambio(grupo, id, admin, aplicar) {
    const ejecutar = () => {
      if (!adminActivo() || usuarioActual() !== admin) return error('El acceso de administrador ya no está activo.');
      const datos = leerDirectorio();
      const custom = leerProductosLocales();
      if (!datos || !custom) return error('No se pudo verificar el almacenamiento local.');
      const directorio = construirDirectorio(obtenerBase().viveros, datos);
      const anterior = directorio[grupo].find(e => e[configuracion[grupo].id] === id);
      const resultado = aplicar(directorio, datos, anterior, custom);
      if (resultado.error) return resultado;
      if ('registro' in resultado) {
        datos[grupo][id] = resultado.registro === null ? null : { ...resultado.registro, [configuracion[grupo].id]: id };
      }
      if (!guardar(CLAVES.directorio, datos).ok) return error('No se pudo guardar el cambio en este navegador.');
      reconstruir();
      return resultado;
    };
    try { return navigator.locks ? await navigator.locks.request(CLAVES.directorio, ejecutar) : ejecutar(); }
    catch { return error('No se pudo completar el cambio. Inténtalo nuevamente.'); }
  }

  function listar() {
    if (!adminActivo()) return;
    for (const [grupo, config] of Object.entries(configuracion)) {
      const sucursal = grupo === 'viveros';
      const query = normalizar($(config.texto).value);
      const region = $('suc-region').value;
      const estado = $('suc-estado').value;
      const lista = state[grupo].filter(e => normalizar(e.codigo + ' ' + e.nombre).includes(query) &&
        (!sucursal || ((!region || e.region === region) && (!estado || e.estado === estado))));
      const titulos = sucursal ? ['Código', 'Sucursal', 'Municipio', 'Región', 'Productos', 'Estado', 'Acciones']
        : ['Código', 'Categoría', 'Tipo', 'Productos', 'Estado', 'Acciones'];
      const tabla = $(config.tabla);
      vaciar(tabla);
      if (!lista.length) { tabla.append(h('p', { class: 'pedido-vacio', texto: 'Sin resultados.' })); continue; }
      tabla.append(h('table', { class: 'tabla-directorio' },
        h('thead', {}, h('tr', {}, titulos.map(texto => h('th', { scope: 'col', texto })))),
        h('tbody', {}, lista.map(e => {
          const id = e[config.id];
          const cuenta = state.plantas.filter(p => (sucursal ? p.vivero_id : p.categoria) === id).length;
          const accion = (texto, callback, clase = 'btn') => h('button', {
            type: 'button', class: clase, texto, 'aria-label': texto + ': ' + e.nombre, onclick: evento => callback(evento.currentTarget),
          });
          return h('tr', { 'data-registro': id }, h('td', {}, h('code', { texto: e.codigo })), h('th', { scope: 'row', texto: e.nombre }),
            sucursal ? [h('td', { texto: e.municipio }), h('td', { texto: e.region })] : h('td', { texto: TIPOS[e.tipo] }),
            h('td', { texto: cuenta }),
            h('td', {}, sucursal ? indicadorEstado(e) : h('span', {
              class: `operacion-etiqueta operacion--${e.activa ? 'abierta' : 'inactiva'}`, texto: e.activa ? 'Activa' : 'Inactiva',
            })),
            h('td', {}, h('div', { class: 'directorio-acciones' },
              accion('Editar', trigger => editar(grupo, e, trigger)),
              sucursal ? accion('Cambiar estado', trigger => editar(grupo, e, trigger, 'estado')) : null,
              accion((sucursal ? e.activo : e.activa) ? 'Desactivar' : 'Reactivar',
                trigger => sucursal ? editar(grupo, e, trigger, 'estado', e.activo ? 'inactiva' : 'abierta') : alternarCategoria(e, trigger)),
              !sucursal && cuenta ? accion('Reasignar productos', trigger => reasignar(e, trigger)) : null,
              accion('Eliminar', trigger => eliminar(grupo, e, trigger), 'btn btn--peligro'))));
        }))));
    }
  }

  function mostrarFormulario(titulo, campos, trigger, alEnviar, ajustar) {
    const form = h('form', { id: 'form-directorio', class: 'formulario directorio-form', novalidate: true }, campos,
      h('p', { class: 'error campo--ancho', id: 'dir-error', role: 'alert' }),
      h('div', { class: 'acciones campo--ancho' },
        h('button', { type: 'submit', class: 'btn btn--primario', texto: 'Guardar cambios' }),
        h('button', { type: 'button', class: 'btn', onclick: () => cerrarModal(), texto: 'Volver' })));
    const contenedor = $('modal-contenido');
    contenedor.replaceChildren(h('h2', { id: 'modal-titulo', tabindex: '-1', texto: titulo }), form);
    ajustar?.(form);
    const limpiarErrorCampo = ({ target }) => {
      if (!target.hasAttribute('aria-invalid')) return;
      target.removeAttribute('aria-invalid');
      $(target.id + '-error').textContent = '';
    };
    for (const evento of ['input', 'change']) form.addEventListener(evento, limpiarErrorCampo);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const boton = form.querySelector('[type=submit]');
      if (boton.disabled || !adminActivo() || $('modal-overlay').hidden) return;
      boton.disabled = true;
      for (const input of form.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
      for (const mensaje of form.querySelectorAll('.error')) mensaje.textContent = '';
      try {
        const resultado = await alEnviar(new FormData(form));
        if (!resultado?.error) return;
        if (resultado.duplicado && Avisos.disponible() && adminActivo()) {
          cerrarModal({ restaurarFoco: false });
          await Avisos.advertencia('Código duplicado', { texto: resultado.error, foco: null });
          if (!adminActivo()) return;
          abrirModal(trigger);
        }
        const input = resultado.campo && form.elements[resultado.campo];
        if (input) { input.setAttribute('aria-invalid', 'true'); $(input.id + '-error').textContent = resultado.error; input.focus(); }
        else form.querySelector('#dir-error').textContent = resultado.error;
      } finally { boton.disabled = false; }
    });
    abrirModal(trigger);
  }

  const exito = (grupo, mensaje) => {
    const foco = $(configuracion[grupo].panel).querySelector('summary');
    if (Avisos.disponible()) return Avisos.exito(mensaje, { foco });
    anunciar(mensaje);
    foco.focus();
  };

  async function confirmar(titulo, texto, { peligro = false, foco = null } = {}) {
    return (await Avisos.confirmar(titulo, { texto, peligro, foco, etiqueta: 'Confirmar' })).isConfirmed;
  }

  function camposEstado(e, sugerido) {
    return [
      campo('estado', 'Estado operativo', { valor: sugerido ?? e?.estado ?? 'abierta', lista: Object.entries(ESTADOS) }),
      campo('inicio', 'Inicio (hora de Bolivia)', { tipo: 'datetime-local', valor: (!sugerido || sugerido === e?.estado) && e?.inicio || horaLocalBolivia() }),
      campo('motivo', 'Motivo de la suspensión', { valor: e?.motivo, limite: 120 }),
      campo('reapertura', 'Reapertura estimada (hora de Bolivia)', { tipo: 'datetime-local', valor: e?.reapertura }),
      campo('mensaje', 'Comunicado para los clientes', { tipo: 'textarea', valor: e?.mensaje, limite: 500 }),
      campo('porConfirmar', 'Reapertura por confirmar', {
        lista: [['si', 'Sí'], ['no', 'No, indicar fecha estimada']], valor: e?.reapertura ? 'no' : 'si',
      }),
    ];
  }

  function ajustarEstado(form) {
    const ajustar = () => {
      const mostrar = tieneComunicado({ estado: form.elements.estado.value });
      for (const nombre of ['motivo', 'mensaje', 'reapertura', 'porConfirmar']) {
        const input = form.elements[nombre];
        input.disabled = !mostrar || (nombre === 'reapertura' && form.elements.porConfirmar.value === 'si');
        input.closest('.campo').hidden = !mostrar;
      }
    };
    form.elements.estado.addEventListener('change', ajustar);
    form.elements.porConfirmar.addEventListener('change', ajustar);
    ajustar();
  }

  function leerEstado(datos) {
    const estado = datos.get('estado');
    if (!Object.hasOwn(ESTADOS, estado)) return { error: 'Selecciona un estado válido.', campo: 'estado' };
    const inicio = datos.get('inicio');
    if (!validarFecha(inicio)) return { error: 'Indica una fecha y hora de inicio válidas.', campo: 'inicio' };
    const publicar = tieneComunicado({ estado });
    const motivo = publicar ? limpiar(datos.get('motivo')).slice(0, 120) : '';
    const mensaje = publicar ? limpiar(datos.get('mensaje')).slice(0, 500) : '';
    const reapertura = publicar && datos.get('porConfirmar') === 'no' ? datos.get('reapertura') : '';
    if (publicar && !motivo) return { error: 'Indica el motivo del cierre o mantenimiento.', campo: 'motivo' };
    if (publicar && !mensaje) return { error: 'Escribe el comunicado para los clientes.', campo: 'mensaje' };
    if (publicar && datos.get('porConfirmar') === 'no' && (!validarFecha(reapertura) || reapertura < inicio)) {
      return { error: 'La reapertura debe ser igual o posterior al inicio. También puedes dejarla por confirmar.', campo: 'reapertura' };
    }
    return { estado, inicio, motivo, mensaje, reapertura };
  }

  function editar(grupo, e, trigger, modo, sugerido) {
    if (!adminActivo()) return;
    const admin = usuarioActual();
    const config = configuracion[grupo];
    const sucursal = grupo === 'viveros';
    const id = e?.[config.id] ?? config.prefijo + crypto.randomUUID();
    const campos = modo === 'estado' ? [
      h('p', { class: 'nota campo--ancho', texto: `Estado actual: ${ESTADOS[e.estado]}${e.inicio ? ' · ' + mostrarHoraBolivia(e.inicio) : ''}` }),
      ...camposEstado(e, sugerido),
    ] : [
      campo('codigo', 'Código comercial', { valor: e?.codigo, limite: 25, requerido: true }),
      campo('nombre', sucursal ? 'Nombre comercial' : 'Nombre de categoría', { valor: e?.nombre, limite: 90, requerido: true }),
      ...(sucursal ? [
        campo('municipio', 'Municipio', { valor: e?.municipio, limite: 60, requerido: true }),
        campo('region', 'Región', { lista: REGIONES.map(r => [r, r]), valor: e?.region ?? REGIONES[0] }),
        campo('direccion', 'Dirección', { valor: e?.direccion, limite: 160, requerido: true }),
        campo('telefono', 'Teléfono (opcional)', { tipo: 'tel', valor: e?.telefono, limite: 24 }),
        campo('horario', 'Horario (opcional)', { valor: e?.horario, limite: 90 }),
        campo('especialidad', 'Especialidad comercial', { tipo: 'textarea', valor: e?.especialidad, limite: 300, requerido: true }),
        ...(!e ? camposEstado() : []),
      ] : [
        campo('tipo', 'Tipo de producto', { lista: Object.entries(TIPOS), valor: e?.tipo ?? 'planta' }),
        ...(!e ? [campo('activa', 'Estado', { lista: [['si', 'Activa'], ['no', 'Inactiva']], valor: 'si' })] : []),
        campo('descripcion', 'Descripción (opcional)', { tipo: 'textarea', valor: e?.descripcion, limite: 300 }),
      ]),
    ];
    mostrarFormulario(modo === 'estado' ? 'Cambiar estado · ' + e.nombre : (e ? 'Editar ' : 'Registrar ') + config.nombre,
      campos, trigger, async datos => {
        const estado = sucursal && (modo === 'estado' || !e) ? leerEstado(datos) : {};
        if (estado.error) return estado;
        let cambios = estado;
        if (!modo) {
          const codigo = normalizarCodigo(datos.get('codigo'));
          const nombre = limpiar(datos.get('nombre')).slice(0, 90);
          if (!codigoValido(codigo)) return { error: 'Usa de 3 a 25 letras, números o guiones.', campo: 'codigo' };
          if (!nombre) return { error: 'Ingresa el nombre.', campo: 'nombre' };
          if (state[grupo].some(item => item[config.id] !== id && normalizarCodigo(item.codigo) === codigo)) {
            return { error: 'Ese código ya está registrado.', campo: 'codigo', duplicado: true };
          }
          cambios = { ...estado, codigo, nombre };
          if (sucursal) {
            for (const [campo, limite] of [['municipio', 60], ['direccion', 160], ['especialidad', 300]]) {
              cambios[campo] = limpiar(datos.get(campo)).slice(0, limite);
              if (!cambios[campo]) return { error: 'Completa este campo.', campo };
            }
            cambios.region = datos.get('region');
            if (!REGIONES.includes(cambios.region)) return { error: 'Selecciona una región.', campo: 'region' };
            cambios.telefono = limpiar(datos.get('telefono'));
            if (cambios.telefono && (!/^\+?[\d ()-]+$/.test(cambios.telefono) || !/^\d{7,15}$/.test(cambios.telefono.replace(/\D/g, '')) || cambios.telefono.length > 24)) {
              return { error: 'Ingresa un teléfono de 7 a 15 dígitos, con prefijo opcional.', campo: 'telefono' };
            }
            cambios.horario = limpiar(datos.get('horario')).slice(0, 90);
            cambios.zona = cambios.municipio + ' · ' + cambios.direccion;
          } else {
            cambios.tipo = datos.get('tipo');
            if (!Object.hasOwn(TIPOS, cambios.tipo)) return { error: 'Selecciona un tipo válido.', campo: 'tipo' };
            cambios.descripcion = limpiar(datos.get('descripcion')).slice(0, 300);
            if (!e) cambios.activa = datos.get('activa') === 'si';
          }
        }
        if (estado.estado) {
          cerrarModal({ restaurarFoco: false });
          const locales = leerProductosLocales();
          const r = relaciones(grupo, id, leerDirectorio() ?? { asignaciones: {} }, locales);
          const efecto = estado.estado === 'abierta' ? 'Aceptará nuevas reservas.' : 'No aceptará nuevas reservas.';
          const texto = `${efecto} Productos: ${r.productos.length}. Reservas y ventas: ${r.verificable ? r.pedidos + ' reservas y ' + r.ventas + ' ventas' : 'sin verificar'}.`;
          if (!await confirmar(`${ESTADOS[estado.estado]} · ${e?.nombre ?? cambios.nombre}`, texto)) {
            if (adminActivo()) abrirModal(trigger);
            return;
          }
        }
        const resultado = await guardarCambio(grupo, id, admin, (dir, actuales, anterior, custom) => {
          if (e && !anterior) return error('El registro ya no está disponible.');
          const otros = dir[grupo].filter(item => item[config.id] !== id);
          if (!modo && otros.some(item => normalizarCodigo(item.codigo) === cambios.codigo)) return { error: 'Ese código ya está registrado.', campo: 'codigo', duplicado: true };
          if (!modo && otros.some(item => normalizar(item.nombre) === normalizar(cambios.nombre) &&
              (!sucursal || normalizar(item.municipio) === normalizar(cambios.municipio) && normalizar(item.direccion) === normalizar(cambios.direccion)))) {
            return { error: 'Ya existe un registro con estos datos.', campo: 'nombre' };
          }
          if (!sucursal && anterior && anterior.tipo !== cambios.tipo && relaciones(grupo, id, actuales, custom).productos.length) {
            return { error: 'Reasigna los productos antes de cambiar el tipo de la categoría.', campo: 'tipo' };
          }
          return { registro: { ...anterior, ...cambios }, mensaje: modo === 'estado' ? {
            abierta: 'Sucursal reabierta', cerrada: 'Sucursal cerrada temporalmente', mantenimiento: 'Sucursal en mantenimiento', inactiva: 'Sucursal desactivada',
          }[estado.estado] : (sucursal ? 'Sucursal' : 'Categoría') + (e ? ' actualizada' : ' registrada') };
        });
        if (resultado.error) {
          if ($('modal-overlay').hidden && adminActivo()) abrirModal(trigger);
          return resultado;
        }
        cerrarModal({ restaurarFoco: false });
        await exito(grupo, resultado.mensaje);
      }, sucursal && (modo === 'estado' || !e) ? ajustarEstado : undefined);
  }

  async function alternarCategoria(e, trigger) {
    if (!adminActivo()) return;
    const admin = usuarioActual();
    if (!await confirmar(e.activa ? '¿Desactivar categoría?' : '¿Reactivar categoría?', e.nombre, { foco: trigger })) return;
    const r = await guardarCambio('categorias', e.id, admin, (dir, datos, anterior) => anterior
      ? { registro: { ...anterior, activa: !e.activa }, mensaje: e.activa ? 'Categoría desactivada' : 'Categoría reactivada' }
      : error('La categoría ya no existe.'));
    if (r.error) await Avisos.error('No se pudo guardar', { texto: r.error });
    else await exito('categorias', r.mensaje);
  }

  async function eliminar(grupo, e, trigger) {
    if (!adminActivo()) return;
    const config = configuracion[grupo];
    const id = e[config.id];
    const admin = usuarioActual();
    const comprobar = (datos, custom) => {
      if (!custom) return 'No se pudieron verificar los productos locales.';
      const r = relaciones(grupo, id, datos, custom);
      if (!r.verificable) return 'No se pudo verificar el historial de operaciones.';
      if (!r.productos.length && !r.pedidos && !r.ventas) return '';
      return `Productos: ${r.productos.length}. ${grupo === 'viveros' ? `Reservas: ${r.pedidos}. Ventas: ${r.ventas}. Puedes desactivar la sucursal.` : 'Puedes desactivar la categoría o reasignar sus productos.'}`;
    };
    const datos = leerDirectorio();
    const impedimento = datos ? comprobar(datos, leerProductosLocales()) : 'No se pudo leer el directorio.';
    if (impedimento) { await Avisos.advertencia('Eliminación no permitida', { texto: impedimento, foco: trigger }); return; }
    const texto = e.nombre + '. Productos relacionados: 0.' + (grupo === 'viveros' ? ' Reservas relacionadas: 0.' : '');
    if (!await confirmar(`¿Eliminar la ${config.nombre}?`, texto, { peligro: true, foco: trigger })) return;
    const r = await guardarCambio(grupo, id, admin, (dir, actuales, anterior, custom) => {
      if (!anterior) return error('El registro ya no existe.');
      const motivo = comprobar(actuales, custom);
      return motivo ? error(motivo) : { registro: null };
    });
    if (r.error) await Avisos.error('Eliminación no permitida', { texto: r.error });
    else await exito(grupo, grupo === 'viveros' ? 'Sucursal eliminada' : 'Categoría eliminada');
  }

  function reasignar(e, trigger) {
    if (!adminActivo()) return;
    const admin = usuarioActual();
    const compatibles = state.categorias.filter(c => c.id !== e.id && c.activa && c.tipo === e.tipo);
    if (!compatibles.length) { void Avisos.advertencia('Sin categorías compatibles', { foco: trigger }); return; }
    mostrarFormulario('Reasignar productos · ' + e.nombre, [
      campo('destino', 'Categoría de destino', { lista: compatibles.map(c => [c.id, c.nombre]), valor: compatibles[0].id }),
    ], trigger, async datos => {
      const destino = datos.get('destino');
      cerrarModal({ restaurarFoco: false });
      if (!await confirmar('¿Reasignar los productos?', 'Se conservarán los datos e identificadores de los productos.')) {
        if (adminActivo()) abrirModal(trigger);
        return;
      }
      const r = await guardarCambio('categorias', e.id, admin, (dir, actuales, anterior, custom) => {
        const categoria = dir.categorias.find(c => c.id === destino && c.activa && c.id !== e.id);
        if (!anterior || categoria?.tipo !== anterior.tipo) return error('La categoría de destino ya no es compatible.');
        for (const p of relaciones('categorias', e.id, actuales, custom).productos) actuales.asignaciones[p.planta_id] = destino;
        return {};
      });
      if (r.error) { if (adminActivo()) abrirModal(trigger); return r; }
      await exito('categorias', 'Productos reasignados');
    });
  }

  $('suc-region').append(...opciones(REGIONES.map(r => [r, r])));
  $('suc-estado').append(...opciones(Object.entries(ESTADOS)));
  for (const [grupo, id] of [['viveros', 'suc-nueva'], ['categorias', 'cat-nueva']]) {
    $(id).addEventListener('click', e => editar(grupo, null, e.currentTarget));
  }
  for (const id of ['suc-texto', 'cat-texto']) $(id).addEventListener('input', listar);
  for (const id of ['suc-region', 'suc-estado']) $(id).addEventListener('change', listar);
  return { listar };
}
