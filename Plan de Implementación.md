# Plan de Implementación
## Catálogo Multitienda de Plantas y Viveros

**Documento base:** `Especificación de Requisitos del Sistema2.md` (SRS v2.0)
**Stack:** HTML5 semántico + CSS3 puro (Mobile-First) + JavaScript ES6+ con módulos nativos (`type="module"`), sin dependencias ni *bundler*.
**Equipo:** 2 integrantes (Persona A / Persona B). **Despliegue:** GitHub Pages.

---

## 0. Puntos del SRS que conviene resolver antes de programar

| # | Observación | Decisión propuesta |
| :--- | :--- | :--- |
| 1 | RF-004 (modal de detalle) está en Fase v1, pero RNF-001 (incluido en el MVP) exige *focus trap* en modales y CU-02 forma parte del recorrido principal. | Implementar el modal en el MVP en versión simple (foco, `Esc`, retorno de foco). En v1 solo se enriquece el contenido. Si no hay modal en el MVP, el *focus trap* se aplica al panel del carrito y al checkout. |
| 2 | RN-008 da prioridad a los IDs base, pero no define cómo se generan los IDs locales. | Las plantas creadas en MOD-06 usan el prefijo `PLT-L-` + `Date.now()`, así nunca chocan con `PLT-###`. |
| 3 | RNF-010 dice que los datos del checkout "residen en `localStorage`" sin definir una clave. | Guardar el último comprobante en `bm_reserva_ultima_v1`, sin historial. |
| 4 | RN-003 no indica si el stock baja al reservar. | En el MVP/v1 **no** se descuenta stock (no hay servidor). El descuento real llega en la Fase v2 (según la DoD). |
| 5 | Formato del código `RES-2026-XXXX`. | `RES-<año>-<4 caracteres base36 aleatorios>`. |

---

## 1. Estructura del repositorio

```
/
├── index.html                  # SPA: catálogo, carrito (aside), checkout, comprobante
├── css/
│   ├── tokens.css              # Variables: colores (contraste ≥ 4.5:1), tipografía, espaciado
│   ├── base.css                # Reset, tipografía, :focus-visible, skip-link
│   ├── layout.css              # Grid/Flex Mobile-First, breakpoints 768 / 1024 / 1440
│   └── components.css          # Tarjeta, filtros, modal, carrito, formulario, alertas
├── js/
│   ├── main.js                 # Arranque: carga datos, inicializa módulos, conecta eventos
│   ├── api.js                  # fetch de JSON + validación del contrato (capa sustituible en v2)
│   ├── storage.js              # Lectura/escritura segura en localStorage (try/catch, cuota)
│   ├── state.js                # Estado en memoria: catálogo, viveros, filtros, carrito
│   ├── filters.js              # Normalización (RN-006) + filtrado combinado
│   ├── cart.js                 # Lógica pura del carrito: agregar, cantidades, totales, reconciliar
│   ├── checkout.js             # Validación (RN-010), código de reserva, comprobante
│   ├── ui.js                   # Render del DOM con createElement/textContent (RNF-011)
│   ├── modal.js                # Diálogo accesible: focus trap, Esc, retorno de foco
│   ├── a11y.js                 # Anuncios aria-live y utilidades de foco
│   └── admin.js                # (v1) Alta simulada de plantas, MOD-06
├── data/
│   ├── viveros.json            # 3–4 viveros (uno con activo:false para probarlo)
│   └── plantas.json            # ≥ 15 plantas, varias con stock 0 y una especie repetida
├── assets/img/                 # .webp optimizadas + plant-placeholder.svg
└── README.md                   # Arquitectura, backend futuro, bitácora de IA (RNF-008)
```

**Claves de `localStorage`:** `bm_carrito_v1`, `bm_plantas_custom_v1`, `bm_reserva_ultima_v1`.

---

## 2. Arquitectura y flujo de datos

