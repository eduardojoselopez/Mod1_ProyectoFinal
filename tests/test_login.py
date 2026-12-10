"""Pruebas locales de navegador. Ejecutar desde la raíz: python tests/test_login.py."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import os, shutil
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    exe=os.getenv('CHROMIUM_PATH') or shutil.which('chromium')
    browser=pw.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':900})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url); expect(page.locator('.tarjeta').first).to_be_visible()
    page.locator('#btn-login').click(); expect(page.locator('#login-email')).to_be_focused()
    if os.getenv('CAPTURAS'): page.screenshot(path=str(ROOT/'docs/login-escritorio.png'))
    page.locator('#login-form .login-submit').click();expect(page.locator('#login-email-error')).to_be_visible();expect(page.locator('#login-email')).to_be_focused()
    page.locator('#login-email').fill('cliente@botanimarket.test');page.locator('#login-password').fill('Cliente123');page.locator('#login-password').fill('incorrecta');page.locator('#login-form .login-submit').click()
    page.locator('.swal2-confirm').click();expect(page.locator('#login-error')).to_be_visible();expect(page.locator('#login-error')).to_contain_text('incorrectos')
    page.locator('#login-email').fill('cliente@botanimarket.test');page.locator('#login-password').fill('Cliente123');page.locator('#login-toggle').click();expect(page.locator('#login-password')).to_have_attribute('type','text');page.locator('#login-toggle').click()
    page.locator('#login-form .login-submit').click();expect(page.locator('#cuenta-estado')).to_have_text('Cliente demo');expect(page.locator('#login-dialog')).not_to_be_visible()
    page.reload();expect(page.locator('#cuenta-estado')).to_have_text('Cliente demo');expect(page.locator('.tarjeta').first).to_be_visible()
    expect(page.locator('#nav-admin')).to_be_hidden();expect(page.locator('#vista-admin')).not_to_be_visible()
    page.locator('#btn-logout').click();expect(page.locator('#btn-login')).to_be_visible();assert page.evaluate("sessionStorage.getItem('bm_sesion_demo_v1')") is None
    expect(page.locator('#nav-admin')).to_be_hidden();page.locator('#btn-login').click()
    page.locator('#login-email').fill('admin@botanimarket.test');page.locator('#login-password').fill('Admin123');page.locator('#login-form .login-submit').click();page.locator('#nav-admin').click();expect(page.locator('#vista-admin')).to_be_visible();expect(page.locator('#cuenta-estado')).to_have_text('Administrador')
    page.locator('#btn-logout').click();expect(page.locator('#vista-catalogo')).to_be_visible();expect(page.locator('#vista-admin')).not_to_be_visible()
    expect(page.locator('.swal2-container')).to_be_hidden()
    page.locator('#btn-login').focus();page.keyboard.press('Enter');expect(page.locator('#login-email')).to_be_focused();page.keyboard.press('Tab');expect(page.locator('#login-password')).to_be_focused();page.keyboard.press('Escape');expect(page.locator('#btn-login')).to_be_focused();expect(page.locator('#login-dialog')).not_to_be_visible()
    page.locator('#btn-login').click();page.locator('#login-invitado').click();expect(page.locator('#vista-catalogo')).to_be_visible()
    # El carrito original sigue accesible y no se altera al iniciar/cerrar sesión.
    page.locator('.tarjeta button').filter(has_text='Agregar').first.click();expect(page.locator('#carrito-cuerpo .linea').first).to_be_visible()
    cart=page.evaluate("localStorage.getItem('bm_carrito_v1')")
    page.locator('#btn-login').click();page.locator('#login-email').fill('cliente@botanimarket.test');page.locator('#login-password').fill('Cliente123');page.locator('#login-form .login-submit').click();page.locator('#btn-logout').click();assert page.evaluate("localStorage.getItem('bm_carrito_v1')")==cart
    page.set_viewport_size({'width':360,'height':800});page.locator('#btn-login').click();expect(page.locator('#login-email')).to_be_visible();assert page.locator('#login-dialog').evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')
    if os.getenv('CAPTURAS'): page.screenshot(path=str(ROOT/'docs/login-movil.png'))
    assert not errors,errors
    browser.close()
server.shutdown()
print('OK: acceso válido, inválido, campos, mostrar clave, recarga, roles, cierre, teclado, invitado, carrito, móvil y sin errores JS.')
