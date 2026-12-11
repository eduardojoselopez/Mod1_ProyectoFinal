// MOD-06: alta simulada de plantas (v1)
import { CATEGORIAS, motivoInvalida } from './api.js';
import { h, vaciar } from './ui.js';

export function poblarSelects(viveros) {
  const sv = document.getElementById('a-vivero');
  const sc = document.getElementById('a-categoria');
  vaciar(sv); vaciar(sc);
  sv.append(h('option', { value: '', texto: 'Selecciona una sucursal' }), ...viveros.filter((v) => v.activo).map((v) => h('option', { value: v.vivero_id, texto: v.nombre })));
  sc.append(h('option', { value: '', texto: 'Selecciona una categoría' }), ...CATEGORIAS.map((c) => h('option', { value: c, texto: c })));
}

const sanitizar = (t, max) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** @returns {{planta?:object, errores:Record<string,string>}} */
export function leerFormulario(form, viveros) {
  const f = new FormData(form);
  const planta = {
    planta_id: `PLT-L-${Date.now()}`,
    vivero_id: String(f.get('vivero_id') ?? ''),
    nombre_comun: sanitizar(f.get('nombre_comun'), 80),
    nombre_cientifico: sanitizar(f.get('nombre_cientifico'), 80) || undefined,
    categoria: String(f.get('categoria') ?? ''),
    precio: Number(f.get('precio')),
    stock: f.get('stock') === '' ? NaN : Number(f.get('stock')),
    luz: sanitizar(f.get('luz'), 80),
    riego: sanitizar(f.get('riego'), 80),
    pet_friendly: f.get('pet_friendly') === 'on',
    imagen_url: 'assets/img/plant-placeholder.svg',
    descripcion: sanitizar(f.get('descripcion'), 300),
  };
  const activos = new Set(viveros.filter((v) => v.activo).map((v) => v.vivero_id));
  const errores = {};
  if (!planta.vivero_id || !activos.has(planta.vivero_id)) errores.vivero = 'Selecciona una sucursal.';
  if (!planta.nombre_comun) errores.nombre = 'El nombre es obligatorio.';
  if (!CATEGORIAS.includes(planta.categoria)) errores.categoria = 'Selecciona una categoría.';
  if (!(planta.precio > 0)) errores.precio = 'El precio debe ser mayor a 0.';
  if (!Number.isInteger(planta.stock) || planta.stock < 0) errores.stock = 'El stock debe ser un entero ≥ 0.';
  if (!planta.luz) errores.luz = 'Indica la luz requerida.';
  if (!planta.riego) errores.riego = 'Indica el riego.';
  if (!Object.keys(errores).length && motivoInvalida(planta, activos)) errores.nombre = 'Datos inválidos.';
  return { planta, errores };
}

export function mostrarErrores(errores) {
  let primero = null;
  for (const [campo, id] of [['vivero', 'a-vivero'], ['nombre', 'a-nombre'], ['categoria', 'a-categoria'], ['precio', 'a-precio'], ['stock', 'a-stock'], ['luz', 'a-luz'], ['riego', 'a-riego']]) {
    const input = document.getElementById(id);
    const msg = document.getElementById(`${id}-err`);
    msg.textContent = errores[campo] ?? '';
    input.setAttribute('aria-describedby', `${id}-err`);
    if (errores[campo]) { input.setAttribute('aria-invalid', 'true'); primero ??= input; } else input.removeAttribute('aria-invalid');
  }
  primero?.focus();
}

export function renderLista(ul, custom, viverosPorId) {
  vaciar(ul);
  if (!custom.length) { ul.append(h('li', { texto: 'Aún no hay plantas registradas.' })); return; }
  ul.append(...custom.map((p) => h('li', { texto: `${p.nombre_comun} — ${viverosPorId.get(p.vivero_id)?.nombre ?? p.vivero_id} — Bs. ${Number(p.precio).toFixed(2)} (stock ${p.stock})` })));
}
