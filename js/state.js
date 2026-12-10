// Estado en memoria con patrón setState → render
export const state = {
  viveros: [],
  categorias: [],
  plantas: [],
  viverosPorId: new Map(),
  plantasPorId: new Map(),
  filtros: { texto: '', viveroId: '', categoria: '', soloStock: false },
  paginaCatalogo: 1,
  carrito: [],
  cargando: true,
  error: null,
  persistenciaOk: true,
};

const oyentes = new Set();
export const suscribir = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

export function setState(parche) {
  Object.assign(state, parche);
  if (parche.viveros || parche.plantas) {
    state.viverosPorId = new Map(state.viveros.map((v) => [v.vivero_id, v]));
    state.plantasPorId = new Map(state.plantas.map((p) => [p.planta_id, p]));
  }
  oyentes.forEach((fn) => fn(state));
}
