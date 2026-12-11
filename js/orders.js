// Historial académico local. Cada pedido es una instantánea, no una referencia al catálogo.
import { CLAVES, guardar } from './storage.js';
import { esAdmin, usuarioActual } from './auth.js';
export const ZONA = 'America/La_Paz';
export const fechaPedido = (iso) => new Intl.DateTimeFormat('es-BO', {timeZone:ZONA, year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
export const horaPedido = (iso) => new Intl.DateTimeFormat('es-BO', {timeZone:ZONA,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(iso));
const valido = p => p && typeof p.codigo==='string' && Number.isFinite(Date.parse(p.fecha)) && p.cliente && Array.isArray(p.grupos) && p.grupos.length && p.grupos.every(g=>g.vivero && Array.isArray(g.lineas) && Number.isInteger(g.subtotalCent)) && Number.isInteger(p.totalCent);
function normalizar(p) {
  return {...p, estado:p.estado==='cancelado'?'cancelado':'reservado', subtotalCent:p.subtotalCent??p.totalCent, envioCent:p.envioCent??0};
}
// No usar leer(): una corrupción del historial no debe provocar su eliminación automática.
function cargar() {
  try {
    const raw=localStorage.getItem(CLAVES.pedidos);
    const lista=raw===null?[]:JSON.parse(raw);
    if(!Array.isArray(lista)||!lista.every(valido)) throw new Error('Historial inválido');
    const pedidos=lista.map(normalizar);
    // Recupera la última reserva del formato anterior, si todavía existe.
    const legacy=localStorage.getItem(CLAVES.reserva);
    if(legacy!==null) {
      let anterior; try { anterior=JSON.parse(legacy); } catch { anterior=null; }
      if(valido(anterior)&&!pedidos.some(p=>p.codigo===anterior.codigo)) {
        pedidos.push(normalizar(anterior));
        if(!guardar(CLAVES.pedidos,pedidos).ok) return {ok:false,pedidos:[]};
      }
    }
    return {ok:true,pedidos};
  } catch {return {ok:false,pedidos:[]};}
}
export function historial() {
  if(!esAdmin()) return {ok:false,pedidos:[]};
  const r=cargar();
  return {...r,pedidos:r.pedidos.sort((a,b)=>Date.parse(b.fecha)-Date.parse(a.fecha))};
}
export function registrar(pedido) {
  if(!valido(pedido)) return {ok:false};
  const r=cargar(); if(!r.ok) return {ok:false};
  if(r.pedidos.some(p=>p.codigo===pedido.codigo)) return {ok:false};
  const registro=normalizar({...pedido,estado:'reservado',cuenta:usuarioActual()?.email??null, cuentaNombre:usuarioActual()?.nombre??null, cuentaId:usuarioActual()?.id??null});
  return guardar(CLAVES.pedidos,[...r.pedidos,registro]);
}
export function cancelar(codigo,motivo,fecha=new Date()) {
  if(!esAdmin()) return {ok:false,error:'Acceso exclusivo de administrador.'};
  const texto=String(motivo??'').trim().slice(0,250);
  if(!texto) return {ok:false,error:'Indica el motivo de cancelación.'};
  const r=cargar(); if(!r.ok) return {ok:false,error:'No se pudo leer el historial.'};
  const pedido=r.pedidos.find(p=>p.codigo===codigo);
  if(!pedido||pedido.estado==='cancelado') return {ok:false,error:'El pedido no existe o ya fue cancelado.'};
  const actualizado={...pedido,estado:'cancelado',cancelacion:{fecha:fecha.toISOString(),motivo:texto,por:usuarioActual().email}};
  if(!guardar(CLAVES.pedidos,r.pedidos.map(p=>p.codigo===codigo?actualizado:p)).ok) return {ok:false,error:'No se pudo guardar la cancelación. El pedido no se modificó.'};
  return {ok:true,pedido:actualizado};
}
export function filtrarPedidos(pedidos,{texto='',fecha='',vivero='',estado=''}={}) {
  const norm=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const dia=iso=>{const partes=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:ZONA,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));return `${partes.year}-${partes.month}-${partes.day}`;};
  return pedidos.filter(p=>(!texto||norm([p.codigo,p.cliente.nombre,p.cliente.contacto,p.cuenta,p.cuentaNombre,...p.grupos.map(g=>g.vivero.nombre)].join(' ')).includes(norm(texto.trim())))&&(!fecha||dia(p.fecha)===fecha)&&(!vivero||p.grupos.some(g=>(g.vivero.id||g.vivero.nombre)===vivero))&&(!estado||p.estado===estado));
}
