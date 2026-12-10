// Simulación académica: no proporciona autenticación ni autorización seguras.
const KEY = 'bm_sesion_demo_v1';
const DURACION = 8 * 60 * 60 * 1000;
const CUENTAS = [
  {id:'cliente',nombre:'Cliente demo',email:'cliente@botanimarket.test',password:'Cliente123',rol:'cliente'},
  {id:'marquina',nombre:'Marquina',email:'marquina@gmail.com',password:'marquina123',rol:'cliente'},
  {id:'elias',nombre:'Elias Merida',email:'eliasmerida@gmail.com',password:'elias123',rol:'cliente'},
  {id:'victor',nombre:'Victor Hugo',email:'victorhugo@gmail.com',password:'victor123',rol:'cliente'},
  {id:'admin',nombre:'Administrador demo',email:'admin@botanimarket.test',password:'Admin123',rol:'admin'},
];
let sesion = null, caducidad = 0, temporizador;
const $ = id => document.getElementById(id);
const perfil = ({id,nombre,email,rol}) => ({id,nombre,email,rol});
export const usuarioActual = () => sesion && Date.now() < caducidad ? sesion : null;
export const esAdmin = () => usuarioActual()?.rol === 'admin';
function recuperar() {
  try {
    const dato = JSON.parse(sessionStorage.getItem(KEY));
    const cuenta = CUENTAS.find(c => c.id === dato?.id);
    if (cuenta && Number.isFinite(dato.expira) && dato.expira > Date.now() && dato.expira <= Date.now()+DURACION) {
      sesion = perfil(cuenta); caducidad = dato.expira;
    } else sessionStorage.removeItem(KEY);
  } catch { /* almacenamiento inaccesible: continuar como invitado */ }
}
export function iniciarAuth({alCambiar,alEntrarAdmin,anunciar}) {
  const dialog = $('login-dialog'), form = $('login-form'), email = $('login-email'), pass = $('login-password'), toggle = $('login-toggle');
  const login = $('btn-login'), logout = $('btn-logout'), estado = $('cuenta-estado'), general = $('login-error'), contexto = $('login-contexto');
  let requiereAdmin = false, trigger = null;
  function actualizar() {
    const user = usuarioActual();
    estado.hidden = !user; estado.textContent = user ? user.nombre : '';
    login.hidden = !!user; logout.hidden = !user; alCambiar(user);
    clearTimeout(temporizador);
    if (user) temporizador = setTimeout(() => salir('La sesión de demostración ha caducado.'), Math.max(0,caducidad-Date.now()));
  }
  function errorCampo(campo,texto='') {
    $(campo.id+'-error').textContent=texto;
    if(texto) campo.setAttribute('aria-invalid','true'); else campo.removeAttribute('aria-invalid');
  }
  function errorGeneral(texto='') { general.hidden=!texto; general.textContent=texto; }
  function ocultarClave() { pass.type='password'; toggle.textContent='Mostrar'; toggle.setAttribute('aria-pressed','false'); }
  function limpiar() { form.reset(); ocultarClave(); errorCampo(email); errorCampo(pass); errorGeneral(); }
  function abrir({admin=false,origen=document.activeElement}={}) {
    if(dialog.open)return;
    requiereAdmin=admin; trigger=origen; limpiar(); contexto.hidden=!admin;
    contexto.textContent=admin?'La gestión de viveros requiere el perfil de administrador de demostración.':'';
    dialog.showModal(); email.focus();
  }
  function salir(mensaje='Sesión cerrada. Puedes seguir explorando como invitado.') {
    sesion=null; caducidad=0; try {sessionStorage.removeItem(KEY);} catch {}
    actualizar(); anunciar(mensaje); login.focus();
  }
  function demo(id) {
    const c=CUENTAS.find(c=>c.id===id); email.value=c.email; pass.value=c.password;
    ocultarClave(); errorCampo(email); errorCampo(pass); errorGeneral(); email.focus();
  }
  form.addEventListener('submit',e=>{
    e.preventDefault(); errorCampo(email); errorCampo(pass); errorGeneral();
    const correo=email.value.trim().toLowerCase(); email.value=correo;
    if(!correo||!email.validity.valid)errorCampo(email,'Introduce un correo electrónico válido.');
    if(!pass.value)errorCampo(pass,'Introduce la contraseña de prueba.');
    const invalido=form.querySelector('[aria-invalid="true"]'); if(invalido){invalido.focus();return;}
    const c=CUENTAS.find(x=>x.email===correo&&x.password===pass.value);
    if(!c){errorGeneral('Correo o contraseña incorrectos. Usa una cuenta de prueba.');pass.focus();return;}
    if(requiereAdmin&&c.rol!=='admin'){errorGeneral('Este perfil no permite gestionar viveros. Selecciona Administrador.');return;}
    sesion=perfil(c); caducidad=Date.now()+DURACION; let guardada=true;
    try {sessionStorage.setItem(KEY,JSON.stringify({id:c.id,expira:caducidad}));} catch {guardada=false;}
    const entrarAdmin=requiereAdmin; trigger=null; limpiar(); dialog.close(); actualizar();
    anunciar(`Sesión iniciada como ${c.nombre}.${guardada?'':' La sesión no se conservará al recargar.'}`);
    if(entrarAdmin)alEntrarAdmin();else logout.focus();
  });
  email.addEventListener('input',()=>{errorCampo(email);errorGeneral();});
  pass.addEventListener('input',()=>{errorCampo(pass);errorGeneral();});
  toggle.addEventListener('click',()=>{const mostrar=pass.type==='password';pass.type=mostrar?'text':'password';toggle.textContent=mostrar?'Ocultar':'Mostrar';toggle.setAttribute('aria-pressed',String(mostrar));});
  login.addEventListener('click',()=>abrir()); logout.addEventListener('click',()=>salir());
  $('login-cerrar').addEventListener('click',()=>dialog.close()); $('login-invitado').addEventListener('click',()=>dialog.close());
  for (const id of ['cliente','marquina','elias','victor','admin']) $('demo-'+id)?.addEventListener('click',()=>demo(id));
  dialog.addEventListener('close',()=>{limpiar();if(trigger?.isConnected&&!trigger.hidden)trigger.focus();trigger=null;});
  recuperar(); actualizar(); return {abrir};
}
