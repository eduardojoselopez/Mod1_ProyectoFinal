// Prueba unitaria de lógica y eventos, sin navegador ni servidor.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../js/auth.js', import.meta.url), 'utf8');
const auth = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const ids = ['login-dialog','login-form','login-email','login-password','login-toggle','btn-login','btn-logout','cuenta-estado','login-error','login-contexto','login-email-error','login-password-error','login-cerrar','login-invitado','demo-cliente','demo-marquina','demo-elias','demo-victor','demo-admin'];
const els = new Map();
class Element extends EventTarget {
  constructor(id) { super(); this.id=id; this.value=''; this.hidden=false; this.attrs=new Map(); this.type='password'; this.isConnected=true; }
  setAttribute(k,v){this.attrs.set(k,v)} removeAttribute(k){this.attrs.delete(k)}
  focus(){document.activeElement=this} click(){this.dispatchEvent(new Event('click'))}
  get validity(){return {valid:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.value)}}
  querySelector(){return [els.get('login-email'),els.get('login-password')].find(e=>e.attrs.get('aria-invalid')==='true')}
  reset(){els.get('login-email').value='';els.get('login-password').value=''}
  showModal(){this.open=true} close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
for(const id of ids) els.set(id,new Element(id));
globalThis.document={getElementById:id=>els.get(id),activeElement:null};
const store=new Map();globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const $=id=>els.get(id);const submit=()=>$('login-form').dispatchEvent(new Event('submit',{cancelable:true}));let adminEntered=0;let changed;let message;
const ui=auth.iniciarAuth({alCambiar:u=>changed=u,alEntrarAdmin:()=>adminEntered++,anunciar:m=>message=m});
assert.equal(auth.usuarioActual(),null); assert.equal($('btn-login').hidden,false);
ui.abrir();submit();assert.equal($('login-email').attrs.get('aria-invalid'),'true');assert.equal(document.activeElement.id,'login-email');
$('demo-cliente').click();$('login-password').value='wrong';submit();assert.match($('login-error').textContent,/incorrectos/);
$('demo-cliente').click();$('login-toggle').click();assert.equal($('login-password').type,'text');$('login-toggle').click();assert.equal($('login-password').type,'password');submit();assert.equal(changed.rol,'cliente');assert.equal(auth.esAdmin(),false);assert.equal($('login-password').value,'');assert.equal($('login-dialog').open,false);
assert.deepEqual(Object.keys(JSON.parse(store.get('bm_sesion_demo_v1'))).sort(),['expira','id']);assert.match(message,/Sesión iniciada/);
$('btn-logout').click();assert.equal(changed,null);assert.equal(store.size,0);
ui.abrir({admin:true});$('demo-cliente').click();submit();assert.match($('login-error').textContent,/no permite/);assert.equal(adminEntered,0);
$('demo-admin').click();submit();assert.equal(auth.esAdmin(),true);assert.equal(adminEntered,1);
$('btn-logout').click();assert.equal(auth.esAdmin(),false);assert.equal(store.size,0);
for(const [id,email,nombre,clave] of [['marquina','Marquina@gmail.com','Marquina','marquina123'],['elias','Eliasmerida@gmail.com','Elias Merida','elias123'],['victor','Victorhugo@gmail.com','Victor Hugo','victor123']]){
  ui.abrir();$('demo-'+id).click();assert.equal($('login-password').value,clave);$('login-email').value=email;submit();assert.equal(auth.usuarioActual().nombre,nombre);assert.equal(auth.usuarioActual().email,email.toLowerCase());assert.equal(auth.esAdmin(),false);$('btn-logout').click();
}
ui.abrir();$('login-invitado').click();assert.equal($('login-dialog').open,false);assert.equal(auth.usuarioActual(),null);
console.log('OK: estado inicial, campos vacíos, clave inválida, mostrar/ocultar, cliente, almacenamiento sin clave, logout, restricción de rol, administrador e invitado.');
