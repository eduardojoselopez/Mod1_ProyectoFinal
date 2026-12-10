// Simulación académica: no proporciona autenticación ni autorización seguras.
const KEY = 'bm_sesion_demo_v1';
const KEY_REGISTRO = 'bm_usuarios_demo_v1';
function cuentasRegistradas() {
  try {
    const cuentas = JSON.parse(localStorage.getItem(KEY_REGISTRO));
    return Array.isArray(cuentas) ? cuentas : [];
  } catch { return []; }
}

async function derivarClave(clave, sal) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(sal), iterations: 600000,
  }, material, 256);
  return Array.from(new Uint8Array(bits)).join(',');
}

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
const perfil = ({id,nombre,email}) => ({id,nombre,email,rol: id === 'admin' ? 'admin' : 'cliente'});
export const usuarioActual = () => sesion && Date.now() < caducidad ? sesion : null;
export const esAdmin = () => usuarioActual()?.rol === 'admin';
function recuperar() {
  try {
    const dato = JSON.parse(sessionStorage.getItem(KEY));
    const cuenta = CUENTAS.find(c => c.id === dato?.id) ?? cuentasRegistradas().find(c => c.id === dato?.id);
    if (cuenta && Number.isFinite(dato.expira) && dato.expira > Date.now() && dato.expira <= Date.now()+DURACION) {
      sesion = perfil(cuenta); caducidad = dato.expira;
    } else sessionStorage.removeItem(KEY);
  } catch { /* almacenamiento inaccesible: continuar como invitado */ }
}
export function iniciarAuth({alCambiar,alEntrarAdmin,anunciar}) {
  const dialog = $('login-dialog'), form = $('login-form'), email = $('login-email'), pass = $('login-password'), toggle = $('login-toggle');
  const login = $('btn-login'), logout = $('btn-logout'), estado = $('cuenta-estado'), general = $('login-error'), contexto = $('login-contexto');
  const registro = $('registro-panel'), registroForm = $('registro-form');
  let requiereAdmin = false, trigger = null, version = 0, comprobando = false;
  function visibilidadRegistro() {
    const tipo = $('registro-visible').checked ? 'text' : 'password';
    $('registro-clave').type = tipo;
    $('registro-confirmacion').type = tipo;
  }
  function limpiarRegistro() {
    if (!registroForm) return;
    registroForm.reset();
    registro.open = false;
    $('registro-msg').textContent = '';
    $('registro-exito').hidden = true;
    visibilidadRegistro();
  }
  $('registro-visible')?.addEventListener('change', visibilidadRegistro);
  registroForm?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!dialog.open || requiereAdmin || usuarioActual()) return;
    const mensaje = $('registro-msg');
    const datos = new FormData(registroForm);
    const nombre = datos.get('nombre').trim();
    const correo = datos.get('email').trim().toLowerCase();
    const clave = datos.get('clave');
    const correoInput = $('registro-email');
    correoInput.value = correo;
    const invalidar = (campo, texto) => { mensaje.textContent = texto; $(campo).focus(); };
    if (!nombre) return invalidar('registro-nombre', 'Ingresa tu nombre completo.');
    if (!correoInput.validity.valid) return invalidar('registro-email', 'Ingresa un correo electrónico válido.');
    if (clave.length < 8) return invalidar('registro-clave', 'Ingresa una contraseña de al menos 8 caracteres.');
    if (clave !== datos.get('confirmacion')) return invalidar('registro-confirmacion', 'Las contraseñas deben coincidir.');
    const boton = registroForm.querySelector('button[type=submit]');
    if (boton.disabled) return;
    boton.disabled = true;
    mensaje.textContent = '';
    $('registro-exito').hidden = true;
    const actual = version;
    try {
      const sal = Array.from(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await derivarClave(clave, sal);
      if (actual !== version || !dialog.open) return;
      const cuentas = cuentasRegistradas();
      if ([...CUENTAS, ...cuentas].some(c => c.email === correo)) {
        return invalidar('registro-email', 'Este correo ya está registrado.');
      }
      cuentas.push({id: crypto.randomUUID(), nombre, email: correo, sal, hash});
      localStorage.setItem(KEY_REGISTRO, JSON.stringify(cuentas));
      limpiarRegistro();
      email.value = correo;
      pass.value = '';
      errorCampo(email); errorCampo(pass); errorGeneral();
      const exito = $('registro-exito');
      exito.hidden = false;
      exito.textContent = 'Cuenta creada. Ya puedes iniciar sesión.';
      pass.focus();
    } catch {
      mensaje.textContent = 'No se pudo guardar la cuenta. Abre el demo en localhost y verifica el almacenamiento del navegador.';
    } finally { boton.disabled = false; }
  });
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
    version++;
    requiereAdmin=admin; trigger=origen; limpiar(); contexto.hidden=!admin;
    if (registro) { registro.hidden = admin; limpiarRegistro(); }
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
  form.addEventListener('submit',async e=>{
    e.preventDefault(); if (comprobando) return; errorCampo(email); errorCampo(pass); errorGeneral();
    const correo=email.value.trim().toLowerCase(); email.value=correo;
    if(!correo||!email.validity.valid)errorCampo(email,'Introduce un correo electrónico válido.');
    if(!pass.value)errorCampo(pass,'Introduce la contraseña de prueba.');
    const invalido=form.querySelector('[aria-invalid="true"]'); if(invalido){invalido.focus();return;}
    let c = CUENTAS.find(x => x.email === correo && x.password === pass.value);
    const cuenta = c ? null : cuentasRegistradas().find(x => x.email === correo);
    if (cuenta && !requiereAdmin) {
      const actual = version;
      try {
        comprobando = true;
        if (await derivarClave(pass.value, cuenta.sal) === cuenta.hash) c = cuenta;
      } catch { /* Una cuenta inválida se trata como credenciales incorrectas. */ }
      finally { comprobando = false; }
      if (actual !== version || !dialog.open) return;
    }
    if (requiereAdmin && (cuenta || (c && c.id !== 'admin'))) {
      errorGeneral('Este perfil no permite gestionar viveros. Selecciona Administrador.');
      return;
    }
    if (!c) { errorGeneral('Correo o contraseña incorrectos.'); pass.focus(); return; }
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
  dialog.addEventListener('close',()=>{version++;limpiar();limpiarRegistro();if(trigger?.isConnected&&!trigger.hidden)trigger.focus();trigger=null;});
  recuperar(); actualizar(); return {abrir};
}
