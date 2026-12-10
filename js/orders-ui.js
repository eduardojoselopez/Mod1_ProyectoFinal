import {h,vaciar,icono} from './ui.js';
import {formatear} from './cart.js';
import {fechaPedido,horaPedido,filtrarPedidos} from './orders.js';
import { tieneComunicado } from './directorio.js';
const $=id=>document.getElementById(id);
const modalidad=p=>p.cliente.modalidad==='envio'?'Domicilio':'Retiro';
const estado=p=>h('span',{class:`pedido-estado ${p.estado==='cancelado'?'cancelado':''}`,texto:p.estado==='cancelado'?'Cancelado':'Reservado'});
const celda=(...x)=>h('td',{},...x);
const cliente=p=>p.cuentaNombre||p.cliente.nombre;
const sucursalesSuspendidas = (p, viveros) => p.estado === 'reservado'
  ? p.grupos.filter(g => tieneComunicado(viveros?.get(g.vivero.id))).map(g => g.vivero.nombre) : [];

export function renderHistorial(resultado,{ver,cancelar,viveros:directorio}){
  const cont=$('pedidos-tabla'); vaciar(cont); vaciar($('pedidos-indicadores'));
  $('pedidos-error').textContent=resultado.ok?'':'No se pudo leer el historial local. No se eliminaron los registros. Revisa el almacenamiento del navegador.';
  $('pedidos-msg').textContent=''; if(!resultado.ok)return;
  const pedidos=resultado.pedidos;
  const activos = pedidos.filter(p => p.estado === 'reservado');
  for (const [nombre, n, tono, glyph] of [
    ['Total de pedidos', pedidos.length, 'azul', 'orders'],
    ['Reservas activas', activos.length, 'salvia', 'check'],
    ['Reservas canceladas', pedidos.length - activos.length, 'rojo', 'warning'],
    ['Importe reservado activo', formatear(activos.reduce((total, p) => total + p.totalCent, 0)), 'azul', 'orders'],
  ]) {
    $('pedidos-indicadores').append(h('div', { class: `pedidos-indicador indicador--${tono}` },
      icono(glyph), h('span', { texto: nombre }), h('strong', { texto: n })));
  }
  const select=$('p-vivero'), valor=select.value, viveros=new Map();
  for(const p of pedidos) for(const g of p.grupos) viveros.set(g.vivero.id||g.vivero.nombre,g.vivero.nombre);
  vaciar(select);select.append(h('option',{value:'',texto:'Todas'}),...[...viveros].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,nombre])=>h('option',{value:id,texto:nombre})));select.value=viveros.has(valor)?valor:'';
  const lista=filtrarPedidos(pedidos,{texto:$('p-texto').value,fecha:$('p-fecha').value,vivero:select.value,estado:$('p-estado').value});
  $('pedidos-msg').textContent=`${lista.length} de ${pedidos.length} pedidos · hora de Bolivia`;
  if(!lista.length){cont.append(h('p',{class:'pedido-vacio',texto:pedidos.length?'No hay pedidos que coincidan con los filtros.':'Todavía no hay pedidos. Realiza una reserva desde el catálogo para verla aquí.'}));return;}
  const tabla=h('table',{},h('caption',{class:'sr-only',texto:'Historial de reservas. Selecciona el código para ver el detalle.'}),h('thead',{},h('tr',{},['Pedido','Cliente','Fecha','Hora','Sucursal(es)','Modalidad','Total','Estado','Acciones'].map(t=>h('th',{scope:'col',texto:t})))));
  const body=h('tbody');
  for(const p of lista){
    const link=h('button',{type:'button',class:'pedido-link',texto:p.codigo,onclick:e=>ver(p,e.currentTarget),'aria-label':`Ver detalle de pedido ${p.codigo}`});
    const suspendidas = sucursalesSuspendidas(p, directorio);
    body.append(h('tr',{},celda(link),celda(h('strong',{texto:cliente(p)}),h('small',{texto:p.cuenta||p.cliente.contacto}),p.cuentaNombre&&p.cuentaNombre!==p.cliente.nombre?h('small',{texto:`Reserva a nombre de ${p.cliente.nombre}`}):null),celda(fechaPedido(p.fecha)),celda(horaPedido(p.fecha)),celda(p.grupos.map(g=>h('div',{texto:g.vivero.nombre})),
      suspendidas.length ? h('small', { class: 'pedido-suspension', texto: `Sucursal suspendida: ${suspendidas.join(', ')}` }) : null),
      celda(modalidad(p)),celda(h('strong',{texto:formatear(p.totalCent)})),celda(estado(p)),celda(p.estado==='cancelado'?h('span',{texto:'Sin acciones'}):h('button',{type:'button',class:'btn pedido-cancelar',texto:'Cancelar', 'aria-label':`Cancelar pedido ${p.codigo}`,onclick:e=>cancelar(p,e.currentTarget)}))));
  }
  tabla.append(body);cont.append(tabla);
}
export function renderDetalle(cont,p,{cerrar,viveros}){
  vaciar(cont);
  const datos = [['Cliente',cliente(p)],['Nombre de reserva',p.cliente.nombre],['Cuenta',p.cuenta||'Invitado o reserva anterior'],['Contacto',p.cliente.contacto],['Modalidad',modalidad(p)]];
  const suspendidas = sucursalesSuspendidas(p, viveros);
  const detalle = h('div', { class: 'pedido-detalle' },
    h('header', { class: 'pedido-identidad' }, h('div', {}, h('strong', { texto: p.codigo }),
      h('p', { class: 'nota', texto: `${fechaPedido(p.fecha)} · ${horaPedido(p.fecha)} (Bolivia)` })), estado(p)),
    suspendidas.length ? h('p', { class: 'pedido-suspension', texto: `Sucursal suspendida: ${suspendidas.join(', ')}. La reserva sigue registrada.` }) : null,
    h('section', { class: 'grupo' }, h('h3', { texto: 'Datos del cliente y entrega' }),
      h('dl', {}, datos.flatMap(([k, v]) => [h('dt', { texto: k }), h('dd', { texto: v })]))),
    ...p.grupos.map(g => h('section', { class: 'grupo' }, h('h3', { texto: g.vivero.nombre }),
      g.vivero.zona ? h('p', { class: 'nota', texto: g.vivero.zona }) : null,
      ...g.lineas.map(l => h('p', { class: 'subtotal' }, h('span', { texto: `${l.cantidad} × ${l.nombre} (${formatear(l.precioCent)} c/u)` }), h('strong', { texto: formatear(l.subtotalCent) }))),
      h('p', { class: 'subtotal' }, 'Subtotal sucursal', h('strong', { texto: formatear(g.subtotalCent) })))),
    h('section', { class: 'grupo pedido-importe' }, h('h3', { texto: 'Resumen económico' }),
      h('p', { class: 'subtotal' }, 'Productos', h('strong', { texto: formatear(p.subtotalCent) })),
      h('p', { class: 'subtotal' }, 'Envío', h('strong', { texto: formatear(p.envioCent) })),
      h('p', { class: 'total' }, 'Importe reservado original', h('strong', { texto: formatear(p.totalCent) }))));
  if(p.cancelacion)detalle.append(h('section',{class:'grupo'},h('h3',{texto:'Datos de cancelación'}),h('p',{texto:`Fecha: ${fechaPedido(p.cancelacion.fecha)} · ${horaPedido(p.cancelacion.fecha)}`}),h('p',{texto:`Administrador: ${p.cancelacion.por}`}),h('p',{texto:`Motivo: ${p.cancelacion.motivo}`})));
  cont.append(h('h2',{id:'modal-titulo',tabindex:'-1',texto:'Detalle del pedido'}),detalle,h('button',{type:'button',class:'btn btn--primario',texto:'Volver al historial',onclick:cerrar}));
}
export function renderCancelar(cont,p,{confirmar,cerrar}){
  vaciar(cont);const form=h('form',{novalidate:true,onsubmit:e=>{e.preventDefault();confirmar(form.querySelector('textarea').value);}},h('p',{texto:`¿Cancelar el pedido ${p.codigo} de ${cliente(p)}?`}),h('p',{class:'nota',texto:'La reserva quedará cancelada en todas sus sucursales. No se eliminará del historial ni se modificará el stock.'}),h('div',{class:'campo'},h('label',{for:'cancel-motivo',texto:'Motivo de cancelación (obligatorio)'}),h('textarea',{id:'cancel-motivo',rows:'3',maxlength:'250',required:true,'aria-describedby':'cancel-error',placeholder:'Ej.: el cliente solicitó cancelar por teléfono'}),h('p',{id:'cancel-error',class:'error',role:'alert'})),h('div',{class:'acciones'},h('button',{type:'button',class:'btn',texto:'Conservar pedido',onclick:cerrar}),h('button',{type:'submit',class:'btn pedido-cancelar',texto:'Confirmar cancelación'})));
  cont.append(h('h2',{id:'modal-titulo',tabindex:'-1',texto:'Cancelar pedido'}),form);
}
