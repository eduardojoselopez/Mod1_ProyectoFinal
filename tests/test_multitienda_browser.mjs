// Node 22+ y Chrome/Chromium. En otros entornos, establece CHROMIUM_PATH.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const root = new URL('../', import.meta.url);
const server = createServer(async (req, res) => {
  try {
    const file = new URL('.' + (req.url === '/' ? '/index.html' : req.url), root);
    const type = types[extname(file.pathname)];
    if (!file.href.startsWith(root.href) || !type) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', type);
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = await mkdtemp(join(tmpdir(), 'botanimarket-test-'));
const chrome = process.env.CHROMIUM_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome',
].find(existsSync);
assert.ok(chrome, 'Define CHROMIUM_PATH con la ruta de Chrome o Chromium.');
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = spawn(chrome, ['--headless', '--no-first-run', '--remote-debugging-port=0', '--window-size=1440,900', '--user-data-dir=' + profile, url], { stdio: 'ignore', windowsHide: true });
const deadline = setTimeout(() => {
  browser.kill();
  console.error('Tiempo agotado al ejecutar las pruebas en Chromium.');
  process.exit(1);
}, 135000);
let ws;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  while (!existsSync(portFile)) await sleep(100);
  const port = (await readFile(portFile, 'utf8')).split(/\s/)[0];
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails);
    if (!msg.id) return;
    pending.get(msg.id)(msg.result ?? msg.error);
    pending.delete(msg.id);
  };
  const command = (method, params = {}) => new Promise(resolve => {
    pending.set(++sequence, resolve);
    ws.send(JSON.stringify({ id: sequence, method, params }));
  });
  const evaluate = async (fn, ...args) => {
    const response = await command('Runtime.evaluate', {
      awaitPromise: true, returnByValue: true, expression: '(' + fn + ')(...' + JSON.stringify(args) + ')',
    });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception.description);
    return response.result?.value;
  };
  await command('Runtime.enable');
  const artefactos = process.env.BOTANIMARKET_CAPTURAS === '1' ? join('docs', 'etapa-7') : null;
  const capturasCatalogo = process.env.BOTANIMARKET_CAPTURAS === '8' ? join('docs', 'etapa-8') : null;
  if (artefactos) await mkdir(artefactos, { recursive: true });
  if (capturasCatalogo) await mkdir(capturasCatalogo, { recursive: true });
  async function viewport(width, height) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  }
  async function captura(nombre, clip, carpeta = artefactos) {
    if (!carpeta) return;
    const png = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, clip });
    await writeFile(join(carpeta, nombre + '.png'), Buffer.from(png.data, 'base64'));
  }
  async function tecla(key, codigo) {
    const opciones = { key, code: key, windowsVirtualKeyCode: codigo };
    await command('Input.dispatchKeyEvent', { ...opciones, type: 'rawKeyDown' });
    await command('Input.dispatchKeyEvent', { ...opciones, type: 'keyUp' });
  }
  await evaluate(async () => {
    for (let i = 0; i < 100 && !document.querySelector('.tarjeta'); i++) await new Promise(resolve => setTimeout(resolve, 40));
    if (Swal.version !== '11.26.26') throw Error('Versión local inesperada de SweetAlert2');
  });
  await viewport(1440, 1024);
  await evaluate(async () => {
    const { plantas, retiradas } = await (await import('/js/api.js')).cargarDatosBase();
    const ids = new Set([...plantas, ...retiradas].map(p => p.planta_id));
    const cuotas = {
      Interior: 9, Exterior: 12, Suculentas: 8, 'Aromáticas': 5, Frutales: 7,
      Adornos: 8, Macetas: 12, Herramientas: 6, Fertilizantes: 7, Sustratos: 5,
    };
    if (plantas.length !== 79 || retiradas.length !== 34 || ids.size !== 113 || retiradas.some(p => !p.fuera_catalogo)) {
      throw Error('Etapa 8: selección y referencias retiradas');
    }
    for (const [categoria, cantidad] of Object.entries(cuotas)) {
      if (plantas.filter(p => p.categoria === categoria).length !== cantidad) throw Error('Cupo de ' + categoria);
    }
    const fotos = new Set(plantas.map(p => p.imagen_url));
    if (fotos.size !== 77) throw Error('Etapa 8: cantidad de fotografías únicas');
    await Promise.all([...fotos].map(async src => {
      if (!/^assets\/img\/productos\/[a-z0-9-]+\.webp$/.test(src)) throw Error('Ruta de producto: ' + src);
      const img = new Image();
      img.src = src;
      await img.decode();
      if (img.naturalWidth !== 800 || img.naturalHeight !== 800) throw Error('Dimensiones: ' + src);
    }));
    const [primera] = plantas;
    const img = document.querySelector('.tarjeta img');
    await img.decode();
    if (img.alt !== primera.nombre_comun || img.loading !== 'lazy' || img.getAttribute('src') !== primera.imagen_url) {
      throw Error('Etapa 8: imagen, accesibilidad y carga diferida de la tarjeta');
    }
  });
  await captura('catalogo-escritorio', undefined, capturasCatalogo);
  await viewport(390, 844);
  await evaluate(() => {
    const img = document.querySelector('.tarjeta img');
    if (img.getBoundingClientRect().right > innerWidth || img.naturalWidth !== 800) throw Error('Etapa 8: foto en móvil');
  });
  await captura('catalogo-movil', undefined, capturasCatalogo);
  await evaluate(async () => {
    document.querySelector('.tarjeta button[data-accion="ver"]').click();
    const imagen = document.querySelector('.ficha img');
    await imagen.decode();
    if (imagen.naturalWidth !== 800 || !imagen.alt.includes('Monstera') || imagen.getBoundingClientRect().right > innerWidth) {
      throw Error('Etapa 8: foto en la ficha móvil');
    }
  });
  await captura('detalle-movil', undefined, capturasCatalogo);
  await tecla('Escape', 27);
  await viewport(1440, 1024);
  await evaluate(() => {
    if (document.querySelectorAll('.tarjeta').length !== 16) throw Error('Cuatro filas de cuatro productos a 1440 px');
  });
  const centroTarjeta = await evaluate(() => {
    const b = document.querySelector('.tarjeta').getBoundingClientRect();
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  });
  await command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...centroTarjeta });
  await sleep(300);
  await evaluate(() => {
    const tarjeta = document.querySelector('.tarjeta');
    if (getComputedStyle(tarjeta).transform === 'none' || getComputedStyle(tarjeta.querySelector('img')).transform === 'none') {
      throw Error('El hover debe elevar la tarjeta y realzar su imagen');
    }
  });
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await evaluate(() => {
    if (getComputedStyle(document.querySelector('.tarjeta')).transform !== 'none') throw Error('Respetar movimiento reducido');
  });
  await command('Emulation.setEmulatedMedia', { features: [] });
  await command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  await evaluate(async () => {
    document.getElementById('btn-login').click();
    await document.querySelector('.login-art').decode();
    if (getComputedStyle(document.querySelector('.login-demo')).display !== 'none') throw Error('Accesos de prueba visibles');
  });
  for (const [w, h] of [[1920, 1080], [1366, 768], [768, 1024], [390, 844]]) {
    await viewport(w, h);
    await evaluate(() => {
      const d = document.getElementById('login-dialog');
      if (!d.open) document.getElementById('btn-login').click();
      if (!d.open || d.scrollWidth > d.clientWidth + 1) {
        throw Error(`Acceso a ${innerWidth} × ${innerHeight}: abierto=${d.open}, ancho=${d.clientWidth}, contenido=${d.scrollWidth}`);
      }
    });
  }
  await viewport(1920, 1080);
  await evaluate(() => document.getElementById('vista-registro-btn').click());
  await tecla('Escape', 27);
  await evaluate(async () => {
    for (let i = 0; i < 40 && (document.getElementById('login-dialog').open || document.activeElement.id !== 'btn-login'); i++) {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    if (document.getElementById('login-dialog').open || document.activeElement.id !== 'btn-login') throw Error('Escape no devuelve el foco al acceso');
    document.getElementById('btn-login').click();
    if (document.activeElement.id !== 'login-email') throw Error('El foco inicial debe ir al correo');
  });
  await tecla('Tab', 9);
  await evaluate(() => {
    if (document.activeElement.id !== 'login-password') throw Error('Tab no pasa del correo a la contraseña');
    document.getElementById('login-invitado').click();
    if (document.getElementById('login-dialog').open) throw Error('El acceso de invitado no cierra el diálogo');
  });
  await viewport(1366, 768);
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    const check = (cond, message) => { if (!cond) throw new Error(message); };
    const wait = async (cond, message) => {
      for (let i = 0; i < 100; i++) {
        if (cond()) return;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      throw new Error(message);
    };
    const fill = (id, value, event = 'input') => {
      $(id).value = value;
      $(id).dispatchEvent(new Event(event, { bubbles: true }));
    };
    const click = id => $(id).click();
    const submit = id => $(id).requestSubmit();
    const cerrarAviso = async () => {
      Swal.clickConfirm();
      await wait(() => !Swal.isVisible(), 'Aviso sin cerrar');
      await new Promise(resolve => setTimeout(resolve, 35));
    };
    const loginDemo = id => { click('btn-login'); click('demo-' + id); submit('login-form'); };
    const buscarTarjeta = buscar => {
      const actual = buscar();
      if (actual) return actual;
      while (!$('catalogo-anterior').disabled) click('catalogo-anterior');
      for (;;) {
        const encontrada = buscar();
        if (encontrada || $('catalogo-siguiente').disabled) return encontrada;
        click('catalogo-siguiente');
      }
    };
    const tarjeta = id => buscarTarjeta(() => document.getElementById('t-' + id)?.closest('.tarjeta'));
    const producto = name => buscarTarjeta(() => [...document.querySelectorAll('.tarjeta')].find(t => t.querySelector('h3').textContent === name));
    const alerta = name => [...$('lista-stock').children].find(li => li.querySelector('strong')?.textContent === name);
    const buscarInventario = async (texto, nombre) => {
      fill('i-texto', texto);
      await wait(() => {
        const filas = $('inventario-tabla').querySelectorAll('tbody tr');
        return filas.length === 1 && filas[0].textContent.includes(nombre);
      }, 'El buscador de inventario no aísla ' + nombre);
    };
    await wait(() => tarjeta('PLT-001'), 'Catálogo sin cargar');
    const { cargarDatosBase, construirCatalogo } = await import('/js/api.js');
    const { viveros, plantas } = await cargarDatosBase();
    const catalogo = construirCatalogo(viveros, plantas);
    check(viveros.length === 14 && $('f-vivero').options.length === 15, 'PF-01: sucursales');
    check(!catalogo.descartes.length && plantas.length === 79, 'PF-03: productos base válidos');
    const pagina = $('catalogo-pagina-actual');
    const primeras = [...$('catalogo').children].map(p => p.getAttribute('aria-labelledby'));
    check(primeras.length === 12 && pagina.textContent === 'Página 1 de 7' && $('catalogo-anterior').disabled, 'Máximo de cuatro filas a 1366 px');
    click('catalogo-siguiente');
    check(pagina.textContent === 'Página 2 de 7' && primeras.every(id => !$(id)), 'Siguiente muestra otra página');
    click('catalogo-anterior');
    check(pagina.textContent === 'Página 1 de 7' && primeras.every(id => !!$(id)), 'Anterior restaura los productos de la página');
    click('catalogo-siguiente');
    click('f-stock');
    check(pagina.textContent.startsWith('Página 1 de ') && !$('catalogo-paginas').hidden, 'Cambiar filtro vuelve a la primera página');
    click('catalogo-siguiente');
    check([...$('catalogo').children].every(p => {
      const id = p.getAttribute('aria-labelledby').slice(2);
      return plantas.find(producto => producto.planta_id === id)?.stock > 0;
    }), 'Se mantiene el filtro entre páginas');
    click('f-stock');
    const firmas = new Set();
    for (const v of viveros) {
      fill('f-vivero', v.vivero_id, 'change');
      const productos = [...document.querySelectorAll('.tarjeta')];
      const deSucursal = plantas.filter(p => p.vivero_id === v.vivero_id);
      check(productos.length === deSucursal.length && productos.every(p => p.querySelector('.tarjeta__vivero').textContent.includes(v.nombre)), 'PF-02: filtro de ' + v.nombre);
      check($('catalogo-paginas').hidden, 'Los resultados de una página no necesitan controles');
      check(deSucursal.some(p => p.stock > 0) && new Set(deSucursal.map(p => p.categoria)).size > 1, 'PF-03: oferta disponible y variada para ' + v.nombre);
      firmas.add(productos.map(p => p.querySelector('h3').textContent).sort().join('|'));
    }
    check(firmas.size === 14, 'PF-03: catálogos diferenciados');
    fill('f-vivero', '', 'change');
    check($('nav-admin').hidden && $('nav-pedidos').hidden, 'PF-09: visitante');
    click('nav-admin');
    check($('vista-admin').hidden, 'PF-09: acceso directo bloqueado');

    click('btn-login');
    click('demo-cliente');
    fill('login-password', 'incorrecta');
    submit('login-form');
    await wait(() => Swal.getTitle()?.textContent === 'No se pudo iniciar sesión', 'Aviso persistente de credenciales');
    check(Swal.getTimerLeft() === undefined && !!Swal.getConfirmButton(), 'El error requiere atención');
    await cerrarAviso();
    check($('login-dialog').open && $('login-error').textContent.includes('son incorrectos'), 'Credenciales incorrectas');
    click('login-toggle');
    check($('login-password').type === 'text' && $('login-toggle').getAttribute('aria-label') === 'Ocultar contraseña', 'Mostrar contraseña de acceso');
    click('login-toggle');
    check($('login-password').type === 'password', 'Ocultar contraseña de acceso');
    click('vista-registro-btn');
    const invalido = (campo, valor, mensaje) => {
      fill(campo, valor);
      submit('registro-form');
      check(document.activeElement.id === campo && $('registro-msg').textContent.includes(mensaje), 'Validación de ' + campo + ': ' + mensaje);
    };
    invalido('registro-nombre', '   ', 'nombre completo');
    invalido('registro-nombre', '12345', 'sin números');
    invalido('registro-nombre', 'A', 'dos letras');
    fill('registro-nombre', '  Cliente   Prueba  ');
    invalido('registro-email', '', 'tu correo electrónico');
    invalido('registro-email', 'usuario@dominio', 'correo válido');
    invalido('registro-email', 'test..correo@dominio.com', 'correo válido');
    fill('registro-email', 'cliente.prueba@botanimarket.test');
    invalido('registro-clave', '', 'una contraseña');
    invalido('registro-clave', 'Corta1', '8 caracteres');
    invalido('registro-clave', 'SoloLetras', 'una letra y un número');
    invalido('registro-clave', '123456789', 'una letra y un número');
    fill('registro-clave', 'ClavePrueba123');
    invalido('registro-confirmacion', '', 'Confirma');
    fill('registro-confirmacion', 'ClaveDiferente');
    submit('registro-form');
    check($('registro-msg').textContent.includes('coincidir'), 'PF-06: contraseñas distintas');
    fill('registro-confirmacion', 'ClavePrueba123');
    click('registro-visible');
    check($('registro-clave').type === 'text' && $('registro-confirmacion').type === 'text', 'Mostrar contraseñas');
    submit('registro-form');
    await wait(() => Swal.isVisible(), 'PF-04: confirmación de cuenta con SweetAlert2');
    check(!$('login-dialog').open && Swal.getTitle().textContent === '¡Tu cuenta ha sido creada correctamente!', 'Los diálogos de éxito y registro no se superponen');
    Swal.clickConfirm();
    await wait(() => $('login-dialog').open && !$('login-panel').hidden && $('login-email').value === 'cliente.prueba@botanimarket.test', 'Volver al login después del registro');
    check(!$('login-password').value && document.activeElement.id === 'login-password', 'Contraseña vacía y foco tras el registro');
    check(!localStorage.getItem('bm_usuarios_demo_v1').includes('ClavePrueba123'), 'Contraseña en texto plano');
    click('vista-registro-btn');
    fill('registro-nombre', 'Duplicado');
    fill('registro-email', 'CLIENTE.PRUEBA@BOTANIMARKET.TEST');
    fill('registro-clave', 'ClavePrueba123'); fill('registro-confirmacion', 'ClavePrueba123');
    submit('registro-form');
    await wait(() => $('registro-msg').textContent.includes('ya está registrado'), 'PF-05: correo duplicado');
    await wait(() => Swal.getTitle()?.textContent === 'Correo registrado', 'Advertencia de correo');
    await cerrarAviso();
    check($('registro-nombre').value === 'Duplicado' && $('registro-clave').value === 'ClavePrueba123', 'Conservar los datos al corregir correo');
    click('registro-volver');
    fill('login-password', 'ClavePrueba123'); submit('login-form');
    check($('login-form').getAttribute('aria-busy') === 'true' && $('login-submit-text').closest('button').disabled, 'Estado de carga de autenticación');
    await wait(() => $('cuenta-estado').textContent === 'Cliente Prueba', 'PF-07: login cliente nuevo');
    check($('nav-admin').hidden && $('nav-pedidos').hidden, 'PF-10: cliente');
    check(Swal.getContainer()?.classList.contains('swal2-center') && !Swal.getPopup().classList.contains('swal2-toast') &&
      Swal.getTitle().textContent.includes('Cliente Prueba'), 'Bienvenida centrada');
    await wait(() => Swal.getTimerLeft() > 0, 'Temporizador de éxito');
    await wait(() => Swal.getPopup()?.classList.contains('bm-alerta-entrada') &&
      (matchMedia('(prefers-reduced-motion: reduce)').matches || getComputedStyle(Swal.getPopup()).animationName === 'bm-entrada'),
      'Animación de éxito: ' + Swal.getPopup().className + ' / ' + getComputedStyle(Swal.getPopup()).animationName);
    await wait(() => !Swal.isVisible(), 'Cierre automático de bienvenida');
    click('btn-logout');
    check(Swal.getTitle().textContent.includes('Sesión cerrada'), 'Aviso de cierre de sesión');
    await cerrarAviso();
    for (const [id, nombre] of [['cliente', 'Cliente demo'], ['marquina', 'Marquina'], ['elias', 'Elias Merida'], ['victor', 'Victor Hugo']]) {
      loginDemo(id);
      check($('cuenta-estado').textContent === nombre, 'PF-08: login demo ' + id);
      await cerrarAviso();
      click('btn-logout');
      await cerrarAviso();
    }
    const pedidoAnterior = {
      codigo: 'RES-ANTERIOR', fecha: '2025-01-01T12:30:00Z', estado: 'reservado',
      cliente: { nombre: 'Cliente anterior', modalidad: 'retiro' },
      grupos: [{ vivero: { id: 'VIV-001', nombre: 'Vivero Jardín del Valle', zona: 'Achumani, La Paz' },
        lineas: [{ id: 'PRD-106-02', nombre: 'Ligustro para cerco vivo', cantidad: 1, precioCent: 10000, subtotalCent: 10000 }],
        subtotalCent: 10000 }],
      subtotalCent: 10000, envioCent: 0, totalCent: 10000,
    };
    const productoAnterior = { ...plantas[0], planta_id: 'PLT-L-anterior', nombre_comun: 'Producto anterior', vivero_id: 'VIV-001' };
    localStorage.setItem('bm_plantas_custom_v1', JSON.stringify([productoAnterior]));
    localStorage.setItem('bm_pedidos_v1', JSON.stringify([pedidoAnterior]));
    loginDemo('admin');
    await cerrarAviso();
    check($('nav-admin').textContent === 'Gestión Vivero' && $('cuenta-estado').textContent === 'Administrador', 'Etiquetas institucionales del administrador');
    click('nav-admin');
    await wait(() => $('inventario-tabla').querySelector('tbody tr'), 'PF-11: acceso administrador');
    await buscarInventario('PRD-106-02', 'Ligustro para cerco vivo');
    check($('inventario-tabla').textContent.includes('Fuera del catálogo público'), 'Etapa 8: referencia retirada disponible en inventario');
    check(!tarjeta('PRD-106-02'), 'Etapa 8: referencia retirada ausente del catálogo');
    check(localStorage.getItem('bm_pedidos_v1') === JSON.stringify([pedidoAnterior]), 'Etapa 8: reserva anterior intacta');
    fill('i-texto', '');
    check($('a-vivero').querySelectorAll('optgroup option').length === 14, 'PF-11: sucursales en administración');
    $('gestion-registro').open = true;
    fill('a-vivero', 'VIV-101', 'change'); fill('a-categoria', 'Interior', 'change');
    check($('a-direccion').textContent.includes('Libertador Bolívar'), 'Dirección de sucursal');
    fill('a-nombre', 'Planta de prueba'); fill('a-precio', '25'); fill('a-stock', '3');
    const resumen = $('gestion-registro').querySelector('summary');
    await new Promise(resolve => setTimeout(resolve, 240));
    const expandido = getComputedStyle(resumen).backgroundColor;
    resumen.click();
    await new Promise(resolve => setTimeout(resolve, 240));
    check(!$('gestion-registro').open && getComputedStyle(resumen).backgroundColor !== expandido, 'Estado contraído visible');
    resumen.click();
    check($('gestion-registro').open && $('a-nombre').value === 'Planta de prueba', 'Conservar datos del acordeón');
    for (const id of ['gestion-inventario', 'gestion-alertas']) {
      const panel = $(id);
      const abierto = panel.open;
      panel.querySelector('summary').click();
      check(panel.open !== abierto, 'Alternar ' + id);
      panel.querySelector('summary').click();
    }
    fill('a-luz', 'Indirecta'); fill('a-riego', 'Moderado');
    const adjuntar = (file) => {
      const archivos = new DataTransfer();
      archivos.items.add(file);
      $('a-imagen').files = archivos.files;
      $('a-imagen').dispatchEvent(new Event('change'));
    };
    adjuntar(new File(['inválido'], 'prueba.txt', { type: 'text/plain' }));
    await wait(() => $('a-imagen-err').textContent.includes('JPG'), 'PF-14: imagen inválida');
    const canvas = document.createElement('canvas');
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    const foto = new File([blob], 'prueba.png', { type: 'image/png' });
    adjuntar(foto);
    await wait(() => !$('a-vista-imagen').hidden, 'Vista previa de imagen');
    click('a-quitar-imagen');
    check(!$('a-imagen').files.length && $('a-vista-imagen').hidden, 'Retirar imagen');
    adjuntar(foto);
    submit('form-admin');
    check($('a-codigo-err').textContent.includes('Ingresa'), 'Código obligatorio');
    click('a-sugerir');
    check(/^BTM-101-\d+$/.test($('a-codigo').value), 'Código sugerido editable');
    fill('a-codigo', '  orq-010  ');
    submit('form-admin');
    await wait(() => producto('Planta de prueba'), 'PF-12: registrar planta');
    await cerrarAviso();
    const alta = JSON.parse(localStorage.getItem('bm_plantas_custom_v1')).find(p => p.nombre_comun === 'Planta de prueba');
    check(alta.codigo === 'ORQ-010' && alta.planta_id.startsWith('PLT-L-') && alta.planta_id !== alta.codigo, 'Código normalizado y UUID conservado');
    await buscarInventario('orq-010', 'Planta de prueba');
    check($('inventario-tabla').querySelector('tbody code').textContent === 'ORQ-010', 'Búsqueda por código');
    await buscarInventario('Producto anterior', 'Producto anterior');
    check($('inventario-tabla').querySelector('tbody code').textContent.startsWith('LEG-'), 'Migración de código en alta anterior');
    fill('i-texto', '');
    check(producto('Planta de prueba').querySelector('img').src.startsWith('data:image/'), 'PF-12: imagen en catálogo');
    fill('a-vivero', 'VIV-103', 'change'); fill('a-categoria', 'Macetas', 'change');
    check($('a-riego').disabled && $('a-riego').closest('.campo').hidden && $('a-pet').disabled, 'PF-13: campos de maceta');
    fill('a-nombre', 'Maceta de prueba'); fill('a-precio', '32'); fill('a-stock', '4');
    adjuntar(foto);
    fill('a-codigo', 'orq-010'); submit('form-admin');
    check($('a-codigo-err').textContent.includes('ya existe'), 'Código duplicado sin distinguir mayúsculas');
    fill('a-codigo', 'MAC-025'); submit('form-admin');
    await wait(() => producto('Maceta de prueba'), 'PF-13: registrar maceta');
    await cerrarAviso();
    check(alerta('Maceta de prueba')?.textContent.includes('BotaniMarket Cala Cala'), 'PF-16: alerta inicial 4');
    const maceta = producto('Maceta de prueba');
    click('nav-catalogo');
    maceta.querySelector('[data-accion=ver]').click();
    check($('modal-contenido').querySelector('img').src.startsWith('data:image/'), 'Imagen en ficha');
    click('modal-cerrar');
    maceta.querySelector('[data-accion=agregar]').focus();
    maceta.querySelector('[data-accion=agregar]').click();
    check(document.activeElement === producto('Maceta de prueba').querySelector('[data-accion=agregar]'), 'Agregar conserva el foco en la tarjeta');
    check($('carrito-cuerpo').querySelector('img').src.startsWith('data:image/'), 'Imagen en carrito');
    document.querySelector('[aria-labelledby="' + maceta.getAttribute('aria-labelledby') + '"] button:last-child').click();
    check($('stock-producto').textContent.includes('Maceta de prueba') && $('stock-producto').textContent.includes('Cala Cala'), 'PF-29: acceso rápido');
    fill('stock-modo', 'ajustar', 'change');
    for (const invalido of [-1, 1.5]) {
      fill('stock-cantidad', invalido); submit('form-stock');
      check($('stock-msg').textContent.includes('entero'), 'PF-19/20: cantidad inválida');
    }
    const ajustar = async (cantidad, esperado) => {
      fill('stock-cantidad', cantidad);
      check($('stock-resultado').value === String(esperado), 'PF-21: previsión de existencias');
      submit('form-stock');
      await wait(() => $('stock-actual').textContent.includes(': ' + esperado + ' unidades'), 'Guardar existencias ' + esperado);
      await cerrarAviso();
    };
    await ajustar(5, 5);
    check(!alerta('Maceta de prueba') && producto('Maceta de prueba').textContent.includes('Stock: 5'), 'PF-15/23: disponible sin alerta');
    await ajustar(4, 4);
    check(!!alerta('Maceta de prueba'), 'PF-16: alerta a 4');
    await ajustar(1, 1);
    check(producto('Maceta de prueba').textContent.includes('¡Última unidad!'), 'PF-17: alerta a 1');
    await ajustar(0, 0);
    check(producto('Maceta de prueba').querySelector('[data-accion=agregar]').disabled && !$('carrito-cuerpo').querySelector('.linea'), 'PF-18: agotado y carrito reconciliado');
    $('gestion-alertas').open = true;
    alerta('Maceta de prueba').querySelector('button').click();
    await ajustar(10, 10);
    check(!alerta('Maceta de prueba') && !producto('Maceta de prueba').querySelector('[data-accion=agregar]').disabled, 'PF-22/23: reponer agotado');
    fill('i-region', 'Eje Metropolitano', 'change'); fill('i-vivero', 'VIV-101', 'change');
    fill('i-categoria', 'Interior', 'change'); fill('i-estado', 'bajo', 'change');
    await buscarInventario('Planta de prueba', 'Planta de prueba');
    check($('inventario-tabla').querySelectorAll('tbody tr').length === 1, 'Filtros combinados de inventario');
    $('inventario-tabla').querySelector('button').click();
    await ajustar(10, 13);
    const par = plantas.find(p => p.planta_id === 'PLT-006');
    const stockPar = tarjeta(par.planta_id).querySelector('.etiqueta').textContent;
    click('nav-catalogo');
    tarjeta('PLT-001').querySelector('button:last-child').click();
    await ajustar(3, catalogo.plantas.find(p => p.planta_id === 'PLT-001').stock + 3);
    check(tarjeta(par.planta_id).querySelector('.etiqueta').textContent === stockPar, 'PF-25: inventario independiente');
    click('btn-logout');
    await cerrarAviso();
    check(!$('vista-catalogo').hidden && $('vista-admin').hidden, 'PF-26: cierre administrativo');

    loginDemo('marquina'); await cerrarAviso(); producto('Maceta de prueba').querySelector('[data-accion=agregar]').click();
    click('btn-checkout');
    const radio = valor => document.querySelector('input[name=modalidad][value=' + valor + ']');
    check(!radio('envio').checked && !radio('retiro').checked, 'La modalidad se elige manualmente');
    radio('envio').click();
    check($('checkout-envio').textContent === 'Bs. 15.00' && $('checkout-total').textContent === 'Bs. 47.00', 'Actualizar total con envío');
    radio('retiro').click();
    check($('checkout-envio').textContent === 'Bs. 0.00' && $('checkout-total').textContent === 'Bs. 32.00', 'Actualizar total con retiro');
    const setItem = Storage.prototype.setItem;
    try {
      Storage.prototype.setItem = function (k, v) { if (k === 'bm_pedidos_v1') throw Error('Cuota simulada'); setItem.call(this, k, v); };
      submit('form-checkout');
      await wait(() => Swal.getTitle()?.textContent === 'No se pudo guardar la reserva', 'Error de guardado de reserva');
      check($('modal-overlay').hidden && Swal.getTitle().textContent.includes('No se pudo guardar'), 'Aviso de error separado de la reserva');
      check($('c-nombre').value === 'Marquina' && radio('retiro').checked && $('contador-carrito').textContent === '1', 'Conservar compra y datos cuando falla el guardado');
      await cerrarAviso();
    } finally { Storage.prototype.setItem = setItem; }
    const botonReserva = $('form-checkout').querySelector('[type=submit]');
    botonReserva.click();
    botonReserva.click();
    await wait(() => Swal.getTitle()?.textContent === 'Reserva registrada', 'Confirmación de reserva');
    check($('modal-overlay').hidden && Swal.getTitle()?.textContent === 'Reserva registrada', 'Aviso antes del comprobante');
    await cerrarAviso();
    await wait(() => $('modal-titulo').textContent.includes('Reserva registrada'), 'PF-27: reserva');
    const pedidos = JSON.parse(localStorage.getItem('bm_pedidos_v1'));
    check(pedidos.length === 2 && pedidos[1].cuentaNombre === 'Marquina' && pedidos[1].grupos[0].vivero.id === 'VIV-103', 'PF-27: reserva única con cuenta y sucursal');
    check(JSON.stringify(pedidos[0]) === JSON.stringify(pedidoAnterior), 'PF-28: instantánea anterior intacta');
    check(producto('Maceta de prueba').textContent.includes('Stock: 10'), 'La reserva no descuenta stock');
    click('modal-cerrar'); click('btn-logout'); await cerrarAviso(); loginDemo('admin'); await cerrarAviso(); click('nav-pedidos');
    await wait(() => $('pedidos-tabla').querySelectorAll('tbody tr').length === 2, 'PF-27/28: historial nuevo y anterior');
    $('pedidos-tabla').querySelector('.pedido-link').click();
    check($('modal-titulo').textContent === 'Detalle del pedido', 'Consulta del pedido');
    click('modal-cerrar');
    $('pedidos-tabla').querySelector('.pedido-cancelar').click();
    fill('cancel-motivo', 'Prueba de cancelación');
    $('modal-contenido').querySelector('button[type=submit]').click();
    Swal.clickCancel();
    await wait(() => !$('modal-overlay').hidden, 'Volver al motivo sin cancelar el pedido');
    check($('cancel-motivo').value === 'Prueba de cancelación' && JSON.parse(localStorage.getItem('bm_pedidos_v1'))[1].estado === 'reservado', 'Cancelar confirmación conserva el pedido');
    $('modal-contenido').querySelector('button[type=submit]').click();
    await cerrarAviso();
    await wait(() => $('pedidos-tabla').textContent.includes('Reserva cancelada'), 'Confirmar cancelación');
    check($('pedidos-tabla').textContent.includes('Reserva cancelada'), 'Cancelación de reserva');
    await cerrarAviso();
    click('btn-logout');
    await cerrarAviso();
  });
  await command('Page.reload');
  await sleep(500);
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    for (let i = 0; i < 100 && !document.querySelector('.tarjeta'); i++) await new Promise(resolve => setTimeout(resolve, 40));
    while (!$('catalogo-siguiente').disabled) $('catalogo-siguiente').click();
    const maceta = [...document.querySelectorAll('.tarjeta')].find(p => p.querySelector('h3').textContent === 'Maceta de prueba');
    if (!maceta?.textContent.includes('Stock: 10') || !maceta.querySelector('img').src.startsWith('data:image/')) throw Error('PF-24: persistencia de producto, imagen y stock');
    if (!$('t-PLT-L-anterior')?.closest('.tarjeta').textContent.includes('BotaniMarket América')) throw Error('Migración de producto previo');
    if (!JSON.parse(localStorage.getItem('bm_plantas_custom_v1')).some(p => p.codigo === 'MAC-025')) throw Error('Persistencia del código comercial');
    $('btn-login').click(); $('login-email').value = 'cliente.prueba@botanimarket.test'; $('login-password').value = 'ClavePrueba123';
    $('login-form').requestSubmit();
    for (let i = 0; i < 100 && $('cuenta-estado').textContent !== 'Cliente Prueba'; i++) await new Promise(resolve => setTimeout(resolve, 40));
    if ($('cuenta-estado').textContent !== 'Cliente Prueba') throw Error('PF-24: persistencia de la cuenta');
    Swal.clickConfirm();
    await new Promise(resolve => setTimeout(resolve, 240));
    if (/[\uFFFD]|Contrase\?a|Am\?rica|electr\?nico|categor\?a/i.test(document.body.textContent)) throw Error('PF-30: caracteres dañados');
  });
  await viewport(360, 800);
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    const comprobarAncho = (vista) => {
      if (document.documentElement.scrollWidth > innerWidth + 1) throw Error('Desborde horizontal en ' + vista);
      if (getComputedStyle(document.documentElement).colorScheme !== 'light') throw Error('El modo claro debe conservarse');
    };
    comprobarAncho('catálogo');
    if ($('catalogo').children.length !== 4 || $('catalogo-paginas').hidden) throw Error('Paginación de cuatro filas en móvil');
    $('btn-logout').click();
    Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 240));
    $('btn-login').click();
    $('vista-registro-btn').click();
    if ($('login-dialog').scrollWidth > $('login-dialog').clientWidth + 1) throw Error('Desborde horizontal en registro');
    $('registro-volver').click();
    $('demo-admin').click();
    $('login-form').requestSubmit();
    Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 240));
    $('nav-admin').click();
    $('gestion-registro').open = true;
    $('gestion-alertas').open = true;
    comprobarAncho('gestión');
    const tabla = $('inventario-tabla');
    if (tabla.scrollWidth <= tabla.clientWidth || getComputedStyle(tabla).overflowX !== 'auto') throw Error('La tabla móvil debe desplazarse dentro de su contenedor');
    $('nav-pedidos').click();
    comprobarAncho('historial');
  });
  await viewport(1440, 1024);
  await evaluate(() => {
    document.getElementById('nav-admin').click();
    document.getElementById('gestion-registro').open = false;
    document.getElementById('gestion-alertas').open = false;
  });
  await sleep(250);
  await evaluate(async () => {
    document.getElementById('gestion-registro').open = true;
    document.getElementById('gestion-inventario').open = false;
    if (!document.getElementById('a-vista-imagen').hidden) return;
    const icono = new Image();
    icono.src = '/assets/img/plt-001.svg';
    await icono.decode();
    const lienzo = document.createElement('canvas');
    lienzo.width = 400; lienzo.height = 300;
    lienzo.getContext('2d').drawImage(icono, 0, 0, 400, 300);
    const archivo = await new Promise(resolve => lienzo.toBlob(resolve));
    const input = document.getElementById('a-imagen');
    const adjuntos = new DataTransfer();
    adjuntos.items.add(new File([archivo], 'monstera-demo.png', { type: 'image/png' }));
    input.files = adjuntos.files;
    input.dispatchEvent(new Event('change'));
  });
  await sleep(250);
  await evaluate(() => document.getElementById('btn-borrar-custom').click());
  await sleep(250);
  await evaluate(async () => {
    Swal.clickCancel();
    await new Promise(resolve => setTimeout(resolve, 240));
    if (JSON.parse(localStorage.getItem('bm_plantas_custom_v1')).length !== 3) throw Error('Cancelar borrado conserva las altas');
  });
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    $('btn-logout').click(); Swal.clickConfirm();
    await new Promise(resolve => setTimeout(resolve, 240));
    $('btn-login').click(); $('vista-registro-btn').click();
    $('registro-nombre').value = 'Cliente Teclado';
    $('registro-email').value = 'teclado@botanimarket.test';
    $('registro-clave').value = $('registro-confirmacion').value = 'ClaveTeclado123';
    $('registro-form').requestSubmit();
    const popupListo = () => !$('login-dialog').open && Swal.getTitle()?.textContent.includes('creada correctamente') &&
      Swal.getPopup().contains(document.activeElement);
    for (let i = 0; i < 100 && !popupListo(); i++) await new Promise(resolve => setTimeout(resolve, 40));
    if (!popupListo()) throw Error('Preparación de Escape en la confirmación');
    window.addEventListener('keydown', e => { window.teclaConfirmacion = e.key; }, { capture: true, once: true });
  });
  await command('Page.bringToFront');
  await tecla('Escape', 27);
  await evaluate(async () => {
    const d = document.getElementById('login-dialog');
    for (let i = 0; i < 100 && !d.open; i++) await new Promise(resolve => setTimeout(resolve, 40));
    if (!d.open || Swal.isVisible() || document.activeElement.id !== 'login-password') {
      throw Error(`Escape no restauró el acceso: diálogo=${d.open}, aviso=${Swal.isVisible()}, tecla=${window.teclaConfirmacion}, foco=${document.activeElement.outerHTML.slice(0, 180)}`);
    }
    document.getElementById('login-cerrar').click();
    await new Promise(resolve => d.addEventListener('close', resolve, { once: true }));
  });
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    $('btn-login').click();
    $('demo-cliente').click(); $('login-form').requestSubmit();
    if ($('cuenta-estado').textContent !== 'Cliente demo') throw Error('Preparación de las pruebas de impresión');
    Swal.clickConfirm();
    await new Promise(resolve => setTimeout(resolve, 240));
    window.print = () => { window.impresiones = (window.impresiones ?? 0) + 1; };
  });
  for (const sucursales of [1, 2, 14]) {
    const controles = await evaluate(async (cantidad) => {
      const $ = id => document.getElementById(id);
      const { plantas } = await (await import('/js/api.js')).cargarDatosBase();
      const disponibles = plantas.filter(p => p.stock > 0);
      const elegidas = [...new Set(disponibles.map(p => p.vivero_id))].slice(0, cantidad);
      const productos = cantidad < 14 ? elegidas.map(id => disponibles.find(p => p.vivero_id === id)) : disponibles;
      localStorage.setItem('bm_carrito_v1', JSON.stringify({
        items: productos.map(({planta_id, vivero_id}) => ({planta_id, vivero_id, cantidad: 1})),
      }));
      window.dispatchEvent(new StorageEvent('storage', { key: 'bm_carrito_v1' }));
      $('btn-checkout').click();
      $('form-checkout').querySelector('[value=envio]').click();
      $('form-checkout').requestSubmit();
      for (let i = 0; i < 100 && Swal.getTitle()?.textContent !== 'Reserva registrada'; i++) await new Promise(resolve => setTimeout(resolve, 40));
      Swal.clickConfirm();
      for (let i = 0; i < 100 && !$('modal-contenido').querySelector('.comprobante'); i++) await new Promise(resolve => setTimeout(resolve, 40));
      const comprobante = $('modal-contenido').querySelector('.comprobante');
      const pedidos = JSON.parse(localStorage.getItem('bm_pedidos_v1'));
      const guardada = pedidos.at(-1);
      if (guardada.grupos.length !== cantidad || guardada.envioCent !== 1500 ||
          comprobante.querySelectorAll('tbody:not(.reserva-subtotal) tr').length !== productos.length) throw Error('Comprobante no coincide con la reserva');
      const acciones = [...$('modal-contenido').querySelectorAll('.reserva-acciones button')];
      if (cantidad === 2) {
        const original = HTMLAnchorElement.prototype.click;
        let descarga;
        HTMLAnchorElement.prototype.click = function () { descarga = { archivo: this.download, datos: fetch(this.href).then(r => r.text()) }; };
        try { acciones[0].click(); } finally { HTMLAnchorElement.prototype.click = original; }
        if (descarga?.archivo !== guardada.codigo + '.txt') throw Error('Nombre del comprobante TXT');
        const texto = await descarga.datos;
        if (!texto.includes(guardada.codigo) || !guardada.grupos.every(g => texto.includes(g.vivero.nombre))) throw Error('Contenido del comprobante TXT');
      }
      if (cantidad !== 2) acciones[1].click();
      return { grupos: comprobante.querySelectorAll('table').length, lineas: productos.length };
    }, sucursales);
    assert.equal(controles.grupos, sucursales);
    if (sucursales === 2) {
      await evaluate(() => Swal.close());
      await sleep(200);
      await evaluate(() => document.querySelectorAll('.reserva-acciones button')[1].click());
    }
    await command('Emulation.setEmulatedMedia', { media: 'print' });
    await evaluate((cantidad) => {
      const d = document.getElementById('impresion-reserva');
      if (!window.impresiones || getComputedStyle(d).display === 'none' || d.querySelectorAll('table').length !== cantidad ||
          getComputedStyle(document.getElementById('modal-overlay')).display !== 'none') throw Error('El botón debe preparar solo el comprobante para imprimir');
    }, sucursales);
    const pdf = await command('Page.printToPDF', { preferCSSPageSize: true, displayHeaderFooter: false, printBackground: false });
    assert.ok(pdf.data, 'Chromium no generó un PDF');
    const datos = Buffer.from(pdf.data, 'base64');
    const paginas = datos.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    assert.ok(sucursales === 14 ? paginas > 1 : paginas === 1, 'Paginación incorrecta: ' + paginas);
    console.log(`PDF: ${sucursales} sucursal(es), ${controles.lineas} producto(s), ${paginas} página(s).`);
    await command('Emulation.setEmulatedMedia', { media: '' });
    await evaluate(() => {
      if (document.body.classList.contains('imprimiendo-reserva')) throw Error('afterprint debe limpiar la plantilla');
      document.querySelectorAll('.reserva-acciones button')[2].click();
    });
  }
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    $('btn-logout').click(); Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 240));
    $('btn-login').click(); $('demo-admin').click(); $('login-form').requestSubmit();
    Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 240));
    $('nav-admin').click();
    $('btn-borrar-custom').click();
    Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 300));
    if (JSON.parse(localStorage.getItem('bm_plantas_custom_v1')).length || !$('resumen').textContent.startsWith('79 ')) {
      throw Error('El borrado confirmado debe afectar solo las altas locales');
    }
    Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 240));
  });
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    const click = id => $(id).click();
    const check = (ok, mensaje) => { if (!ok) throw Error('Etapa 6: ' + mensaje); };
    const wait = async (f, mensaje) => {
      for (let i = 0; i < 100; i++) {
        if (f()) return;
        await new Promise(resolve => setTimeout(resolve, 35));
      }
      throw Error('Etapa 6: ' + mensaje);
    };
    const fill = (id, valor) => { $(id).value = valor; $(id).dispatchEvent(new Event('change', { bubbles: true })); };
    const submit = (id = 'form-directorio') => $(id).requestSubmit();
    const confirmacion = async (aceptar = true) => {
      await wait(() => Swal.isVisible(), 'se esperaba confirmación');
      const popup = Swal.getPopup();
      aceptar ? Swal.clickConfirm() : Swal.clickCancel();
      await wait(() => Swal.getPopup() !== popup || !Swal.isVisible(), 'cerrar confirmación');
      await new Promise(resolve => setTimeout(resolve, 40));
    };
    const exito = async () => {
      await wait(() => Swal.getPopup()?.querySelector('.swal2-success.swal2-icon-show'), 'se esperaba aviso de éxito');
      await confirmacion();
    };
    const fila = (tabla, id) => [...$(tabla).querySelectorAll('tbody tr')].find(tr => tr.dataset.registro === id);
    const accion = (tabla, id, texto) => [...fila(tabla, id).querySelectorAll('button')].find(b => b.textContent === texto).click();
    const datos = () => JSON.parse(localStorage.getItem('bm_directorio_v1'));
    const seleccionar = (id, valor) => [...$(id).options].some(o => o.value === valor);
    const panel = id => {
      for (const d of document.querySelectorAll('#vista-admin > details')) d.open = d.id === id;
      window.scrollTo(0, 0);
    };
    const sucursal = async (codigo, nombre) => {
      click('suc-nueva');
      for (const [id, valor] of Object.entries({
        codigo, nombre, municipio: 'Cochabamba', direccion: 'Av. Ejemplo 120', especialidad: 'Plantas de interior',
      })) fill('dir-' + id, valor);
      submit();
      await confirmacion();
      await exito();
      return Object.values(datos().viveros).find(v => v?.codigo === codigo.toUpperCase()).vivero_id;
    };
    const categoria = async (codigo, nombre, tipo) => {
      click('cat-nueva');
      fill('dir-codigo', codigo); fill('dir-nombre', nombre); fill('dir-tipo', tipo);
      submit(); await exito();
      return Object.values(datos().categorias).find(c => c?.codigo === codigo).id;
    };
    panel('gestion-sucursales');
    const nueva = await sucursal('suc-aula', 'BotaniMarket Aula');
    check(['f-vivero', 'a-vivero', 'i-vivero'].every(id => seleccionar(id, nueva)), 'Sucursal integrada en filtros y alta');
    check($('admin-indicadores').firstElementChild.querySelector('dd').textContent === '15', 'Indicador dinámico de sucursales');
    click('suc-nueva'); fill('dir-codigo', 'SUC-AUlA'); fill('dir-nombre', 'Otro nombre'); submit();
    await wait(() => Swal.getTitle()?.textContent === 'Código duplicado', 'Aviso de código duplicado');
    await confirmacion();
    await wait(() => $('dir-codigo-error').textContent.includes('ya está registrado'), 'Código de sucursal duplicado');
    click('modal-cerrar');
    accion('suc-tabla', nueva, 'Editar');
    fill('dir-nombre', 'BotaniMarket Aula Norte'); fill('dir-direccion', 'Av. Ejemplo 125');
    fill('dir-telefono', 'abc123'); submit();
    await wait(() => $('dir-telefono-error').textContent.includes('dígitos'), 'Teléfono inválido');
    fill('dir-telefono', '+591 70001234'); submit(); await exito();
    check(datos().viveros[nueva].zona.includes('125') && fila('suc-tabla', nueva).textContent.includes('Aula Norte'), 'Edición conserva ID');
    const vacia = await sucursal('SUC-VACIA', 'BotaniMarket Vacía');
    accion('suc-tabla', vacia, 'Eliminar'); await confirmacion(false);
    check(!!fila('suc-tabla', vacia), 'Cancelar eliminación conserva la sucursal');
    accion('suc-tabla', vacia, 'Eliminar'); await confirmacion(); await exito();
    check(!fila('suc-tabla', vacia) && datos().viveros[vacia] === null, 'Eliminar sucursal sin relaciones');
    window.etapa6 = { $, click, check, wait, fill, submit, confirmacion, exito, fila, accion, datos, seleccionar, panel, categoria, nueva, vacia };
  });
  await evaluate(() => window.scrollTo(0, 0));
  await evaluate(async () => {
    const { $, click, check, wait, fill, submit, confirmacion, exito, fila, accion, datos, seleccionar, panel, categoria, nueva } = window.etapa6;
    panel('gestion-categorias');
    const plantas = await categoria('CAT-AULA', 'Plantas de aula', 'planta');
    const complementos = await categoria('CAT-SOP', 'Soportes de aula', 'complemento');
    window.etapa6.complementos = complementos;
    click('cat-nueva'); fill('dir-codigo', 'cat-sop'); fill('dir-nombre', 'Otra categoría'); submit();
    await wait(() => Swal.getTitle()?.textContent === 'Código duplicado', 'Aviso de categoría duplicada');
    await confirmacion();
    await wait(() => $('dir-codigo-error').textContent.includes('ya está registrado'), 'Código de categoría duplicado');
    fill('dir-codigo', 'CAT-OTRA'); fill('dir-nombre', ' SOPORTES   DE AULA '); submit();
    await wait(() => $('dir-nombre-error').textContent.includes('Ya existe'), 'Nombre de categoría duplicado');
    click('modal-cerrar');
    const vacia = await categoria('CAT-VACIA', 'Categoría vacía', 'complemento');
    accion('cat-tabla', vacia, 'Eliminar'); await confirmacion(); await exito();
    check(!fila('cat-tabla', vacia) && datos().categorias[vacia] === null, 'Eliminar categoría sin productos');
    check(['f-categoria', 'a-categoria', 'i-categoria'].every(id => seleccionar(id, plantas)), 'Categoría integrada');
    panel('gestion-registro');
    fill('a-vivero', nueva);
    fill('a-categoria', complementos);
    check($('a-luz').disabled && $('a-luz').closest('.campo').hidden, 'Complementos sin campos botánicos');
    fill('a-categoria', plantas);
    check(!$('a-luz').disabled && !$('a-luz').closest('.campo').hidden, 'Plantas con campos botánicos');
    for (const [id, v] of Object.entries({ nombre: 'Planta de aula', codigo: 'AULA-001', precio: '34', stock: '4', luz: 'Indirecta', riego: 'Moderado' })) fill('a-' + id, v);
    const canvas = document.createElement('canvas');
    const archivo = new File([await new Promise(resolve => canvas.toBlob(resolve))], 'aula.png', { type: 'image/png' });
    const adjunto = new DataTransfer(); adjunto.items.add(archivo); $('a-imagen').files = adjunto.files;
    submit('form-admin'); await exito();
    const producto = JSON.parse(localStorage.getItem('bm_plantas_custom_v1'))[0];
    check(producto.categoria === plantas && producto.vivero_id === nueva, 'Producto asociado con IDs internos');
    panel('gestion-categorias'); accion('cat-tabla', plantas, 'Editar');
    fill('dir-nombre', 'Plantas de interior para aula'); fill('dir-tipo', 'complemento'); submit();
    await wait(() => $('dir-tipo-error').textContent.includes('Reasigna'), 'Impedir cambio de tipo con productos');
    fill('dir-tipo', 'planta'); submit(); await exito();
    check(fila('cat-tabla', plantas).textContent.includes('Plantas de interior para aula') && datos().categorias[plantas].id !== 'Plantas de interior para aula', 'Edición mantiene relación');
    accion('cat-tabla', plantas, 'Desactivar'); await confirmacion(); await exito();
    check(!seleccionar('a-categoria', plantas) && seleccionar('f-categoria', plantas), 'Categoría inactiva conserva productos existentes');
    accion('cat-tabla', plantas, 'Eliminar');
    await wait(() => Swal.getTitle()?.textContent === 'Eliminación no permitida', 'Categoría con productos protegida');
    await confirmacion();
    accion('cat-tabla', plantas, 'Reasignar productos'); fill('dir-destino', 'Interior'); submit();
    await confirmacion(); await exito();
    check(datos().asignaciones[producto.planta_id] === 'Interior', 'Reasignar por ID sin editar el producto');
    accion('cat-tabla', plantas, 'Eliminar'); await confirmacion(); await exito();
    check(datos().categorias[plantas] === null, 'Eliminar categoría tras reasignación');
  });
  await evaluate(() => window.scrollTo(0, 0));
  await evaluate(async () => {
    const { $, click, check, wait, fill, submit, confirmacion, exito, accion, datos, seleccionar, panel, nueva } = window.etapa6;
    panel('gestion-sucursales');
    accion('suc-tabla', nueva, 'Eliminar');
    await wait(() => Swal.getTitle()?.textContent === 'Eliminación no permitida', 'Sucursal con productos protegida');
    await confirmacion();
    accion('suc-tabla', nueva, 'Desactivar'); submit();
    await confirmacion(); await exito();
    check(!seleccionar('f-vivero', nueva) && !seleccionar('a-vivero', nueva) && seleccionar('i-vivero', nueva), 'Sucursal inactiva visible solo en administración');
    accion('suc-tabla', nueva, 'Reactivar'); submit(); await confirmacion(); await exito();
    accion('suc-tabla', nueva, 'Cambiar estado');
    fill('dir-estado', 'mantenimiento'); fill('dir-motivo', 'Mantenimiento eléctrico'); fill('dir-mensaje', 'Trabajos en el local.');
    submit(); await confirmacion(); await exito();
    check(datos().viveros[nueva].estado === 'mantenimiento' && seleccionar('f-vivero', nueva), 'Mantenimiento conserva visibilidad');
    accion('suc-tabla', nueva, 'Cambiar estado'); fill('dir-estado', 'abierta'); submit(); await confirmacion(); await exito();
    click('nav-catalogo'); fill('f-vivero', 'VIV-101');
    $('t-PLT-001').closest('.tarjeta').querySelector('[data-accion=agregar]').click();
    fill('f-vivero', 'VIV-103');
    [...$('catalogo').querySelectorAll('[data-accion=agregar]')].find(b => !b.disabled).click();
    click('btn-checkout'); $('form-checkout').querySelector('[value=retiro]').click();
    const pedidos = localStorage.getItem('bm_pedidos_v1');
    window.etapa6.pedidos = pedidos;
    const antes = datos();
    const cambios = datos();
    cambios.viveros['VIV-101'] = { estado: 'cerrada', motivo: 'Paro cívico', mensaje: 'Cierre de prueba', inicio: '2026-01-01T08:00' };
    localStorage.setItem('bm_directorio_v1', JSON.stringify(cambios));
    // La ventana todavía está abierta con la interfaz anterior. El guardado debe consultar el estado vigente.
    submit('form-checkout');
    await wait(() => $('checkout-operacion').textContent.includes('Reserva bloqueada'), 'Bloqueo al confirmar con estado desactualizado');
    check(localStorage.getItem('bm_pedidos_v1') === pedidos && $('contador-carrito').textContent === '2', 'Bloqueo sin guardar reserva ni eliminar carrito');
    localStorage.setItem('bm_directorio_v1', JSON.stringify(antes));
    window.dispatchEvent(new StorageEvent('storage', { key: 'bm_directorio_v1' }));
    check(!$('form-checkout').querySelector('[type=submit]').disabled && $('c-contacto').value, 'Reapertura conserva datos introducidos en checkout');
    click('modal-cerrar'); click('nav-admin'); panel('gestion-sucursales');
    accion('suc-tabla', 'VIV-101', 'Cambiar estado');
    fill('dir-estado', 'cerrada'); submit();
    await wait(() => $('dir-motivo-error').textContent.includes('motivo'), 'Motivo obligatorio');
    fill('dir-motivo', 'Paro cívico'); submit();
    await wait(() => $('dir-mensaje-error').textContent.includes('comunicado'), 'Comunicado obligatorio');
    fill('dir-mensaje', 'Por el paro cívico, la sucursal permanecerá cerrada temporalmente.');
    fill('dir-inicio', '2026-01-02T08:00'); fill('dir-porConfirmar', 'no'); fill('dir-reapertura', '2026-01-01T08:00'); submit();
    await wait(() => $('dir-reapertura-error').textContent.includes('posterior'), 'Reapertura anterior al inicio rechazada');
    fill('dir-reapertura', '2026-01-03T09:30');
    check(!$('dir-reapertura-error').textContent, 'Al corregir la fecha se retira el mensaje de error');
  });
  await evaluate(async () => {
    const { $, click, check, fill, submit, confirmacion, exito, pedidos } = window.etapa6;
    submit(); await confirmacion(); await exito();
    click('nav-catalogo'); fill('f-vivero', 'VIV-101');
    const tarjeta = $('t-PLT-001').closest('.tarjeta');
    const agregar = tarjeta.querySelector('[data-accion=agregar]');
    check(agregar.disabled && $('comunicados').textContent.includes('paro cívico') && $('comunicados').textContent.includes('09:30'), 'Comunicado y cierre manual aunque la estimación ya pasó');
    agregar.disabled = false; agregar.click();
    check($('contador-carrito').textContent === '2' && $('btn-checkout').disabled, 'Bloqueo de agregar y reservar con carrito mixto');
    $('t-PLT-001').closest('.tarjeta').querySelector('[data-accion=ver]').click();
    check($('modal-contenido').textContent.includes('paro cívico') && $('modal-contenido').querySelector('.acciones button').disabled, 'Detalle público disponible sin reservas');
    click('modal-cerrar');
    $('carrito-cuerpo').querySelector('[data-id="PLT-001"][data-accion=quitar]').click();
    check($('contador-carrito').textContent === '1' && !$('btn-checkout').disabled, 'Quitar únicamente el producto afectado');
    click('nav-pedidos');
    check(!!$('pedidos-tabla').querySelector('.pedido-suspension') && localStorage.getItem('bm_pedidos_v1') === pedidos, 'Historial advierte y conserva instantáneas');
    click('nav-catalogo');
  });
  await evaluate(() => window.scrollTo(0, 0));
  const etapa6 = await evaluate(() => {
    const { nueva, vacia, complementos } = window.etapa6;
    return { nueva, vacia, complementos };
  });
  await command('Page.reload');
  await sleep(550);
  await evaluate(async ({ nueva, vacia, complementos }) => {
    const $ = id => document.getElementById(id);
    const datos = JSON.parse(localStorage.getItem('bm_directorio_v1'));
    if (datos.viveros[nueva].nombre !== 'BotaniMarket Aula Norte' || datos.viveros[vacia] !== null || !datos.categorias[complementos]) throw Error('Etapa 6: persistencia del directorio');
    $('f-vivero').value = 'VIV-101'; $('f-vivero').dispatchEvent(new Event('change'));
    if (!$('comunicados').textContent.includes('paro cívico')) throw Error('Etapa 6: persistencia del comunicado');
    $('nav-admin').click(); $('gestion-sucursales').open = true;
    const fila = $('suc-tabla').querySelector('[data-registro="VIV-101"]');
    [...fila.querySelectorAll('button')].find(b => b.textContent === 'Cambiar estado').click();
    $('dir-estado').value = 'abierta'; $('dir-estado').dispatchEvent(new Event('change'));
    $('form-directorio').requestSubmit(); Swal.clickConfirm();
    for (let i = 0; i < 100 && Swal.getTitle()?.textContent !== 'Sucursal reabierta'; i++) await new Promise(resolve => setTimeout(resolve, 35));
    if (Swal.getTitle()?.textContent !== 'Sucursal reabierta') throw Error('Etapa 6: reapertura manual');
    Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 260));
    $('nav-catalogo').click();
    if ($('comunicados').textContent.includes('paro cívico') || $('t-PLT-001').closest('.tarjeta').querySelector('[data-accion=agregar]').disabled) throw Error('Etapa 6: reapertura habilita producto');
    $('btn-logout').click(); Swal.clickConfirm(); await new Promise(resolve => setTimeout(resolve, 260));
    $('btn-login').click(); $('demo-cliente').click(); $('login-form').requestSubmit(); Swal.clickConfirm();
    await new Promise(resolve => setTimeout(resolve, 260));
    $('nav-admin').click(); $('suc-nueva').click(); $('cat-nueva').click();
    if (!$('nav-admin').hidden || !$('vista-admin').hidden || !$('modal-overlay').hidden) throw Error('Etapa 6: accesos administrativos protegidos');
  }, etapa6);
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    const click = id => $(id).click();
    const check = (ok, mensaje) => { if (!ok) throw Error('Etapa 7: ' + mensaje); };
    const wait = async (f, mensaje) => {
      for (let i = 0; i < 100; i++) {
        if (f()) return;
        await new Promise(resolve => setTimeout(resolve, 35));
      }
      throw Error('Etapa 7: ' + mensaje);
    };
    const confirmar = async () => {
      await wait(() => Swal.isVisible(), 'aviso centrado');
      const popup = Swal.getPopup();
      Swal.clickConfirm();
      await wait(() => Swal.getPopup() !== popup || !Swal.isVisible(), 'cierre del aviso');
      await new Promise(resolve => setTimeout(resolve, 45));
    };
    const fill = (id, valor, evento = 'change') => {
      $(id).value = valor; $(id).dispatchEvent(new Event(evento, { bubbles: true }));
    };
    const control = () => JSON.parse(localStorage.getItem('bm_stock_demo_v1'));
    const buscar = (texto, nombre) => {
      fill('v-buscar', texto, 'input');
      const boton = [...$('v-resultados').querySelectorAll('button')].find(b => b.getAttribute('aria-label') === `Agregar ${nombre} a la venta`);
      check(!!boton, 'Búsqueda por código o nombre');
      boton.click();
    };
    const cantidad = (id, n) => {
      const input = $('v-lineas').querySelector(`[data-producto="${id}"] input`);
      input.value = n; input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const pago = metodo => $('v-pagos').querySelector(`[value="${metodo}"]`).click();
    const enviar = () => $('form-venta').requestSubmit();
    const antes = control();
    const pedidos = localStorage.getItem('bm_pedidos_v1');
    const cuentas = localStorage.getItem('bm_usuarios_demo_v1');
    check($('vista-admin').hidden && !$('gestion-ventas').getClientRects().length, 'Acceso cliente sin formulario de venta');
    click('btn-logout'); await confirmar();
    $('form-venta').requestSubmit();
    check(control().ventas.length === 0 && $('vista-admin').hidden, 'Visitante no puede registrar una venta');
    click('btn-login'); click('demo-admin'); $('login-form').requestSubmit(); await confirmar();
    click('nav-admin');
    for (const d of document.querySelectorAll('#vista-admin > details')) d.open = d.id === 'gestion-ventas';
    fill('v-sucursal', 'VIV-101');
    buscar('PLT-001', 'Monstera Deliciosa');
    buscar('Echeveria', 'Echeveria');
    enviar(); check($('v-error').textContent.includes('método de pago'), 'Exigir pago');
    pago('qr');
    cantidad('PLT-001', antes.existencias['PLT-001'] + 1);
    enviar(); check($('v-error').textContent.includes('Stock insuficiente'), 'Exigir existencias suficientes');
    cantidad('PLT-001', antes.existencias['PLT-001'] - 4);
    cantidad('PLT-003', 2);
    const total1 = (antes.existencias['PLT-001'] - 4) * 8500 + 2 * 2500;
    check($('v-total').value === `Bs. ${(total1 / 100).toFixed(2)}`, 'Total de múltiples productos');
    window.etapa7 = { $, click, check, wait, confirmar, fill, control, buscar, cantidad, pago, enviar, antes, pedidos, cuentas, total1 };
  });
  await viewport(390, 844);
  await evaluate(() => {
    if (document.documentElement.scrollWidth > innerWidth + 1) throw Error('Etapa 7: desborde horizontal del registro de venta');
  });
  await viewport(1440, 1024);
  await sleep(300);
  await evaluate(() => document.getElementById('gestion-ventas').scrollIntoView({ block: 'start' }));
  await captura('registro-venta');
  await evaluate(async () => {
    const { $, click, check, wait, confirmar, control, antes, pedidos, cuentas, total1 } = window.etapa7;
    click('v-confirmar'); click('v-confirmar');
    await wait(() => Swal.getTitle()?.textContent === '¿Confirmar venta en local?', 'Confirmación previa');
    check(Swal.getHtmlContainer().textContent.includes('BotaniMarket América') &&
      Swal.getHtmlContainer().textContent.includes('QR'), 'Resumen de confirmación');
    await confirmar();
    await wait(() => Swal.getTitle()?.textContent === 'Venta registrada', 'Aviso de venta registrada');
    await confirmar();
    await wait(() => $('modal-contenido').querySelector('.comprobante'), 'Comprobante de venta visible');
    const datos = control();
    check(datos.ventas.length === 1 && datos.ventas[0].codigo.startsWith('VTA-'), 'Pulsación repetida registra una sola venta');
    const venta1 = datos.ventas[0];
    window.etapa7.venta1 = venta1;
    check(venta1.cliente.nombre === 'Cliente presencial' && venta1.totalCent === total1 && venta1.grupos[0].lineas.length === 2, 'Venta sin cuenta y con dos productos');
    check(datos.existencias['PLT-001'] === 4 && datos.existencias['PLT-003'] === 18, 'Descuento en la sucursal');
    check(localStorage.getItem('bm_pedidos_v1') === pedidos && localStorage.getItem('bm_usuarios_demo_v1') === cuentas, 'Reservas y cuentas intactas');
    check($('lista-stock').textContent.includes('Monstera Deliciosa') && $('lista-stock').textContent.includes('4 unidades'), 'Alerta de stock tras venta');
    check($('modal-contenido').textContent.includes('Comprobante de venta') && $('modal-contenido').textContent.includes('Venta realizada') &&
      $('modal-contenido').textContent.includes('No es una factura fiscal'), 'Comprobante académico');
    let descarga;
    const original = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { descarga = { nombre: this.download, contenido: fetch(this.href).then(r => r.text()) }; };
    try { $('modal-contenido').querySelector('.reserva-acciones button').click(); }
    finally { HTMLAnchorElement.prototype.click = original; }
    check(descarga.nombre === venta1.codigo + '.txt' && (await descarga.contenido).includes('Método de pago: QR'), 'Descarga comprobante de venta');
  });
  await captura('comprobante-venta');
  await evaluate(() => {
    window.print = () => {};
    document.querySelectorAll('.reserva-acciones button')[1].click();
    if (!document.getElementById('impresion-reserva').textContent.includes('Comprobante de venta')) throw Error('Plantilla de impresión de venta');
  });
  const pdfVenta = await command('Page.printToPDF', { preferCSSPageSize: true, displayHeaderFooter: false, printBackground: false });
  assert.ok(pdfVenta.data, 'Impresión PDF de la venta');
  const datosPdf = Buffer.from(pdfVenta.data, 'base64');
  assert.equal(datosPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, 1);
  if (artefactos) await writeFile(join(artefactos, 'comprobante-venta-a4.pdf'), datosPdf);
  await evaluate(async () => {
    const { $, click, check, wait, confirmar, fill, control, buscar, pago, enviar, cuentas, total1 } = window.etapa7;
    click('modal-cerrar');
    fill('v-sucursal', 'VIV-101');
    buscar('PLT-003', 'Echeveria');
    fill('v-nombre', 'Nora Mendoza'); fill('v-contacto', '70001234');
    pago('transferencia'); enviar(); await confirmar();
    await wait(() => Swal.getTitle()?.textContent === 'Venta registrada', 'Venta con nombre');
    await confirmar();
    await wait(() => $('modal-contenido').querySelector('.comprobante'), 'Segundo comprobante');
    check($('modal-contenido').textContent.includes('Nora Mendoza') && $('modal-contenido').textContent.includes('Transferencia bancaria'), 'Datos opcionales y método de pago');
    check(localStorage.getItem('bm_usuarios_demo_v1') === cuentas, 'Venta con nombre no crea cuenta');
    click('modal-cerrar'); click('nav-pedidos'); window.scrollTo(0, 0);
    check($('t-pedidos').textContent === 'Historial de pedidos y ventas', 'Encabezado de operaciones');
    check($('pedidos-tabla').textContent.includes('Reserva web · cliente') && $('pedidos-tabla').textContent.includes('Venta local'), 'Historial mixto');
    const indicador = titulo => [...$('pedidos-indicadores').children].find(e => e.querySelector('span').textContent === titulo)?.querySelector('strong').textContent;
    check(indicador('Ventas realizadas') === '2' && indicador('Importe vendido') === `Bs. ${((total1 + 2500) / 100).toFixed(2)}`, 'Importes reservados y vendidos separados');
    window.etapa7.indicador = indicador;
    window.etapa7.venta2 = control().ventas[1];
  });
  await captura('historial-pedidos-y-ventas');
  await evaluate(async () => {
    const { $, check, wait, confirmar, fill, control, venta1, indicador, antes } = window.etapa7;
    fill('p-tipo', 'venta-local');
    check($('pedidos-tabla').querySelectorAll('tbody tr').length === 2, 'Filtrar solo ventas');
    const fila = () => [...$('pedidos-tabla').querySelectorAll('tbody tr')].find(r => r.textContent.includes(venta1.codigo));
    fila().querySelector('.pedido-cancelar').click();
    $('modal-contenido').querySelector('form').requestSubmit();
    check($('cancel-error').textContent.includes('motivo'), 'Anulación requiere motivo');
    fill('cancel-motivo', 'Error de registro');
    $('modal-contenido').querySelector('form').requestSubmit();
    Swal.clickCancel();
    await wait(() => !$('modal-overlay').hidden, 'Cancelar la confirmación de anulación');
    check(control().ventas[0].estado === 'realizada' && control().existencias['PLT-001'] === 4, 'Cancelar no devuelve existencias');
    $('modal-contenido').querySelector('form').requestSubmit(); await confirmar();
    await wait(() => fila().textContent.includes('Venta anulada'), 'Mostrar venta anulada');
    await confirmar();
    check(control().existencias['PLT-001'] === antes.existencias['PLT-001'] && control().existencias['PLT-003'] === 19, 'Restituir solo unidades anuladas');
    check(!fila().querySelector('.pedido-cancelar') && indicador('Ventas realizadas') === '1' &&
      indicador('Importe vendido') === 'Bs. 25.00', 'Excluir anulada y conservar el historial');
    fila().querySelector('.pedido-link').click();
    check($('modal-contenido').textContent.includes('Error de registro'), 'Motivo visible en el comprobante histórico');
    $('modal-cerrar').click();
  });
  const etapa7 = await evaluate(() => ({ pedidos: window.etapa7.pedidos, codigo: window.etapa7.venta1.codigo }));
  await command('Page.reload');
  await sleep(550);
  await evaluate(({ pedidos, codigo }) => {
    const $ = id => document.getElementById(id);
    const foto = document.querySelector('#t-PLT-001')?.closest('.tarjeta').querySelector('img');
    if (foto?.getAttribute('src') !== 'assets/img/productos/plt-001.webp') throw Error('Etapa 8: imagen después de recargar');
    $('nav-pedidos').click();
    const control = JSON.parse(localStorage.getItem('bm_stock_demo_v1'));
    if (control.ventas.length !== 2 || control.ventas[0].codigo !== codigo || control.ventas[0].estado !== 'anulada' ||
        localStorage.getItem('bm_pedidos_v1') !== pedidos || !$('pedidos-tabla').textContent.includes('Nora Mendoza')) {
      throw Error('Etapa 7: persistencia de ventas y conservación de reservas');
    }
  }, etapa7);
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    const { viveros, retiradas } = await (await import('/js/api.js')).cargarDatosBase();
    const producto = retiradas.find(p => p.planta_id === 'PRD-106-02');
    const vivero = viveros.find(v => v.vivero_id === producto.vivero_id);
    const clave = 'bm_stock_demo_v1';
    const control = () => JSON.parse(localStorage.getItem(clave));
    const datos = control();
    const codigo = 'VTA-2025-ANTERIOR';
    const precioCent = Math.round(producto.precio * 100);
    const linea = { id: producto.planta_id, nombre: producto.nombre_comun, cantidad: 1, precioCent, subtotalCent: precioCent };
    datos.existencias[producto.planta_id] = 0;
    datos.ventas.push({
      ...datos.ventas[1], codigo, fecha: '2025-01-01T12:30:00Z', subtotalCent: precioCent, totalCent: precioCent,
      grupos: [{ vivero: { id: vivero.vivero_id, nombre: vivero.nombre }, lineas: [linea], subtotalCent: precioCent }],
    });
    localStorage.setItem(clave, JSON.stringify(datos));
    const reservas = localStorage.getItem('bm_pedidos_v1');
    $('nav-catalogo').click();
    $('nav-pedidos').click();
    const fila = [...$('pedidos-tabla').querySelectorAll('tbody tr')].find(tr => tr.textContent.includes(codigo));
    fila.querySelector('.pedido-cancelar').click();
    $('cancel-motivo').value = 'Prueba de anulación histórica';
    $('modal-contenido').querySelector('form').requestSubmit();
    Swal.clickConfirm();
    for (let i = 0; i < 100 && control().ventas.at(-1).estado !== 'anulada'; i++) {
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    const despues = control();
    const historica = despues.ventas.at(-1);
    if (historica.estado !== 'anulada' || despues.existencias[producto.planta_id] !== 1 ||
        JSON.stringify(historica.grupos[0].lineas[0]) !== JSON.stringify(linea) ||
        localStorage.getItem('bm_pedidos_v1') !== reservas) throw Error('Etapa 8: anulación histórica y reposición de producto retirado');
    Swal.close();
  });
  await evaluate(async () => {
    document.getElementById('btn-logout').click();
    Swal.close();
    const biblioteca = window.Swal;
    window.Swal = undefined;
    try {
      document.getElementById('btn-login').click(); document.getElementById('demo-cliente').click();
      document.getElementById('login-form').requestSubmit();
      await new Promise(resolve => setTimeout(resolve, 80));
      if (!document.getElementById('anuncios').textContent.includes('Cliente demo')) throw Error('Falta el aviso de respaldo sin SweetAlert2');
    } finally { window.Swal = biblioteca; }
  });
  assert.deepEqual(errors, []);
  console.log('OK: acceso, inventario, reservas, comprobantes, directorio, ventas, historial, anulación y persistencia. Etapa 8: 79 productos, 77 WebP, escritorio, móvil y referencias anteriores.');
} finally {
  clearTimeout(deadline);
  ws?.close();
  browser.kill();
  server.close();
}