```mermaid
flowchart LR
    JSON[(data/*.json)] -->|fetch| API[api.js<br/>valida contrato]
    LS[(localStorage)] <--> ST[storage.js]
    API --> STATE[state.js]
    ST --> STATE
    STATE --> F[filters.js] --> UI[ui.js]
    STATE --> C[cart.js] --> UI
    C --> ST
    UI --> M[modal.js]
    UI --> CO[checkout.js] --> ST
```

**Principios:**
- `cart.js`, `filters.js` y `checkout.js` son **funciones puras**: reciben datos y devuelven datos, sin tocar el DOM. Así se prueban en consola y se reutilizan en la v2.
- Solo `api.js` sabe de dónde vienen los datos. En la v2 se cambia `fetch('data/plantas.json')` por `fetch('/api/plantas')` sin tocar el resto (RNF-009).
- Solo `ui.js`, `modal.js` y `a11y.js` tocan el DOM, y **nunca** usan `innerHTML` con datos (RNF-011).
- El estado se actualiza con un patrón simple `setState → render()`: cada cambio vuelve a pintar la cuadrícula y el carrito.

---

## 3. Fase 1 — MVP (entrega principal)

Cuatro iteraciones de unos 2–3 días cada una. Cada tarea va en una rama `feature/*` con su PR.

### Iteración 1 — Base y datos
| Tarea | Requisitos | Responsable | Rama |
| :--- | :--- | :--- | :--- |
| Crear la estructura, `index.html` semántico (header, nav, main, aside, footer), skip-link y `<h1>` único | RNF-003, RNF-001 | A | `feature/estructura-html` |
| Tokens CSS, base, layout Mobile-First (360 → 1920 px) | RNF-002, RNF-004 | B | `feature/estilos-base` |
| Dataset: `viveros.json` (3–4) y `plantas.json` (≥ 15, con stock 0, especie repetida, una planta con precio inválido para probar el descarte) e imágenes .webp + placeholder SVG | Supuesto 3, RN-002 | B | `feature/dataset` |
| `api.js`: carga en paralelo con `Promise.all`, validación del contrato, descarte de precio ≤ 0, viveros inactivos y FK inexistente, cruce por `vivero_id` | RF-001, RN-001, RN-002 | A | `feature/carga-catalogo` |
| `ui.js`: render de tarjetas (imagen con `onerror` → placeholder, nombre, precio `Bs. 0.00`, stock / "Agotado", vivero) | RF-001, RN-003, ERR-05 | A | `feature/carga-catalogo` |
| Estado de carga y error con botón "Reintentar" | RF-009, ERR-01 | B | `feature/estados-ui` |

**Hecho cuando:** el catálogo se ve servido con `python -m http.server`, sin errores en consola, y al renombrar `plantas.json` aparece el error con "Reintentar".

### Iteración 2 — Búsqueda y filtros
| Tarea | Requisitos | Responsable |
| :--- | :--- | :--- |
| `filters.js`: `normalizar()` (RN-006) y `filtrar(plantas, {texto, viveroId, categoria, soloStock})` que busca en nombre común, nombre científico y vivero | RF-002, RF-003 | B |
| Controles: `<input type="search">` con `<label>`, `<select>` de vivero (se llena desde los datos), `<select>` de categoría y casilla "Solo disponibles" | RF-002, RNF-003 | A |
| *Debounce* de 200 ms en el buscador; medir con `performance.now()` (< 100 ms) | RF-003, RNF-005 | B |
| Región `aria-live="polite"` con "N plantas encontradas" | RNF-002 | A |
| Estado vacío con botón "Limpiar filtros" | RF-009, CU-01 FA-01 | A |

**Hecho cuando:** "orquidea" encuentra "Orquídea Phalaenopsis", y vivero + categoría filtran de forma combinada.

