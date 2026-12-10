# BotaniMarket — Catálogo multitienda

Proyecto académico de Fundamentos del Desarrollo Web Full Stack con Inteligencia Artificial. Avance individual: inicio de sesión e historial administrativo de pedidos.

## Problema y usuario

Los clientes de viveros necesitan consultar plantas de varios proveedores sin recorrer catálogos separados. La aplicación permite explorar, filtrar, armar un carrito y simular una reserva. El acceso de cliente es opcional; la gestión de viveros de demostración requiere el perfil administrador.

## Ejecutar

1. Descomprimir el ZIP y abrir la carpeta que contiene `index.html` en Visual Studio Code.
2. Con la extensión Live Server, abrir `index.html` mediante **Open with Live Server**. Alternativamente, desde la raíz ejecutar `python -m http.server 8000` y abrir `http://localhost:8000`.
3. Pulsar **Iniciar sesión**, seleccionar un perfil de prueba y pulsar el botón de envío. No abrir el HTML directamente con `file://`: usa módulos ES y fetch de JSON.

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
  O --> LS[localStorage: pedidos, carrito, plantas locales]
```

El acceso no necesita conexión a un proveedor externo. `sessionStorage` conserva una sesión por pestaña durante un máximo de ocho horas, incluso al recargar; no guarda contraseñas. El carrito se mantiene en `localStorage` y se comparte dentro del mismo navegador/origen, no es específico de cada cuenta. Cerrar sesión no borra el carrito. Si el almacenamiento falla, el login puede funcionar en memoria hasta recargar.

En una aplicación real el backend verificaría las credenciales mediante hashes robustos y sal, establecería sesiones seguras con cookies HttpOnly/Secure/SameSite, validaría permisos por usuario y vivero en cada petición, controlaría stock y persistiría pedidos y usuarios en una base de datos. Esta versión **no protege datos ni valida permisos del lado servidor**: las credenciales y las reglas pueden inspeccionarse o modificarse en el navegador. No se incluye registro de cuentas reales ni recuperación de contraseñas.

## Historial y reservas (demo)

Inicia sesión con cualquiera de las tres cuentas nuevas. Agrega plantas y pulsa Reservar pedido. Los campos de nombre y contacto se autocompletan y son editables; el historial conserva por separado la cuenta que hizo la reserva. El envío suma Bs. 15 una sola vez por reserva; el retiro no tiene recargo. La reserva se guarda antes de vaciar el carrito.

Cierra sesión, entra como administrador y selecciona Historial de pedidos. Verás el cliente al lado del código, la fecha y hora boliviana, las sucursales, modalidad, importe y estado. El código abre el detalle. Cancelar exige motivo y conserva el registro original con fecha, hora y administrador. Una reserva multivivero es un pedido con sus sucursales desglosadas; se cancela íntegramente. No se descuenta ni repone inventario y no hay pagos reales. No se implementó historial del cliente.

La última reserva del formato anterior se migra si sigue disponible en el mismo origen del navegador. Las reservas ya sobrescritas no se pueden recuperar. Usa el mismo navegador, perfil y dirección (incluido puerto) para todas las pruebas. No se comparten datos entre dispositivos ni hay protección real ante manipulación de almacenamiento o escrituras simultáneas desde varias pestañas.

## Avance y pruebas

- [Detalle del aporte, verificación y propuesta de commits](docs/AVANCE_LOGIN.md).
- [Avance 2: historial y cuentas](docs/AVANCE_PEDIDOS.md).
- `node --experimental-default-type=module tests/test_orders.mjs` (Node 22+): lógica de historial, cancelación, filtros, envío y fallos de escritura.
- `node tests/test_auth.mjs`: pruebas unitarias con un DOM simulado (Node 18+).
- `python -m pip install playwright`, `python -m playwright install chromium`, luego `python tests/test_login.py`: pruebas en navegador. La ejecución de navegador quedó bloqueada en el entorno de elaboración; repetir en un equipo local. Para guardar capturas, establecer la variable de entorno `CAPTURAS=1` antes de ejecutar.

## Pendientes del equipo

Este avance no reemplaza el proyecto completo: se conservan las funcionalidades y el conjunto de datos originales. La portada/identidad general, el mapa de disponibilidad y la ampliación a 14 tiendas ficticias de Cochabamba con plantas, macetas e insumos quedan pendientes. También quedan pendientes el formulario de registro, las imágenes de plantas y la carga de fotografías por el administrador, las comprobaciones integrales del flujo de reserva en navegador, la revisión cruzada y el registro de IA final del equipo.
