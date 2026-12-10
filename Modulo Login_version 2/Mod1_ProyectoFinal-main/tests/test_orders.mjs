// Node 22+: node tests/test_orders.mjs. Lógica real con almacenamiento y DOM de auth simulados.
import assert from 'node:assert/strict';
import * as Auth from '../js/auth.js';
import * as Orders from '../js/orders.js';
import * as Checkout from '../js/checkout.js';
import {CLAVES} from '../js/storage.js';
const ids=['login-dialog','login-form','login-email','login-password','login-toggle','btn-login','btn-logout','cuenta-estado','login-error','login-contexto','login-email-error','login-password-error','login-cerrar','login-invitado','demo-cliente','demo-marquina','demo-elias','demo-victor','demo-admin'];
const els=new Map();
class El extends EventTarget{constructor(id){super();this.id=id;this.value='';this.hidden=false;this.attrs=new Map();this.type='password';this.isConnected=true;}setAttribute(k,v){this.attrs.set(k,v)}removeAttribute(k){this.attrs.delete(k)}focus(){document.activeElement=this}click(){this.dispatchEvent(new Event('click'))}get validity(){return {valid:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.value)}}querySelector(){return [els.get('login-email'),els.get('login-password')].find(e=>e.attrs.get('aria-invalid')==='true')}reset(){els.get('login-email').value='';els.get('login-password').value=''}showModal(){this.open=true}close(){this.open=false;this.dispatchEvent(new Event('close'))}}
for(const id of ids)els.set(id,new El(id));
globalThis.document={getElementById:id=>els.get(id),activeElement:null};
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
globalThis.sessionStorage=storage();globalThis.localStorage=storage();
const $=id=>els.get(id),auth=Auth.iniciarAuth({alCambiar:()=>{},alEntrarAdmin:()=>{},anunciar:()=>{}});
function login(id){auth.abrir();$('demo-'+id).click();$('login-form').dispatchEvent(new Event('submit',{cancelable:true}));assert.equal(Auth.usuarioActual().id,id)}
const salir=()=>$('btn-logout').click();
const grupos=[{vivero:{vivero_id:'V1',nombre:'Vivero Norte'},lineas:[{planta:{planta_id:'P1',nombre_comun:'Rosa'},cantidad:2,precioCent:1000,subtotalCent:2000}],subtotalCent:2000},{vivero:{vivero_id:'V2',nombre:'Vivero Sur'},lineas:[{planta:{planta_id:'P2',nombre_comun:'Orquídea'},cantidad:1,precioCent:3000,subtotalCent:3000}],subtotalCent:3000}];
const totales={grupos,totalCent:5000};
assert.equal(Checkout.validar({nombre:'',contacto:'x',modalidad:''}).valido,false);
const base=(n,modalidad='retiro')=>Checkout.crearComprobante({nombre:n,contacto:'70000000',modalidad},totales,new Date('2026-12-10T02:00:00Z'));
const legacy=base('Reserva anterior');localStorage.setItem(CLAVES.reserva,JSON.stringify(legacy));
const pedidos=[];
for(const [id,nombre,modalidad] of [['marquina','Marquina','retiro'],['elias','Elias Merida','envio'],['victor','Victor Hugo','retiro']]){
 login(id);const p=base(nombre,modalidad);pedidos.push(p);assert.equal(p.totalCent,modalidad==='envio'?6500:5000);assert.equal(p.grupos.length,2);assert.equal(Orders.registrar(p).ok,true);assert.equal(Orders.registrar(p).ok,false);assert.equal(Orders.historial().ok,false);assert.equal(Orders.cancelar(p.codigo,'llamada').ok,false);salir();
}
login('admin');let h=Orders.historial();assert.equal(h.ok,true);assert.equal(h.pedidos.length,4);assert.equal(Orders.filtrarPedidos(h.pedidos,{texto:'eliasmerida@gmail.com'}).length,1);assert.equal(Orders.filtrarPedidos(h.pedidos,{texto:'ELÍAS'}).length,1);assert.equal(Orders.filtrarPedidos(h.pedidos,{fecha:'2026-12-09',vivero:'V2'}).length,4);assert.equal(Orders.horaPedido(pedidos[0].fecha),'22:00:00');assert.equal(Orders.cancelar(pedidos[1].codigo,'  ').ok,false);assert.equal(Orders.cancelar(pedidos[1].codigo,'Cliente llamó',new Date('2026-12-10T02:10:00Z')).ok,true);assert.equal(Orders.cancelar(pedidos[1].codigo,'Duplicado').ok,false);salir();login('admin');h=Orders.historial();assert.equal(h.pedidos.length,4);const cancelados=Orders.filtrarPedidos(h.pedidos,{estado:'cancelado'});assert.equal(cancelados.length,1);assert.equal(cancelados[0].cancelacion.por,'admin@botanimarket.test');assert.equal(cancelados[0].cancelacion.motivo,'Cliente llamó');assert.equal(cancelados[0].totalCent,6500);assert.equal(cancelados[0].cuentaId,'elias');
const guardar=localStorage.setItem;localStorage.setItem=()=>{throw new Error('Cuota simulada')};const anterior=localStorage.getItem(CLAVES.pedidos);assert.equal(Orders.cancelar(pedidos[0].codigo,'Prueba fallo').ok,false);assert.equal(localStorage.getItem(CLAVES.pedidos),anterior);localStorage.setItem=guardar;localStorage.setItem(CLAVES.pedidos,'malformado');assert.equal(Orders.historial().ok,false);assert.equal(localStorage.getItem(CLAVES.pedidos),'malformado');salir();
console.log('OK: tres clientes, migración, historial acumulativo, permisos, duplicados, envío, fecha Bolivia, filtros, cancelación persistente, error de escritura y conservación ante corrupción.');
