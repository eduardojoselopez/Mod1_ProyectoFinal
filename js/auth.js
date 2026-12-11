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
  {id:'admin',nombre:'Administrador',email:'admin@botanimarket.test',password:'Admin123',rol:'admin'},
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
export function iniciarAuth({alCambiar,alEntrarAdmin,anunciar,notificaciones}) {
  const dialog = $('login-dialog'), form = $('login-form'), email = $('login-email'), pass = $('login-password'), toggle = $('login-toggle');
  const login = $('btn-login'), logout = $('btn-logout'), estado = $('cuenta-estado'), general = $('login-error'), contexto = $('login-contexto');
  const registro = $('registro-panel'), registroForm = $('registro-form');
  const vistaLogin = $('vista-login-btn'), vistaRegistro = $('vista-registro-btn');
  let requiereAdmin = false, trigger = null, version = 0, comprobando = false;
  let suspendido = false;
  async function avisoEnAcceso(tipo, titulo, texto, campo) {
    if (!notificaciones?.disponible() || suspendido) return;
    suspendido = true;
    await new Promise(resolve => {
      dialog.addEventListener('close', resolve, { once: true });
      dialog.close();
    });
    try { await notificaciones[tipo](titulo, { texto, foco: null }); }
    finally {
      suspendido = false;
      if (!dialog.open) dialog.showModal();
      campo.focus();
    }
  }
  function mostrarVista(crear, enfocar = true) {
    if (!registro) return;
    version++;
    $('login-panel').hidden = crear;
    registro.hidden = !crear;
    vistaLogin.setAttribute('aria-pressed', String(!crear));
    vistaRegistro.setAttribute('aria-pressed', String(crear));
    $('login-titulo').textContent = crear ? 'Crea tu cuenta' : 'Bienvenido a BotaniMarket';
    $('login-intro').textContent = crear ? 'Regístrate para iniciar sesión como cliente.' : 'Accede a tu cuenta o explora el catálogo como invitado.';
    if (enfocar) (crear ? $('registro-nombre') : email).focus();
  }
  vistaLogin?.addEventListener('click', () => mostrarVista(false));
  vistaRegistro?.addEventListener('click', () => { if (!requiereAdmin) mostrarVista(true); });
  $('registro-volver')?.addEventListener('click', () => mostrarVista(false));
  function visibilidadRegistro() {
    const tipo = $('registro-visible').checked ? 'text' : 'password';
    $('registro-clave').type = tipo;
    $('registro-confirmacion').type = tipo;
  }
  function limpiarRegistro() {
    if (!registroForm) return;
    registroForm.reset();
    $('registro-msg').textContent = '';
    delete $('registro-msg').dataset.tipo;
    limpiarErroresRegistro();
    $('registro-exito').hidden = true;
    visibilidadRegistro();
  }
  function limpiarErroresRegistro() {
    for (const campo of registroForm.querySelectorAll('[aria-invalid]')) {
      campo.removeAttribute('aria-invalid');
      campo.removeAttribute('aria-errormessage');
    }
  }
  $('registro-visible')?.addEventListener('change', visibilidadRegistro);
  registroForm?.addEventListener('input', ({target}) => {
    if (!target.hasAttribute('aria-invalid')) return;
    limpiarErroresRegistro();
    $('registro-msg').textContent = '';
  });
  registroForm?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!dialog.open || registro.hidden || requiereAdmin || usuarioActual()) return;
    const boton = registroForm.querySelector('button[type=submit]');
    if (boton.disabled) return;
    const mensaje = $('registro-msg');
    const datos = new FormData(registroForm);
    const nombre = datos.get('nombre').trim().replace(/\s+/g, ' ');
    const correo = datos.get('email').trim().toLowerCase();
    const clave = datos.get('clave');
    const confirmacion = datos.get('confirmacion');
    const correoInput = $('registro-email');
    correoInput.value = correo;
    limpiarErroresRegistro();
    const invalidar = (campo, texto, tipo = 'error') => {
      const input = $(campo);
      mensaje.dataset.tipo = tipo;
      input.closest('.campo').append(mensaje);
      mensaje.textContent = texto;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-errormessage', mensaje.id);
      input.focus();
    };
    if (!nombre) return invalidar('registro-nombre', 'Ingresa tu nombre completo.');
    if ((nombre.match(/\p{L}/gu)?.length ?? 0) < 2 || !/^[\p{L}\p{M}]+(?:[ .’'\-][\p{L}\p{M}]+)*$/u.test(nombre)) {
      return invalidar('registro-nombre', 'Ingresa un nombre de al menos dos letras, sin números.');
    }
    if (!correo) return invalidar('registro-email', 'Ingresa tu correo electrónico.');
    const [usuario, dominio] = correo.split('@');
    if (!correoInput.validity.valid || usuario.length > 64 || usuario.startsWith('.') || usuario.endsWith('.') || usuario.includes('..') ||
        !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(dominio ?? '')) {
      return invalidar('registro-email', 'Ingresa un correo válido, por ejemplo nombre@dominio.com.');
    }
    if (!clave) return invalidar('registro-clave', 'Ingresa una contraseña.');
    if (clave.length < 8) return invalidar('registro-clave', 'Ingresa una contraseña de al menos 8 caracteres.');
    if (!/\p{L}/u.test(clave) || !/\d/.test(clave)) return invalidar('registro-clave', 'Incluye al menos una letra y un número.');
    if (!confirmacion) return invalidar('registro-confirmacion', 'Confirma tu contraseña.');
    if (clave !== confirmacion) return invalidar('registro-confirmacion', 'Las contraseñas deben coincidir.');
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
        const texto = 'Este correo ya está registrado. Puedes usar otro correo o iniciar sesión.';
        invalidar('registro-email', texto, 'aviso');
        await avisoEnAcceso('advertencia', 'Correo registrado', texto, correoInput);
        return;
      }
      cuentas.push({id: crypto.randomUUID(), nombre, email: correo, sal, hash});
      localStorage.setItem(KEY_REGISTRO, JSON.stringify(cuentas));
    } catch {
      boton.before(mensaje);
      mensaje.dataset.tipo = 'error';
      mensaje.textContent = 'No se pudo guardar la cuenta. Abre el demo en localhost y verifica el almacenamiento del navegador.';
      return;
    } finally { boton.disabled = false; }
    await terminarRegistro(correo);
  });
  async function terminarRegistro(correo) {
    let notificado = false;
    if (notificaciones?.disponible()) {
      const origen = trigger;
      trigger = null;
      await new Promise(resolve => {
        dialog.addEventListener('close', resolve, { once: true });
        dialog.close();
      });
      try {
        await notificaciones.exito('¡Tu cuenta ha sido creada correctamente!', { etiqueta: 'Continuar al inicio de sesión' });
        notificado = true;
      } catch { /* El mensaje integrado confirma el registro si falla la notificación. */ }
      abrir({ origen });
    } else {
      limpiarRegistro();
      mostrarVista(false, false);
    }
    email.value = correo;
    pass.value = '';
    errorCampo(email); errorCampo(pass); errorGeneral();
    if (!notificado) {
      const exito = $('registro-exito');
      exito.hidden = false;
      exito.textContent = '¡Tu cuenta ha sido creada correctamente! Ya puedes iniciar sesión.';
    }
    pass.focus();
  }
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
  function errorGeneral(texto='', tipo='error') {
    general.hidden=!texto; general.textContent=texto;
    if (general.dataset) general.dataset.tipo=tipo;
  }
  function mostrarClave(mostrar) {
    pass.type=mostrar?'text':'password';
    toggle.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
    toggle.setAttribute('aria-pressed', String(mostrar));
    if ($('login-ojo')) {
      $('login-ojo').toggleAttribute('hidden', mostrar);
      $('login-ojo-cerrado').toggleAttribute('hidden', !mostrar);
    }
  }
  function estadoComprobacion(activo) {
    comprobando = activo;
    const etiqueta = $('login-submit-text');
    if (!etiqueta) return;
    etiqueta.closest('button').disabled = activo;
    etiqueta.textContent = activo ? 'Verificando…' : 'Iniciar sesión';
    $('login-progreso').textContent = activo ? 'Verificando credenciales.' : '';
    email.readOnly = pass.readOnly = activo;
    form.setAttribute('aria-busy', String(activo));
  }
  function limpiar() { form.reset(); mostrarClave(false); errorCampo(email); errorCampo(pass); errorGeneral(); }
  function abrir({admin=false,origen=document.activeElement}={}) {
    if(dialog.open || suspendido)return;
    version++;
    requiereAdmin=admin; trigger=origen; limpiar(); contexto.hidden=!admin;
    if (registro) { vistaRegistro.hidden = admin; limpiarRegistro(); mostrarVista(false, false); }
    contexto.textContent=admin?'La gestión de viveros requiere el perfil de administrador de demostración.':'';
    dialog.showModal(); email.focus();
  }
  function salir(mensaje='Sesión cerrada. Puedes seguir explorando como invitado.') {
    sesion=null; caducidad=0; try {sessionStorage.removeItem(KEY);} catch {}
    actualizar(); login.focus();
    if (notificaciones?.disponible()) void notificaciones.exito('Sesión cerrada', { texto: mensaje === 'Sesión cerrada. Puedes seguir explorando como invitado.' ? 'Puedes seguir explorando como invitado.' : mensaje, foco: login });
    else anunciar(mensaje);
  }
  function demo(id) {
    if (comprobando) return;
    const c=CUENTAS.find(c=>c.id===id); email.value=c.email; pass.value=c.password;
    mostrarClave(false); errorCampo(email); errorCampo(pass); errorGeneral(); email.focus();
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault(); if (comprobando) return; errorCampo(email); errorCampo(pass); errorGeneral();
    const correo=email.value.trim().toLowerCase(); email.value=correo;
    if(!correo||!email.validity.valid)errorCampo(email,'Introduce un correo electrónico válido.');
    if(!pass.value)errorCampo(pass,'Introduce tu contraseña.');
    const invalido=form.querySelector('[aria-invalid="true"]'); if(invalido){invalido.focus();return;}
    let c = CUENTAS.find(x => x.email === correo && x.password === pass.value);
    const cuenta = c ? null : cuentasRegistradas().find(x => x.email === correo);
    if (cuenta && !requiereAdmin) {
      const actual = version;
      try {
        estadoComprobacion(true);
        if (await derivarClave(pass.value, cuenta.sal) === cuenta.hash) c = cuenta;
      } catch { /* Una cuenta inválida se trata como credenciales incorrectas. */ }
      finally { estadoComprobacion(false); }
      if (actual !== version || !dialog.open) return;
    }
    if (requiereAdmin && (cuenta || (c && c.id !== 'admin'))) {
      errorGeneral('Este perfil no permite gestionar viveros. Selecciona Administrador.', 'aviso');
      return;
    }
    if (!c) {
      const texto = 'El correo electrónico o la contraseña son incorrectos.';
      errorGeneral(texto);
      pass.focus();
      await avisoEnAcceso('error', 'No se pudo iniciar sesión', texto, pass);
      return;
    }
    sesion=perfil(c); caducidad=Date.now()+DURACION; let guardada=true;
    try {sessionStorage.setItem(KEY,JSON.stringify({id:c.id,expira:caducidad}));} catch {guardada=false;}
    const entrarAdmin=requiereAdmin; trigger=null; limpiar(); dialog.close(); actualizar();
    const detalle = guardada ? '' : ' La sesión no se conservará al recargar.';
    if(entrarAdmin)alEntrarAdmin();else logout.focus();
    if (notificaciones?.disponible()) void notificaciones.exito(`¡Bienvenido, ${c.nombre}!`, { texto: `Has iniciado sesión correctamente.${detalle}`, etiqueta: 'Continuar' });
    else anunciar(`Sesión iniciada como ${c.nombre}.${detalle}`);
  });
  email.addEventListener('input',()=>{errorCampo(email);errorGeneral();});
  pass.addEventListener('input',()=>{errorCampo(pass);errorGeneral();});
  toggle.addEventListener('click',()=>mostrarClave(pass.type==='password'));
  login.addEventListener('click',()=>abrir({ origen: login })); logout.addEventListener('click',()=>salir());
  $('login-cerrar').addEventListener('click',()=>dialog.close()); $('login-invitado').addEventListener('click',()=>dialog.close());
  for (const id of ['cliente','marquina','elias','victor','admin']) $('demo-'+id)?.addEventListener('click',()=>demo(id));
  dialog.addEventListener('close',()=>{
    if (dialog.open || suspendido) return;
    version++;limpiar();limpiarRegistro();if(trigger?.isConnected&&!trigger.hidden)trigger.focus();trigger=null;
  });
  recuperar(); actualizar(); return {abrir};
}
