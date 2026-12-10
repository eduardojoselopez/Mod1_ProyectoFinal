# Registro de Modificaciones: Identidad Visual y Botánica de BotaniMarket

**Proyecto:** BotaniMarket — Catálogo Multitienda de Plantas y Viveros  
**Requisito asociado:** RF-012 (Identidad institucional de la plataforma: *Quiénes somos*, *Misión* y *Visión*) + Refinamiento de Identidad Botánica (v2)  
**Stack:** HTML5 semántico + CSS3 puro (Mobile-First) + JavaScript ES6+ nativo (`type="module"`), sin dependencias de compilación.

---

## 1. Resumen de la actualización v2 (Identidad Botánica, Tipografía, Animaciones e Iconografía)

Partiendo de la base institucional implementada en la v1, se reforzó la personalidad visual de **BotaniMarket** para alinearla completamente con el dominio botánico y de viveros locales:

1. **Tipografía editorial y orgánica:**
   - Se incorporó el par tipográfico **`Fraunces`** (serif orgánica con curvas suaves para marca, encabezados `h1`–`h3`, precios y códigos de reserva) junto con **`Plus Jakarta Sans`** (sans-serif limpia y altamente legible para interfaz, filtros, fichas y formularios), manteniendo pilas de respaldo del sistema para funcionamiento *offline*.
2. **Animaciones vectoriales SVG contextuales por evento:**
   - **Carga de catálogo (`renderCarga`):** Se reemplazó el *spinner* circular genérico por una ilustración SVG animada de una **planta creciendo desde una maceta** (tallo emergiendo con `stroke-dashoffset` y despliegue secuencial de hojas y brote superior).
   - **Confirmación de reserva (`renderComprobante`):** Al registrar exitosamente una reserva, se despliega una animación SVG de un **árbol creciendo y floreciendo** (tronco ascendente, copa frondosa por capas y destellos florales).
   - **Agregar al carrito (`agregarAlCarrito`):** Pulso de brote (`@keyframes brotePulso`) en el contador de unidades del carrito cada vez que se añade una planta.
   - **Búsqueda sin resultados (`renderVacio`):** Ilustración botánica de hojas meciéndose suavemente (`@keyframes hojaMecer`).
   - **Accesibilidad:** Todas las animaciones respetan `@media (prefers-reduced-motion: reduce)` y poseen `aria-hidden="true"`.
3. **Iconos de plantas contextuales en botones:**
   - Se incorporaron iconos SVG vectoriales (`stroke="currentColor"`, `aria-hidden="true"`) acordes a cada acción: hoja botánica (*Catálogo*, *Ver detalle*, *Seguir comprando*), brote (*Nosotros*), maceta con plántula (*Gestión Vivero*, *Registrar planta*), cesta botánica (*Carrito*), brote con `+` (*Agregar*), hoja cruzada (*Agotado*), árbol (*Reservar pedido*, *Confirmar reserva*), tijeras de poda (*Vaciar*), hoja con menos (*Quitar*) y gota de riego (*Reintentar*).
4. **Rediseño visual de la sección `NOSOTROS` (conservando el texto íntegro):**
   - Se mantuvo intacto el texto original de *Quiénes somos*, el indicador dinámico de viveros activos, *Misión* y *Visión*.
   - Se transformó su presentación visual mediante un contenedor con degradado botánico suave (`--verde-50` a `--tierra-100`), bordes orgánicos asimétricos (`border-radius: 1.25rem .45rem`), marcas de agua de follaje SVG, emblema circular en el encabezado, píldora de estado con pulso vivo para la red de viveros y tarjetas diferenciadas con iconos botánicos para **Misión** y **Visión**.

---

## 2. Detalle de archivos modificados

| Archivo | Cambios realizados |
| :--- | :--- |
| `index.html` | • Carga de Google Fonts (`Fraunces` y `Plus Jakarta Sans`) con `preconnect`.<br>• Iconos SVG botánicos en los botones/enlaces de navegación (`Catálogo`, `Nosotros`, `Gestión Vivero (Demo)`), `Carrito` y botones de administración.<br>• Rediseño visual de `<section id="nosotros">` (emblema, marca de agua foliar, píldora con pulso vivo e iconos en tarjetas de *Misión* y *Visión*) conservando el texto original sin alteraciones. |
| `css/tokens.css` | • Definición de `--fuente-display` (`Fraunces`) y actualización de `--fuente` (`Plus Jakarta Sans`).<br>• Nuevos tokens botánicos (`--verde-600`, `--verde-200`, `--tierra-700`, `--tierra-100`, `--radio-organico`). |
| `css/base.css` | • Aplicación de `--fuente-display` en `h1, h2, h3` con `font-variation-settings` y mejora de regla `@media (prefers-reduced-motion: reduce)`. |
| `css/layout.css` | • Cabecera con degradado verde bosque y estilos estructurales del contenedor orgánico `.nosotros`, `.nosotros__encabezado` y `.nosotros__grid`. |
| `css/components.css` | • Estilos de `.icono-btn` con micro-interacción en `hover`.<br>• Keyframes `@keyframes talloCrecer`, `hojaBrotarIzq`, `hojaBrotarDer`, `broteSuperior` (carga), `@keyframes arbolTronco`, `arbolCopa`, `arbolFlor` (confirmación), `@keyframes hojaMecer` (vacío) y `@keyframes brotePulso` (carrito).<br>• Clases visuales `.nosotros__decoracion`, `.nosotros__emblema`, `.nosotros__metrica`, `.nosotros__pulso`, `.nosotros__card-cab`, `.nosotros__card-icono` y `.nosotros__card-marca`. |
| `js/ui.js` | • Helper seguro `svgEl()` basado en `document.createElementNS` (cumpliendo `RNF-011` sin `innerHTML`).<br>• Función `iconoPlanta(tipo)` para inyectar iconos botánicos en botones dinámicos de tarjetas, carrito, ficha técnica, checkout y comprobante.<br>• Actualización de `renderCarga()` (planta creciendo), `renderVacio()` (hoja meciéndose) y `renderComprobante()` (árbol floreciendo). |
| `js/main.js` | • Activación de la animación `contador--brote` en `#contador-carrito` al agregar una planta al carrito. |

---

## 3. Verificación técnica y cumplimiento de requisitos

- **Integridad del contenido:** El texto de la sección `#nosotros` (*Quiénes somos*, *Misión* y *Visión*) permanece 100% fiel al original; únicamente se renovó su diseño visual.
- **Seguridad (`RNF-011`):** Todos los SVG generados desde JavaScript utilizan `document.createElementNS` y nunca `innerHTML`.
- **Accesibilidad (WCAG 2.2 AA):** Todos los iconos y animaciones llevan `aria-hidden="true"`, los botones mantienen un área táctil mínima de `44×44 px` y `prefers-reduced-motion` detiene cualquier animación.
