// MOD-06: registro de productos e inventario
import { CATEGORIAS, esPlanta, estadoStock, motivoInvalida } from './api.js';
import { aCentavos, formatear } from './cart.js';
import { filtrar } from './filters.js';
import { etiquetaStock, imagen, h, vaciar } from './ui.js';
const $ = (id) => document.getElementById(id);

export function poblarSelects(viveros) {
  const sv = document.getElementById('a-vivero');
  const sc = document.getElementById('a-categoria');
  const sucursal = sv.value;
  const categoria = sc.value;
  vaciar(sv); vaciar(sc);
  sv.append(h('option', { value: '', texto: 'Selecciona una sucursal' }));
  for (const region of new Set(viveros.map(v => v.region))) {
    const grupo = h('optgroup', { label: region });
    grupo.append(...viveros.filter(v => v.region === region).map(v => h('option', { value: v.vivero_id, texto: v.nombre })));
    sv.append(grupo);
  }
  sc.append(h('option', { value: '', texto: 'Selecciona una categoría' }), ...CATEGORIAS.map(c => h('option', { value: c, texto: c })));
  sv.value = sucursal;
  sc.value = categoria;
  actualizarFormulario(viveros);
}

export function actualizarFormulario(viveros) {
  const seleccion = document.getElementById('a-vivero').value;
  document.getElementById('a-direccion').textContent = viveros.find(v => v.vivero_id === seleccion)?.zona ?? '';
  const cuidados = esPlanta(document.getElementById('a-categoria').value);
  for (const id of ['a-cientifico', 'a-luz', 'a-riego', 'a-pet']) {
    const campo = document.getElementById(id);
    campo.disabled = !cuidados;
    campo.closest('.campo').hidden = !cuidados;
  }
}

