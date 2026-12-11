# BotaniMarket — Catálogo multitienda

Proyecto académico de Fundamentos del Desarrollo Web Full Stack con Inteligencia Artificial. Demo multitienda con 14 sucursales ficticias en Cochabamba.

## Problema y usuario

La aplicación permite explorar 79 productos de catálogo base, las altas locales del administrador, filtrar por sucursal y categoría, armar un carrito y simular una reserva. Gestión Vivero e Historial de pedidos requieren el perfil administrador.

## Ejecutar

1. Descomprimir el ZIP y abrir la carpeta que contiene `index.html` en Visual Studio Code.
2. Con la extensión Live Server, abrir `index.html` mediante **Open with Live Server**. Alternativamente, desde la raíz ejecutar `python -m http.server 8000` y abrir `http://localhost:8000`.
3. Pulsar **Iniciar sesión** e introducir las credenciales de prueba manualmente, o seleccionar **Crear cuenta**. El registro usa Web Crypto y requiere `localhost`, `127.0.0.1` o HTTPS. Abrir siempre mediante el servidor para cargar los módulos y los JSON.

| Perfil | Correo de demostración | Clave pública |
|---|---|---|
| Marquina (cliente) | Marquina@gmail.com | marquina123 |
| Elias Merida (cliente) | Eliasmerida@gmail.com | elias123 |
| Victor Hugo (cliente) | Victorhugo@gmail.com | victor123 |
| Cliente original | cliente@botanimarket.test | Cliente123 |
| Administrador | admin@botanimarket.test | Admin123 |

Las cuentas son ficticias. No introducir contraseñas reales. El administrador tiene acceso a la gestión local de todos los viveros y del historial de reservas únicamente como demostración; no existe aislamiento multiempresa real.

## Arquitectura

```mermaid
flowchart TD
  B[Navegador: HTML5 y CSS3] --> M[main.js: coordinación]
  M --> A[auth.js: acceso simulado]
  A --> S[sessionStorage: ID y caducidad]
  M --> API[api.js: carga y validación]
  API --> JSON[JSON: viveros y plantas]
  M --> MOD[Catálogo, carrito y reserva]
  MOD --> O[orders.js: historial y cancelación]
  O --> LS[localStorage: cuentas, pedidos, carrito, productos e inventario]
```

El acceso no necesita conexión a un proveedor externo. `sessionStorage` conserva una sesión por pestaña durante un máximo de ocho horas, incluso al recargar; no guarda contraseñas. El carrito se mantiene en `localStorage` y se comparte dentro del mismo navegador/origen, no es específico de cada cuenta. Cerrar sesión no borra el carrito. Si el almacenamiento falla, el login puede funcionar en memoria hasta recargar.

El registro asigna el rol de cliente y guarda la contraseña derivada con PBKDF2 y una sal aleatoria. Esta autenticación sigue siendo una simulación académica local sin validación del lado servidor.

## Catálogo e inventario

`data/viveros.json` y `data/plantas.json` son las fuentes base. Las altas y existencias ajustadas se superponen por ID de producto desde el almacenamiento local. Cada registro tiene un stock independiente por sucursal.

En **Gestión Vivero (Demo)**, abre **Registrar producto** para agregar un producto con una imagen local. Puedes previsualizarla o retirarla antes de guardar. La imagen se redimensiona a un máximo de 640 píxeles por lado. Desde **Control de inventario**, el catálogo o **Alertas de inventario**, abre el mismo formulario para sumar unidades o ajustar el stock total.

Las 16 plantas válidas del catálogo anterior mantienen su código, precio, stock base e ilustración. Se reasignaron a sucursales según su categoría. Las altas locales vinculadas a IDs antiguos se adaptan al cargar (001 → América, 002 → Cala Cala, 003 → Quillacollo, 004 → Colcapirhua). Las altas con referencias desconocidas quedan en almacenamiento para revisión y no aparecen en el catálogo. Los carritos se reconcilian por ID de producto y los pedidos históricos conservan los datos de la sucursal al momento de la reserva.

## Historial y reservas (demo)

Inicia sesión con una cuenta de cliente demo o registrada. Agrega productos y pulsa Reservar pedido. Los campos de nombre y contacto se autocompletan y son editables; el historial conserva por separado la cuenta que hizo la reserva. El envío suma Bs. 15 una sola vez por reserva; el retiro no tiene recargo. La reserva se guarda antes de vaciar el carrito.

Cierra sesión, entra como administrador y selecciona Historial de pedidos. Verás el cliente al lado del código, la fecha y hora boliviana, las sucursales, modalidad, importe y estado. El código abre el detalle. Cancelar exige motivo y conserva el registro original con fecha, hora y administrador. Una reserva multivivero es un pedido con sus sucursales desglosadas; se cancela íntegramente. No se descuenta ni repone inventario y no hay pagos reales. No se implementó historial del cliente.

La última reserva del formato anterior se migra si sigue disponible en el mismo origen del navegador. Las reservas ya sobrescritas no se pueden recuperar. Usa el mismo navegador, perfil y dirección (incluido puerto) para todas las pruebas. No se comparten datos entre dispositivos ni hay protección real ante manipulación de almacenamiento o escrituras simultáneas desde varias pestañas.

## Avance y pruebas

