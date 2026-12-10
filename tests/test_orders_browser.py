"""Prueba de navegador reproducible. Requiere Playwright y Chromium."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import os, shutil
ROOT=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':900}); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        expect(page.locator('.tarjeta').first).to_be_visible()
        for id,nombre in [('marquina','Marquina'),('elias','Elias Merida'),('victor','Victor Hugo')]:
            page.locator('#btn-login').click();page.locator('#login-email').fill({'marquina':'marquina@gmail.com','elias':'eliasmerida@gmail.com','victor':'victorhugo@gmail.com'}[id]);page.locator('#login-password').fill(id+'123');page.locator('#login-form .login-submit').click()
            expect(page.locator('#cuenta-estado')).to_have_text(nombre)
            page.locator('.tarjeta button:not([disabled])').filter(has_text='Agregar').first.click();page.locator('#btn-checkout').click()
            expect(page.locator('#c-nombre')).to_have_value(nombre)
            page.locator('input[name=modalidad][value='+('envio' if id=='elias' else 'retiro')+']').check()
            expect(page.locator('#checkout-envio')).to_have_text('Bs. 15.00' if id=='elias' else 'Bs. 0.00')
            page.get_by_role('button',name='Confirmar reserva').click();expect(page.locator('#modal-titulo')).to_have_text('¡Reserva registrada!');expect(page.locator('#modal-overlay')).to_be_visible()
            page.get_by_role('button',name='Seguir comprando').click();page.locator('#btn-logout').click()
        expect(page.locator('#nav-pedidos')).to_be_hidden()
        page.locator('#btn-login').click();page.locator('#login-email').fill('admin@botanimarket.test');page.locator('#login-password').fill('Admin123');page.locator('#login-form .login-submit').click();page.locator('#nav-pedidos').click()
        expect(page.locator('#vista-pedidos')).to_be_visible();expect(page.locator('#pedidos-tabla tbody tr')).to_have_count(3)
        row=page.locator('#pedidos-tabla tbody tr').filter(has_text='Elias Merida');row.locator('.pedido-link').click();expect(page.locator('#modal-titulo')).to_have_text('Detalle del pedido');expect(page.locator('.pedido-detalle')).to_contain_text('eliasmerida@gmail.com');page.keyboard.press('Escape')
        row.locator('.pedido-cancelar').click();page.get_by_role('button',name='Confirmar cancelación').click();expect(page.locator('#cancel-error')).to_contain_text('motivo');page.locator('#cancel-motivo').fill('Cliente llamó');page.get_by_role('button',name='Confirmar cancelación').click();page.get_by_role('button',name='Cancelar reserva',exact=True).click();expect(row).to_contain_text('Reserva cancelada')
        page.reload();page.locator('#nav-pedidos').click();expect(row).to_contain_text('Reserva cancelada');row.locator('.pedido-link').click();expect(page.locator('.pedido-detalle')).to_contain_text('Cliente llamó');page.keyboard.press('Escape')
        page.locator('#p-texto').fill('Victor');expect(page.locator('#pedidos-tabla tbody tr')).to_have_count(1);page.get_by_role('button',name='Limpiar filtros').click();expect(page.locator('#pedidos-tabla tbody tr')).to_have_count(3)
        page.set_viewport_size({'width':360,'height':800});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1');page.locator('#btn-logout').click();expect(page.locator('#vista-pedidos')).not_to_be_visible();assert not errors,errors
        browser.close()
    print('OK: reservas de tres clientes, persistencia, filtros, cancelación, Escape y ancho móvil.')
finally:
    server.shutdown()
