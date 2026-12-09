# BotaniMarket · Catálogo multitienda de plantas y viveros

Aplicación web *frontend* (HTML5 + CSS3 Mobile-First + JavaScript ES6+ con módulos nativos, sin dependencias) que reúne la oferta de varios viveros, permite buscar y filtrar, y armar una **reserva multivivero** con subtotales por tienda. Basada en `Especificación de Requisitos del Sistema2.md` y `Plan de Implementación.md`.

## Ejecutar en local

`fetch` no funciona con `file://`; sirve la carpeta con cualquier servidor estático:

```bash
python -m http.server 8000      # y abre http://localhost:8000
```
(o la extensión *Live Server* de VS Code). Para GitHub Pages basta con publicar la rama `main`.

## Estructura

| Carpeta | Contenido |
| :--- | :--- |
| `css/` | `tokens`, `base`, `layout` (360 → 768 → 1024 → 1440 px), `components` |
| `js/api.js` | Único módulo que conoce el origen de los datos; valida el contrato (RN-001, RN-002) y fusiona catálogo base + local (RN-008) |
| `js/cart.js`, `filters.js`, `checkout.js` | Funciones puras (sin DOM). Importes en **centavos enteros** |
| `js/ui.js`, `modal.js`, `a11y.js` | Único código que toca el DOM; solo `createElement`/`textContent` (sin `innerHTML`) |
| `js/storage.js` | `localStorage` seguro (ERR-02, ERR-03) |
| `js/admin.js` | Alta simulada de plantas (MOD-06) |
| `data/` | `viveros.json`, `plantas.json` (incluye registros inválidos a propósito para probar el descarte) |

Claves de `localStorage`: `bm_carrito_v1`, `bm_plantas_custom_v1`, `bm_reserva_ultima_v1`.

## Decisiones del plan

- Las plantas locales usan el ID `PLT-L-<timestamp>`; si chocara con uno base, gana el base.
- No se descuenta stock al reservar (no hay servidor); eso llega con la v2.
- Código de reserva: `RES-<año>-<4 caracteres base36>`.
- El carrito guarda solo `planta_id`, `vivero_id` y `cantidad`; los precios se leen siempre del catálogo vigente.

## Datos de prueba

`plantas.json` contiene a propósito: stock 0 (PLT-005, PLT-009), una especie repetida en dos viveros (Monstera, Lavanda), un precio 0 (PLT-018), un vivero inexistente (PLT-019), un vivero inactivo (VIV-004) y una imagen rota (PLT-014, ERR-05).

## Reproducir los escenarios de error

| ID | Cómo |
| :--- | :--- |
| ERR-01 | Renombrar `data/plantas.json` y recargar → mensaje con «Reintentar» |
| ERR-02 | `localStorage.setItem('bm_carrito_v1','{roto')` y recargar |
| ERR-03 | Llenar `localStorage` con cadenas grandes y registrar una planta en «Gestión Vivero» |
| ERR-04 | Dos pestañas: agregar en una y mirar la otra |
| ERR-05 | PLT-014 ya tiene una `imagen_url` inexistente |
| ERR-06 | Pulsar `−` con cantidad 1 |

## Backend previsto (v2, solo diseño)

- **API REST:** `GET /api/viveros`, `GET /api/plantas?vivero=&categoria=&q=`, `POST /api/reservas`, `POST /api/auth/login`, `CRUD /api/viveros/:id/plantas`, `PATCH /api/viveros/:id/estado`.
- **PostgreSQL:** `viveros`, `plantas`, `usuarios(rol)`, `reservas`, `reserva_items`; el stock se descuenta en transacción con `SELECT … FOR UPDATE`.
- **Migración:** solo cambia `js/api.js`.

## Bitácora de uso de IA (RNF-008)

> Pendiente: documentar aquí 2 intervenciones completas (prompt, resultado, qué se verificó y qué se corrigió).

## Pendiente de verificar a mano

No se pudo ejecutar el navegador durante la construcción, así que falta correr el control de calidad del plan: recorrido con teclado, Lighthouse/axe, validador W3C, pruebas XSS y las 3 anchuras (360/768/1440).