### Iteración 3 — Carrito multivivero
| Tarea | Requisitos | Responsable |
| :--- | :--- | :--- |
| `cart.js`: `agregar`, `incrementar`, `decrementar` (si llega a 0 se elimina), `eliminar`, sin duplicados y con tope de stock | RF-005, RN-003, RN-004, ERR-06 | A |
| `cart.js`: `calcularTotales(carrito, catalogo)` → líneas, subtotal por vivero y total general. Trabajar en **centavos enteros** para evitar errores de coma flotante y redondear a 2 decimales | RF-006, RN-005 | A |
| Panel del carrito (`<aside>`): bloques por vivero, controles `+`/`-` de 44×44 px con `aria-label`, `+` deshabilitado cuando cantidad = stock, contador en el header | RF-005, RNF-001 | B |
| `storage.js`: `leer(clave, valorPorDefecto)` con try/catch (ERR-02 purga la clave) y `guardar()` que captura `QuotaExceededError` (ERR-03) | RF-007, RF-010 (parte) | B |
| Persistencia de `{version, actualizado_en, items:[{planta_id, vivero_id, cantidad}]}` **sin precio** | RF-007, contrato 7.2-C | B |
| `reconciliar(carrito, catalogo)`: quitar plantas que ya no existen, ajustar al stock nuevo y avisar al usuario | RF-007, RN-009 | A |
| Anuncio aria-live: "Monstera agregada al carrito" y "Carrito vacío" | RF-009 | B |

**Hecho cuando:** pasa el caso de RF-006 (2 × 35 + 1 × 50 → 70 / 50 / 120), al recargar se restaura el carrito y, si se edita el stock en el JSON, la cantidad se ajusta.

### Iteración 4 — Checkout básico, modal y cierre del MVP
| Tarea | Requisitos | Responsable |
| :--- | :--- | :--- |
| Formulario: nombre, contacto (teléfono o correo), modalidad (radio en `<fieldset>`/`<legend>`), `novalidate` + validación propia | RF-008, RN-010 | B |
| Errores con `aria-describedby` + `aria-invalid` y foco en el primer campo con error | CU-04 FA-01 | B |
| `checkout.js`: sanitizar (`trim`, quitar caracteres de control, limitar longitud), generar el código `RES-AAAA-XXXX`, armar el comprobante, vaciar el carrito y guardar `bm_reserva_ultima_v1` | RF-008, RNF-010 | A |
| Comprobante en pantalla con desglose por vivero, renderizado solo con `textContent` | RF-008, RNF-011 | A |
| `modal.js`: diálogo con `role="dialog"`, `aria-modal`, foco inicial en el título, *focus trap*, `Esc` y retorno del foco al botón de origen (lo usan el detalle y el checkout) | RNF-001, CU-02 | A |
| Aviso de privacidad en el `<footer>` | RNF-010 | B |
| README: diagrama de arquitectura, diseño del backend v2 (endpoints + modelo ER) y 2 intervenciones de IA | RNF-008 | A + B |
| Despliegue en GitHub Pages | RNF-009 | B |

### Control de calidad del MVP (antes de cerrar la fase)
- [ ] Recorrido completo solo con teclado: skip-link → filtros → tarjeta → carrito → checkout → comprobante.
- [ ] Lighthouse: Performance ≥ 90 y Accessibility ≥ 95; axe DevTools sin errores críticos.
- [ ] W3C Validator sin errores.
- [ ] Sin scroll horizontal en 360, 768 y 1440 px.
- [ ] Contraste verificado con WebAIM.
- [ ] Prueba con NVDA o VoiceOver: anuncios de filtros y del carrito.
- [ ] Inyectar `<script>alert(1)</script>` y `<img src=x onerror=alert(1)>` en el buscador y el checkout: debe mostrarse como texto.
- [ ] Pestaña Network: ninguna petición con datos personales.
- [ ] Chrome, Firefox, Edge y Safari sin errores en consola.
- [ ] ≥ 3 commits por persona y ≥ 1 PR con revisión cruzada.

---

## 4. Fase 2 — v1 (experiencia enriquecida)