- [Detalle del aporte, verificación y propuesta de commits](docs/AVANCE_LOGIN.md).
- [Avance 2: historial y cuentas](docs/AVANCE_PEDIDOS.md).
- `node tests/test_orders.mjs` (Node 22+): lógica de historial, cancelación, filtros, envío y fallos de escritura.
- `node tests/test_auth.mjs`: pruebas unitarias con un DOM simulado (Node 18+).
- `node tests/test_multitienda_browser.mjs` (Node 22+ y Chrome/Chromium): regresión PF-01 a PF-30, acceso, notificaciones, reservas, descarga TXT e impresión A4. Si el navegador tiene otra ruta, define `CHROMIUM_PATH`. Para guardar las capturas de la etapa actual, define `BOTANIMARKET_CAPTURAS=1`.
- `python tests/test_login.py` y `python tests/test_orders_browser.py`: suites de Playwright. Instala Playwright y Chromium antes de ejecutarlas.

## Pendientes del equipo

El catálogo base utiliza ilustraciones y recursos provisionales. El reemplazo por fotografías definitivas y el selector global de modo claro y oscuro corresponden a una etapa posterior.

## Recursos del acceso y los comprobantes

- SweetAlert2 11.26.26 se carga desde `assets/vendor/sweetalert2-11.26.26/`, con su licencia MIT. Live Server puede servir los recursos sin CDN. [Distribución oficial en npm](https://www.npmjs.com/package/sweetalert2/v/11.26.26).
- `assets/img/login-botanico.webp` es una imagen original generada con ImageGen para BotaniMarket, optimizada a 800 × 1200 px. La escena solicitada fue una fotografía editorial vertical de una monstera y helechos de interior, con luz natural suave y sin texto ni logotipos.
- `assets/img/ui-icons.svg` contiene los iconos lineales originales utilizados en el acceso y la reserva.
- La acción **Imprimir** crea una copia temporal del comprobante en A4 a partir de la reserva registrada. En el diálogo del navegador se puede seleccionar una impresora o **Guardar como PDF**.

## Código comercial en Gestión Vivero

El campo **Código del producto** es obligatorio para las altas nuevas. Admite de 3 a 25 letras, números o guiones, elimina espacios exteriores y normaliza a mayúsculas antes de comparar duplicados. **Sugerir** genera un código editable. La tabla y el formulario de existencias muestran el código comercial y el buscador acepta el código o el nombre.

Los productos base reutilizan sus códigos breves y las altas anteriores reciben un código derivado de su identificador interno al cargar el catálogo. El sistema resuelve las colisiones en memoria y guarda los códigos de las nuevas altas junto al producto. La relación del producto con el carrito, el stock y los pedidos históricos continúa usando su ID interno.

## Presentación del catálogo y acceso

El catálogo muestra hasta cuatro filas por página. La cuadrícula define cuántas columnas caben y el paginador usa ese mismo valor. Buscar o cambiar un filtro lleva a la primera página de los resultados filtrados. Las cuentas de prueba se pueden usar introduciendo sus credenciales en el login.

El registro valida nombre, formato y unicidad del correo, contraseña de al menos ocho caracteres con una letra y un número, y confirmación exacta. Los mensajes se muestran junto al campo que necesita corrección.

## Sucursales y categorías

**Gestión Vivero** permite crear y editar sucursales y categorías. Un cierre o mantenimiento mantiene el catálogo visible, publica un comunicado y bloquea agregar, aumentar cantidades y confirmar reservas de esa sucursal. Los productos ya agregados pueden retirarse por separado. La inactivación oculta la sucursal al público y la conserva en administración. La reapertura es manual y las fechas se introducen en hora de Bolivia.

El almacenamiento `bm_directorio_v1` guarda solo los cambios sobre las 14 sucursales iniciales y sobre las categorías originales. Los productos antiguos conservan sus identificadores de categoría. Las eliminaciones permitidas se guardan como marcas de baja, y las reasignaciones compatibles se guardan por ID de producto. Una categoría inactiva conserva los productos ya registrados. Una sucursal con productos o reservas y una categoría con productos asociados conservan su registro.

Las reservas guardan la instantánea original. El historial muestra una advertencia si una sucursal de una reserva activa entra en cierre temporal o mantenimiento. Los cambios del directorio se sincronizan entre pestañas del mismo navegador y origen. Cada navegador conserva su propio directorio.

## Ventas presenciales

En **Gestión Vivero → Registro de ventas en local**, el administrador selecciona una sucursal abierta, arma la venta y registra el método de pago. El nombre y el contacto son opcionales. Si el nombre está vacío, el comprobante queda a nombre de **Cliente presencial**. Los códigos de venta comienzan por `VTA-`.

**Historial de pedidos y ventas** distingue las reservas web de clientes y visitantes de las ventas locales. El importe vendido cuenta únicamente las ventas realizadas. El administrador puede anular una venta indicando un motivo y confirmando la restitución del stock. La venta anulada permanece en el historial con su comprobante y motivo.

El registro de venta y las existencias actualizadas se guardan en una sola escritura en el almacenamiento local de inventario. El formato anterior de stock se adapta al cargar, conservando las cantidades. Las reservas mantienen su almacenamiento y su regla de no descontar existencias. El comprobante de venta es académico y puede descargarse en TXT o imprimirse en A4.

`node tests/test_ventas.mjs` comprueba stock anterior, importes, permisos, duplicados y fallos de guardado. Con `BOTANIMARKET_CAPTURAS=1`, la suite Chromium guarda las capturas y el comprobante PDF de la etapa 7 en `docs/etapa-7/`.

## Fotografías del catálogo

Los 79 registros públicos de `data/plantas.json` apuntan a fotografías WebP locales. El inventario también carga los registros de `data/plantas-retiradas.json` para conservar sus existencias y las referencias de las operaciones. Las imágenes adjuntas por el administrador siguen guardadas con cada alta en el navegador.

La [documentación de la etapa 8](docs/etapa-8/README.md) incluye la selección definitiva, los lotes de fotografía y las capturas en escritorio y móvil.