async function comprimirImagen(archivo) {
  if (!archivo?.size || !['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type) || archivo.size > 10 * 1024 * 1024) {
    throw new Error('Selecciona una imagen JPG, PNG o WebP de hasta 10 MB.');
  }
  const bitmap = await createImageBitmap(archivo).catch(() => {
    throw new Error('No se pudo abrir la imagen. Selecciona un archivo de imagen válido.');
  });
  try {
    const lienzo = document.createElement('canvas');
    const escala = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    lienzo.width = Math.max(1, Math.round(bitmap.width * escala));
    lienzo.height = Math.max(1, Math.round(bitmap.height * escala));
    lienzo.getContext('2d').drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL('image/webp', 0.78);
  } finally { bitmap.close(); }
}

let imagenActual;
export function prepararImagen(archivo) {
  if (!imagenActual || imagenActual.archivo !== archivo) {
    imagenActual = { archivo, contenido: comprimirImagen(archivo) };
  }
  return imagenActual.contenido;
}

export function limpiarImagen() {
  imagenActual = undefined;
  $('a-imagen').value = '';
  $('a-imagen').removeAttribute('aria-invalid');
  $('a-previa').removeAttribute('src');
  $('a-vista-imagen').hidden = true;
  $('a-imagen-err').textContent = '';
}

export async function mostrarVistaPrevia() {
  const input = $('a-imagen');
  const archivo = input.files[0];
  if (!archivo) { limpiarImagen(); return; }
  $('a-imagen-err').textContent = '';
  input.removeAttribute('aria-invalid');
  $('a-vista-imagen').hidden = true;
  $('a-previa').removeAttribute('src');
  try {
    const foto = await prepararImagen(archivo);
    if (input.files[0] !== archivo) return;
    $('a-previa').src = foto;
    $('a-vista-imagen').hidden = false;
  } catch (error) {
    if (input.files[0] !== archivo) return;
    input.setAttribute('aria-invalid', 'true');
    $('a-imagen-err').textContent = error.message;
  }
}

const sanitizar = (t, max) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** @returns {{planta?:object, errores:Record<string,string>}} */
export function leerFormulario(form, viveros) {
  const f = new FormData(form);
  const planta = {
    planta_id: `PLT-L-${crypto.randomUUID()}`,
    vivero_id: String(f.get('vivero_id') ?? ''),
    nombre_comun: sanitizar(f.get('nombre_comun'), 80),
    nombre_cientifico: sanitizar(f.get('nombre_cientifico'), 80) || undefined,
    categoria: String(f.get('categoria') ?? ''),
    precio: Number(f.get('precio')),
    stock: f.get('stock') === '' ? NaN : Number(f.get('stock')),
    luz: sanitizar(f.get('luz'), 80),
    riego: sanitizar(f.get('riego'), 80),
    pet_friendly: f.get('pet_friendly') === 'apta' ? true : f.get('pet_friendly') === 'no-apta' ? false : null,
    descripcion: sanitizar(f.get('descripcion'), 300),
  };
  const activos = new Set(viveros.filter((v) => v.activo).map((v) => v.vivero_id));
  const errores = {};
  if (!f.get('imagen')?.size) errores.imagen = 'Selecciona una imagen del producto.';
  if (!planta.vivero_id || !activos.has(planta.vivero_id)) errores.vivero = 'Selecciona un vivero.';
  if (!planta.nombre_comun) errores.nombre = 'El nombre es obligatorio.';
  if (!CATEGORIAS.includes(planta.categoria)) errores.categoria = 'Selecciona una categoría.';
  if (!Number.isFinite(planta.precio) || planta.precio < 0.01 || form.elements.precio.validity.stepMismatch) errores.precio = 'Ingresa un precio desde Bs. 0.01 con hasta dos decimales.';
  if (!Number.isSafeInteger(planta.stock) || planta.stock < 0) errores.stock = 'El stock debe ser un entero ≥ 0.';
  if (esPlanta(planta.categoria) && !planta.luz) errores.luz = 'Indica la luz requerida.';
  if (esPlanta(planta.categoria) && !planta.riego) errores.riego = 'Indica el riego.';
  if (!Object.keys(errores).length && motivoInvalida(planta, activos)) errores.nombre = 'Datos inválidos.';
  return { planta, errores };
}

export function mostrarErrores(errores) {
  let primero = null;
  for (const [campo, id] of [['vivero', 'a-vivero'], ['nombre', 'a-nombre'], ['categoria', 'a-categoria'], ['precio', 'a-precio'], ['stock', 'a-stock'], ['luz', 'a-luz'], ['riego', 'a-riego'], ['imagen', 'a-imagen']]) {
    const input = document.getElementById(id);
    const msg = document.getElementById(`${id}-err`);
    msg.textContent = errores[campo] ?? '';
    input.setAttribute('aria-describedby', `${id}-err`);
    if (errores[campo]) { input.setAttribute('aria-invalid', 'true'); primero ??= input; } else input.removeAttribute('aria-invalid');
  }
  primero?.focus();
}

function opciones(select, etiqueta, pares) {
  const actual = select.value;
  select.replaceChildren(h('option', { value: '', texto: etiqueta }), ...pares.map(([value, texto]) => h('option', { value, texto })));
  select.value = pares.some(([value]) => value === actual) ? actual : '';
}

export function renderInventario(plantas, viveros, viverosPorId, actualizar) {
  const regiones = [...new Set(viveros.map(v => v.region))];
  opciones($('i-region'), 'Todas las regiones', regiones.map(r => [r, r]));
  const region = $('i-region').value;
  opciones($('i-vivero'), 'Todas las sucursales', viveros.filter(v => !region || v.region === region).map(v => [v.vivero_id, v.nombre]));
  opciones($('i-categoria'), 'Todas las categorías', CATEGORIAS.map(c => [c, c]));
  const lista = filtrar(plantas, {
    texto: $('i-texto').value, region, viveroId: $('i-vivero').value,
    categoria: $('i-categoria').value, estado: $('i-estado').value,
  }, viverosPorId);
  $('inventario-resumen').textContent = `${lista.length} de ${plantas.length} productos`;
  const contenedor = $('inventario-tabla');
  vaciar(contenedor);
  if (!lista.length) return;
  const encabezados = ['Imagen', 'Código', 'Producto', 'Sucursal', 'Categoría', 'Precio', 'Stock', 'Estado', 'Acción'];
  const filas = lista.map(p => h('tr', {},
    h('td', {}, imagen(p.imagen_url, '', 'inventario-imagen')),
    h('td', { texto: p.planta_id }),
    h('th', { scope: 'row', texto: p.nombre_comun }),
    h('td', { texto: viverosPorId.get(p.vivero_id).nombre }),
    h('td', { texto: p.categoria }),
    h('td', { texto: formatear(aCentavos(p.precio)) }),
    h('td', { texto: p.stock }),
    h('td', {}, etiquetaStock(p, true)),
    h('td', {}, botonStock(p, 'Actualizar stock', actualizar)),
  ));
  contenedor.append(h('table', {},
    h('thead', {}, h('tr', {}, encabezados.map(texto => h('th', { scope: 'col', texto })))),
    h('tbody', {}, filas),
  ));
}

function botonStock(p, texto, actualizar) {
  return h('button', { type: 'button', class: 'btn', texto, 'aria-label': `${texto}: ${p.nombre_comun}`, onclick: () => actualizar(p) });
}

export function renderAlertas(plantas, viveros, viverosPorId, actualizar) {
  const lista = plantas.filter(p => estadoStock(p.stock) !== 'disponible').sort((a, b) => a.stock - b.stock);
  const agotados = lista.filter(p => p.stock === 0).length;
  $('alertas-cuenta').textContent = `(${lista.length})`;
  const indicadores = $('admin-indicadores');
  vaciar(indicadores);
  for (const [titulo, cantidad] of [
    ['Sucursales activas', viveros.length], ['Productos', plantas.length],
    ['Stock bajo', lista.length - agotados], ['Agotados', agotados],
  ]) {
    indicadores.append(h('div', { class: 'pedidos-indicador' }, h('dt', { texto: titulo }), h('dd', { texto: cantidad })));
  }
  const alertas = $('lista-stock');
  vaciar(alertas);
  for (const p of lista) {
    const nombre = viverosPorId.get(p.vivero_id).nombre;
    alertas.append(h('li', {},
      h('div', {}, h('strong', { texto: p.nombre_comun }), h('span', { texto: ` · ${nombre} · ${p.stock} unidades` })),
      etiquetaStock(p, true), botonStock(p, 'Reponer', actualizar),
    ));
  }
  if (!lista.length) alertas.append(h('li', { texto: 'Sin alertas de stock.' }));
}

export function calcularStock(actual, modo, cantidad) {
  const reponer = modo === 'reponer';
  if (!Number.isSafeInteger(cantidad) || cantidad < (reponer ? 1 : 0)) return null;
  const total = reponer ? actual + cantidad : cantidad;
  return Number.isSafeInteger(total) ? total : null;
}