| Tarea | Requisitos | Responsable | Rama |
| :--- | :--- | :--- | :--- |
| Ficha técnica completa en el modal: nombre científico, luz, riego, pet-friendly, stock numérico, zona, teléfono y horario del vivero; botón "Agregar" deshabilitado si está agotado | RF-004, CU-02 FA-01 | B | `feature/ficha-tecnica` |
| Comprobante imprimible (`@media print`) y descargable (Blob `.txt` o `window.print()`) | RF-008 (completo) | A | `feature/comprobante` |
| Sincronización entre pestañas: `window.addEventListener('storage', …)` → releer, reconciliar y volver a pintar | RF-010, ERR-04 | A | `feature/multi-pestana` |
| Vista "Gestión Vivero (Demo)": formulario (vivero, nombre, categoría, precio > 0, stock ≥ 0, descripción) → `bm_plantas_custom_v1` | RF-011, CU-05 | B | `feature/admin-vivero` |
| Fusión del catálogo: base + local (gana el ID base) pasando por la **misma validación** que `api.js` | RN-008 | B | `feature/admin-vivero` |
| Manejo de `QuotaExceededError` en el alta: el estado se queda en memoria y se muestra un aviso | CU-05 FA-01, ERR-03 | A | `feature/admin-vivero` |

**DoD de la v1:** ERR-01 a ERR-06 reproducidos a mano sin que la app se caiga (ver la tabla de abajo) y pruebas de XSS superadas en el formulario de alta.

| Escenario | Cómo reproducirlo |
| :--- | :--- |
| ERR-01 | Renombrar `plantas.json` o meterle una coma sobrante |
| ERR-02 | En DevTools: `localStorage.setItem('bm_carrito_v1','{roto')` y recargar |
| ERR-03 | Llenar el almacenamiento con un bucle de `setItem` de cadenas grandes y luego hacer un alta |
| ERR-04 | Dos pestañas abiertas: agregar en una y revisar la otra |
| ERR-05 | Poner una `imagen_url` inexistente |
| ERR-06 | Pulsar `-` con cantidad 1 |

---

## 5. Fase 3 — v2 (Full Stack, solo diseño en este curso)

Se documenta en el README; su implementación queda fuera del alcance actual.
- **API REST:** `GET /api/viveros`, `GET /api/plantas?vivero=&categoria=&q=`, `POST /api/reservas`, `POST /api/auth/login`, `CRUD /api/viveros/:id/plantas` (rol vivero) y `PATCH /api/viveros/:id/estado` (rol admin).
- **BD PostgreSQL:** `viveros`, `plantas`, `usuarios(rol)`, `reservas`, `reserva_items`. El stock se descuenta dentro de una transacción con `SELECT … FOR UPDATE`.
- **Migración:** solo cambia `api.js`, y el carrito sigue guardando solo IDs y cantidades.

---

## 6. Flujo de trabajo en Git

1. `main` protegida: solo se integra por PR con 1 aprobación del compañero.
2. Ramas `feature/<nombre>` cortas (1–3 días), una por fila de las tablas.
3. Commits descriptivos en español con prefijo: `feat:`, `fix:`, `style:`, `docs:`, `refactor:`.
4. Cada PR enlaza los RF/RNF que cubre y adjunta una captura o GIF.
5. Una etiqueta por fase: `v0.1-mvp` y `v1.0`.

---

## 7. Cronograma orientativo

| Semana | Iteración | Hito |
| :--- | :--- | :--- |
| 1 | It. 1 + It. 2 | Catálogo con filtros visible en GitHub Pages |
| 2 | It. 3 + It. 4 | **MVP completo** y control de calidad aprobado → `v0.1-mvp` |
| 3 | Fase 2 | Modal enriquecido, multi-pestaña y alta simulada → `v1.0` |
| 3 (final) | Cierre | README final, bitácora de IA y revisión de KPIs (sección 8.2 del SRS) |

---

## 8. Riesgos

| Riesgo | Mitigación |
| :--- | :--- |
| `fetch` falla al abrir con `file://` | Documentar en el README cómo levantar un servidor local; usar Live Server |
| Errores de coma flotante en los totales | Calcular en centavos enteros |
| Uso accidental de `innerHTML` | Buscar `innerHTML` en cada PR (`git grep innerHTML`) |
| Imágenes pesadas que bajan el puntaje de Lighthouse | WebP < 80 KB, `loading="lazy"`, `width`/`height` explícitos |
| Aportes desbalanceados en Git | Repartir las tareas A/B de forma alterna en cada iteración |
