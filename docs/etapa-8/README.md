# BotaniMarket · Etapa 8

El catálogo público base reúne 79 productos de las 14 sucursales. Cada sucursal tiene entre cuatro y siete registros, al menos cuatro con stock inicial y una combinación propia de productos. La selección prioriza la especialidad de cada sucursal, la variedad visual y la disponibilidad.

- [Catálogo definitivo](catalogo-definitivo.csv) con ID, código, sucursal, categoría, precio, stock y ruta de imagen.
- [Lotes de fotografía](lotes.csv) con el orden de los cuadrantes y los registros que usan cada recorte.
- [WebP del catálogo](../../assets/img/productos/).
- Capturas del catálogo en [escritorio](catalogo-escritorio.png) y [móvil](catalogo-movil.png), y de la [ficha móvil](detalle-movil.png).

Los archivos `catalogo-para-verificar.csv` y `lotes-provisionales.csv` documentan la planificación inicial.

| Categoría | Productos |
| --- | ---: |
| Interior | 9 |
| Exterior | 12 |
| Suculentas | 8 |
| Aromáticas | 5 |
| Frutales | 7 |
| Adornos | 8 |
| Macetas | 12 |
| Herramientas | 6 |
| Fertilizantes | 7 |
| Sustratos | 5 |
| **Total** | **79** |

Se conservaron los seis fertilizantes originales. El séptimo es el fertilizante líquido para suculentas de Aiquile, marcado como producto de demostración con el código `FERT-DEMO-01`. La Monstera de América y Cala Cala comparte una foto de un ejemplar joven. Los dos registros de lavanda de Cliza comparten una foto de una presentación en maceta de 14 cm. Cada registro conserva su ID, precio, sucursal y stock.

## Integración

`data/plantas.json` enlaza a los recortes locales mediante `imagen_url`. Las tarjetas y fichas usan el nombre como texto alternativo, carga diferida y una presentación cuadrada para mostrar el producto completo. Las imágenes incorporadas por el administrador siguen vinculadas al alta local que las contiene.

Los 34 productos retirados de la exhibición pública se conservan en `data/plantas-retiradas.json` con sus datos e identificadores. Gestión Vivero los identifica en inventario y puede seguir usando sus existencias. El carrito previo y la restitución de stock de una venta histórica conservan las referencias originales. Las reservas, ventas y altas locales conservan sus datos.

### Archivos modificados

- `data/plantas.json`, `data/plantas-retiradas.json` y `assets/img/productos/` contienen los datos y las fotos.
- `js/api.js`, `js/main.js` y `js/admin.js` cargan ambas fuentes, filtran la exhibición pública e identifican los productos retirados en inventario.
- `js/ui.js` y `css/components.css` presentan las fotografías y distinguen el fertilizante de demostración.
- `tests/test_multitienda_browser.mjs` verifica las imágenes, la selección y la restitución de stock de una venta histórica. `README.md` describe el catálogo actualizado.

## Dirección fotográfica

El lote piloto se recortó y revisó antes de iniciar la producción. La herramienta entregó 20 composiciones de 1254 × 1254 px. Se programó el recorte de cuadrantes de 627 × 627 px y se exportaron 77 WebP de 800 × 800 px. La biblioteca pesa 3,88 MB en total y los archivos van de 6,6 a 102,9 kB. En [lotes.csv](lotes.csv), las posiciones siguen el orden arriba izquierda, arriba derecha, abajo izquierda y abajo derecha. El último lote contiene un producto. Las otras tres posiciones están vacías.

Instrucción común para los lotes 2 a 20. La columna **Dirección visual** reúne la instrucción específica de cada cuadrante.

> Create one square high-resolution master for BotaniMarket commercial photography. A strict contact sheet divided by the invisible exact 50% axes into four equal independent squares. Neutral seamless uniform warm ivory studio sweep #f5f2eb across all quadrants, softly diffused light from upper left, refined true-to-life colors, subtle contact shadows, modern premium online nursery aesthetic, photoreal detail and natural textures, front three-quarter view with slight elevation where needed. Center each entire assigned product in its own square with at least 12% space on every side including shadow, never cropped by or straddling a quadrant axis. Equal visual scale. No visible grid lines, gaps, seams, graphics, lettering, logos, labels with print, watermarks, floating items, scenery or extraneous items. Single photo composition at the highest square resolution available, target 2048×2048. Exact positional assignments:

El lote 1 usó esta instrucción.

> Generate one high-resolution square master image for BotaniMarket studio e-commerce catalog. Exact four equal square quadrants in a strict 2x2 contact sheet, each a separate commercial botanical product photograph on the SAME uniform warm off-white matte seamless studio sweep (#f5f2eb), diffused natural soft light from upper left, subtle contact shadows, realistic fine textures, neutral color grading. Each complete product (leaves and pot) isolated centered at exact quadrant center, fills at most 70% of quadrant width or height, with generous untouched margins and no contact or crossing at either center axis. No visible edges, guides, borders, props, branding, lettering, numbers or watermarks. Camera angle front three-quarter, even exposure. TOP LEFT: juvenile Monstera deliciosa with large shiny split and fenestrated green leaves, in a single plain 20cm warm ivory round cylinder pot. TOP RIGHT: flowering white Phalaenopsis orchid in a simple pale ceramic nursery sleeve, broad flat basal leaves, arching flower stems. BOTTOM LEFT: pothos (Epipremnum aureum) in a pale oatmeal nursery pot, heart-shaped marbled gold-green leaves with short trailing vines tucked within the crop. BOTTOM RIGHT: Boston fern in a low simple neutral taupe planter, radiating fine arching green fronds. Make real photos, never illustrations, exact 2048×2048 or largest available square. Every quadrant will be cropped separately, so keep everything strictly within its own square.

## Pruebas ejecutadas

Pasaron `tests/test_auth.mjs`, `tests/test_orders.mjs`, `tests/test_ventas.mjs` y `tests/test_multitienda_browser.mjs` con Node y Chrome. Chromium decodificó los 77 WebP, comprobó su tamaño, las fichas, el texto alternativo, la carga diferida y la persistencia al recargar. La regresión también comprobó la imagen de un alta local, reservas, historial, ventas y la restitución de stock de una venta histórica de un producto retirado.

Se verificó la impresión A4 de reservas de una, dos y catorce sucursales. El último caso incluyó los 76 productos con stock inicial y ocupó cinco páginas.

