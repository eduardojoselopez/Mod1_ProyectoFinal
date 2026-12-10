# Avance individual 2: autenticación e historial

## Cambios realizados
- Tres cuentas cliente de prueba (Marquina, Elias Merida, Victor Hugo); se mantiene la cuenta original y el administrador. Comparación de correo sin distinción de mayúsculas. Contraseñas públicas de prueba, no reales.
- Identidad de cuenta separada del nombre y contacto de reserva. Autocompletado editable.
- Historial acumulativo en `bm_pedidos_v1`; migración de la última reserva anterior si existe. No vaciar el carrito si falla el guardado. Corrección de reapertura del modal al confirmar.
- Planilla administrativa: código, cliente, fecha, hora Bolivia, sucursales, modalidad, total, estado y acción. El código abre detalle. Filtros por cliente/código/contacto, fecha, sucursal y estado.
- Cancelación íntegra con motivo obligatorio, fecha, hora y administrador; conserva el importe original y el detalle. Sin movimiento de inventario porque la reserva no descuenta stock.
- Tarifa fija de envío: Bs. 15 por reserva; retiro: Bs. 0. Distancia y Maps pendientes.

## Pruebas ejecutadas
- `node tests/test_auth.mjs`: PASS, incluye las tres cuentas y restricciones de rol.
- `node --experimental-default-type=module tests/test_orders.mjs`: PASS, incluye tres clientes, historial acumulativo, migración, filtros, fecha Bolivia, tarifa, cancelación persistente, rechazo de duplicados y de cancelación sin motivo, acceso restringido, fallo de almacenamiento y preservación de datos corruptos.
- Sintaxis de todos los módulos JS: PASS.
- Pruebas visuales/teclado en navegador: no ejecutadas con éxito; Chromium bloqueó la navegación local con `ERR_BLOCKED_BY_ADMINISTRATOR`. Ejecutar `python tests/test_orders_browser.py` en el equipo local después de instalar Playwright y Chromium. No se declara aprobado lo que no se verificó.

## Demostración manual
1. En el mismo navegador y origen, acceder con Marquina, añadir una planta y reservar para retiro. Ver el código de confirmación. Cerrar sesión.
2. Acceder con Elias, añadir plantas de dos viveros y reservar a domicilio; comprobar que el total suma Bs. 15 una sola vez. Cerrar sesión.
3. Acceder con Victor, reservar y cerrar sesión. Acceder como administrador, abrir Historial de pedidos; comprobar los tres nombres y los códigos. Abrir el detalle de Elias.
4. Pulsar Cancelar en el pedido de Elias. Intentar confirmar sin motivo; debe rechazarse. Escribir motivo y confirmar. Verificar que la fila sigue visible con estado Cancelado, y el detalle muestra el motivo, fecha, hora y administrador. Recargar y volver al historial.
5. Probar Tab, Enter y Escape en login, detalle y cancelación, y comprobar la tabla a 360px de ancho.

## Propuesta de trazabilidad Git (no se crearon commits)
En la rama de funcionalidad, registrar tus aportes reales con mensajes descriptivos. Ejemplos para este avance:
- `feat(auth): ampliar perfiles cliente de demostración`
- `feat(orders): persistir reservas y gestionar historial administrativo`
- `test(orders): verificar reservas, roles y cancelación`
Coordinar la revisión cruzada mediante pull request con los otros dos integrantes; confirmar con el docente el trabajo en tres personas. Conservar el registro de IA del equipo y validar los resultados en el entorno real de demostración.

## Límites
No se añadieron imágenes ni carga de fotos, registro de usuarios, portada ni Maps/14 viveros. El carrito original sigue compartido entre cuentas del mismo navegador. No hay servidor, pago real, control de stock de reservas ni seguridad de producción. La reserva multivivero se conserva como una única operación con desglose por sucursal. El historial no se comparte entre dispositivos; localStorage no es transaccional entre pestañas.
