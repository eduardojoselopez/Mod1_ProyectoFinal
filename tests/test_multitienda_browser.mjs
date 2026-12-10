// Node 22+ y Chrome/Chromium. En otros entornos, establece CHROMIUM_PATH.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml' };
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
}, 40000);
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
  const evaluate = async (fn) => {
    const response = await command('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: '(' + fn + ')()' });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception.description);
    return response.result?.value;
  };
  await command('Runtime.enable');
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
    const loginDemo = id => { click('btn-login'); click('demo-' + id); submit('login-form'); };
    const tarjeta = id => document.getElementById('t-' + id)?.closest('.tarjeta');
    const producto = name => [...document.querySelectorAll('.tarjeta')].find(t => t.querySelector('h3').textContent === name);
    const alerta = name => [...$('lista-stock').children].find(li => li.querySelector('strong')?.textContent === name);
    const buscarInventario = async (texto, nombre) => {
      fill('i-texto', texto);
      await wait(() => $('inventario-tabla').textContent.includes(nombre), 'El buscador de inventario no encuentra ' + nombre);
    };
    await wait(() => tarjeta('PLT-001'), 'Catálogo sin cargar');
    const { cargarDatosBase, construirCatalogo, esPlanta } = await import('/js/api.js');
    const { viveros, plantas } = await cargarDatosBase();
    const catalogo = construirCatalogo(viveros, plantas);
    check(viveros.length === 14 && $('f-vivero').options.length === 15, 'PF-01: sucursales');
    check(!catalogo.descartes.length && plantas.length === 112, 'PF-03: productos base válidos');
    const firmas = new Set();
    for (const v of viveros) {
      fill('f-vivero', v.vivero_id, 'change');
      const productos = [...document.querySelectorAll('.tarjeta')];
      check(productos.length === 8 && productos.every(p => p.querySelector('.tarjeta__vivero').textContent.includes(v.nombre)), 'PF-02: filtro de ' + v.nombre);
      const categorias = plantas.filter(p => p.vivero_id === v.vivero_id).map(p => p.categoria);
      check(categorias.some(esPlanta) && categorias.includes('Adornos') && categorias.includes('Macetas'), 'PF-03: variedad para ' + v.nombre);
      firmas.add(productos.map(p => p.querySelector('h3').textContent).sort().join('|'));
    }
    check(firmas.size === 14, 'PF-03: catálogos diferenciados');
    fill('f-vivero', '', 'change');
    check($('nav-admin').hidden && $('nav-pedidos').hidden, 'PF-09: visitante');
    click('nav-admin');
    check($('vista-admin').hidden, 'PF-09: acceso directo bloqueado');

    click('btn-login');
    $('registro-panel').open = true;
    fill('registro-nombre', 'Cliente Prueba');
    fill('registro-email', 'cliente.prueba@botanimarket.test');
    fill('registro-clave', 'ClavePrueba123');
    fill('registro-confirmacion', 'ClaveDiferente');
    submit('registro-form');
    check($('registro-msg').textContent.includes('coincidir'), 'PF-06: contraseñas distintas');
    fill('registro-confirmacion', 'ClavePrueba123');
    click('registro-visible');
    check($('registro-clave').type === 'text' && $('registro-confirmacion').type === 'text', 'Mostrar contraseñas');
    submit('registro-form');
    await wait(() => !$('registro-exito').hidden, 'PF-04: crear cliente');
    check(!localStorage.getItem('bm_usuarios_demo_v1').includes('ClavePrueba123'), 'Contraseña en texto plano');
    $('registro-panel').open = true;
    fill('registro-nombre', 'Duplicado');
    fill('registro-email', 'CLIENTE.PRUEBA@BOTANIMARKET.TEST');
    fill('registro-clave', 'ClavePrueba123'); fill('registro-confirmacion', 'ClavePrueba123');
    submit('registro-form');
    await wait(() => $('registro-msg').textContent.includes('ya está registrado'), 'PF-05: correo duplicado');
    $('registro-panel').open = false;
    fill('login-password', 'ClavePrueba123'); submit('login-form');
    await wait(() => $('cuenta-estado').textContent === 'Cliente Prueba', 'PF-07: login cliente nuevo');
    check($('nav-admin').hidden && $('nav-pedidos').hidden, 'PF-10: cliente');
    click('btn-logout');
    for (const [id, nombre] of [['cliente', 'Cliente demo'], ['marquina', 'Marquina'], ['elias', 'Elias Merida'], ['victor', 'Victor Hugo']]) {
      loginDemo(id);
      check($('cuenta-estado').textContent === nombre, 'PF-08: login demo ' + id);
      click('btn-logout');
    }
    const pedidoAnterior = {
      codigo: 'RES-ANTERIOR', fecha: '2025-01-01T12:30:00Z', estado: 'reservado',
      cliente: { nombre: 'Cliente anterior', modalidad: 'retiro' },
      grupos: [{ vivero: { id: 'VIV-001', nombre: 'Vivero Jardín del Valle', zona: 'Achumani, La Paz' }, lineas: [], subtotalCent: 10000 }],
      subtotalCent: 10000, envioCent: 0, totalCent: 10000,
    };
    const productoAnterior = { ...plantas[0], planta_id: 'PLT-L-anterior', nombre_comun: 'Producto anterior', vivero_id: 'VIV-001' };
    localStorage.setItem('bm_plantas_custom_v1', JSON.stringify([productoAnterior]));
    localStorage.setItem('bm_pedidos_v1', JSON.stringify([pedidoAnterior]));
    loginDemo('admin');
    click('nav-admin');
    await wait(() => $('inventario-tabla').querySelector('tbody tr'), 'PF-11: acceso administrador');
    check($('a-vivero').querySelectorAll('optgroup option').length === 14, 'PF-11: sucursales en administración');
    $('gestion-registro').open = true;
    fill('a-vivero', 'VIV-101', 'change'); fill('a-categoria', 'Interior', 'change');
    check($('a-direccion').textContent.includes('Libertador Bolívar'), 'Dirección de sucursal');
    fill('a-nombre', 'Planta de prueba'); fill('a-precio', '25'); fill('a-stock', '3');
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
    await wait(() => producto('Planta de prueba'), 'PF-12: registrar planta');
    check(producto('Planta de prueba').querySelector('img').src.startsWith('data:image/'), 'PF-12: imagen en catálogo');
    fill('a-vivero', 'VIV-103', 'change'); fill('a-categoria', 'Macetas', 'change');
    check($('a-riego').disabled && $('a-riego').closest('.campo').hidden && $('a-pet').disabled, 'PF-13: campos de maceta');
    fill('a-nombre', 'Maceta de prueba'); fill('a-precio', '32'); fill('a-stock', '4');
    adjuntar(foto); submit('form-admin');
    await wait(() => producto('Maceta de prueba'), 'PF-13: registrar maceta');
    check(alerta('Maceta de prueba')?.textContent.includes('BotaniMarket Cala Cala'), 'PF-16: alerta inicial 4');
    const maceta = producto('Maceta de prueba');
    click('nav-catalogo');
    maceta.querySelector('[data-accion=ver]').click();
    check($('modal-contenido').querySelector('img').src.startsWith('data:image/'), 'Imagen en ficha');
    click('modal-cerrar');
    maceta.querySelector('[data-accion=agregar]').click();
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
    check(!$('vista-catalogo').hidden && $('vista-admin').hidden, 'PF-26: cierre administrativo');

    loginDemo('marquina'); producto('Maceta de prueba').querySelector('[data-accion=agregar]').click();
    click('btn-checkout');
    document.querySelector('input[name=modalidad][value=retiro]').click();
    document.querySelector('#modal-contenido button[type=submit]').click();
    await wait(() => $('modal-titulo').textContent.includes('Reserva registrada'), 'PF-27: reserva');
    const pedidos = JSON.parse(localStorage.getItem('bm_pedidos_v1'));
    check(pedidos[1].cuentaNombre === 'Marquina' && pedidos[1].grupos[0].vivero.id === 'VIV-103', 'PF-27: cuenta y sucursal en pedido');
    check(JSON.stringify(pedidos[0]) === JSON.stringify(pedidoAnterior), 'PF-28: instantánea anterior intacta');
    check(producto('Maceta de prueba').textContent.includes('Stock: 10'), 'La reserva no descuenta stock');
    click('modal-cerrar'); click('btn-logout'); loginDemo('admin'); click('nav-pedidos');
    await wait(() => $('pedidos-tabla').querySelectorAll('tbody tr').length === 2, 'PF-27/28: historial nuevo y anterior');
    $('pedidos-tabla').querySelector('.pedido-link').click();
    check($('modal-titulo').textContent === 'Detalle del pedido', 'Consulta del pedido');
    click('modal-cerrar');
    $('pedidos-tabla').querySelector('.pedido-cancelar').click();
    fill('cancel-motivo', 'Prueba de cancelación');
    $('modal-contenido').querySelector('button[type=submit]').click();
    check($('pedidos-tabla').textContent.includes('Cancelado'), 'Cancelación de reserva');
    click('btn-logout');
  });
  await command('Page.reload');
  await sleep(500);
  await evaluate(async () => {
    const $ = id => document.getElementById(id);
    for (let i = 0; i < 100 && !document.querySelector('.tarjeta'); i++) await new Promise(resolve => setTimeout(resolve, 40));
    const maceta = [...document.querySelectorAll('.tarjeta')].find(p => p.querySelector('h3').textContent === 'Maceta de prueba');
    if (!maceta?.textContent.includes('Stock: 10') || !maceta.querySelector('img').src.startsWith('data:image/')) throw Error('PF-24: persistencia de producto, imagen y stock');
    if (!$('t-PLT-L-anterior')?.closest('.tarjeta').textContent.includes('BotaniMarket América')) throw Error('Migración de producto previo');
    $('btn-login').click(); $('login-email').value = 'cliente.prueba@botanimarket.test'; $('login-password').value = 'ClavePrueba123';
    $('login-form').requestSubmit();
    for (let i = 0; i < 100 && $('cuenta-estado').textContent !== 'Cliente Prueba'; i++) await new Promise(resolve => setTimeout(resolve, 40));
    if ($('cuenta-estado').textContent !== 'Cliente Prueba') throw Error('PF-24: persistencia de la cuenta');
    if (/[\uFFFD]|Contrase\?a|Am\?rica|electr\?nico|categor\?a/i.test(document.body.textContent)) throw Error('PF-30: caracteres dañados');
  });
  await command('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await evaluate(() => {
    const $ = id => document.getElementById(id);
    const comprobarAncho = (vista) => {
      if (document.documentElement.scrollWidth > innerWidth + 1) throw Error('Desborde horizontal en ' + vista);
      if (getComputedStyle(document.documentElement).colorScheme !== 'light') throw Error('El modo claro debe conservarse');
    };
    comprobarAncho('catálogo');
    $('btn-logout').click();
    $('btn-login').click();
    $('registro-panel').open = true;
    if ($('login-dialog').scrollWidth > $('login-dialog').clientWidth + 1) throw Error('Desborde horizontal en registro');
    $('demo-admin').click();
    $('login-form').requestSubmit();
    $('nav-admin').click();
    $('gestion-registro').open = true;
    $('gestion-alertas').open = true;
    comprobarAncho('gestión');
    const tabla = $('inventario-tabla');
    if (tabla.scrollWidth <= tabla.clientWidth || getComputedStyle(tabla).overflowX !== 'auto') throw Error('La tabla móvil debe desplazarse dentro de su contenedor');
    $('nav-pedidos').click();
    comprobarAncho('historial');
  });
  assert.deepEqual(errors, []);
  console.log('OK: PF-01 a PF-30 en Chromium, migración local, consulta y cancelación, modo claro y ancho móvil.');
} finally {
  clearTimeout(deadline);
  ws?.close();
  browser.kill();
  server.close();
}
