# Especificación de Requisitos del Sistema (SRS)
## Plataforma Web: Catálogo Multitienda de Plantas y Viveros

---

## 1. Resumen ejecutivo

La **Aplicación Web de Catálogo Multitienda de Plantas y Viveros** es una plataforma interactiva de comercio electrónico y exhibición botánica diseñada para centralizar la oferta de múltiples viveros independientes en un único punto de acceso digital. A través de una interfaz web adaptable (*responsive*) desarrollada con tecnologías estándar del navegador (HTML5 semántico, CSS3 y JavaScript ES6+), los usuarios pueden descubrir plantas de distintos proveedores, filtrarlas por tienda o características y gestionar una selección de compra o cotización con cálculo automático de totales.

El objetivo principal del sistema es resolver la fragmentación en la búsqueda y comparación de especies vegetales entre distintos viveros locales, entregando al cliente un flujo continuo y accesible de principio a fin: desde la consulta del catálogo consolidado hasta la estimación de su pedido persistido localmente en el navegador. El valor agregado radica en unificar catálogos heterogéneos bajo una experiencia de usuario consistente, accesible por teclado y respaldada por una arquitectura limpia preparada para escalar hacia un entorno cliente-servidor real.

---

## 2. Actores del sistema

Dado el alcance técnico basado en almacenamiento local (`JSON` y `localStorage`) con proyección a una arquitectura cliente-servidor completa, se distingue entre el actor operativo en el Producto Mínimo Viable (MVP) y los actores administrativos proyectados para la fase *Full Stack*:

| ID | Actor | Descripción | Permisos principales (Alcance MVP vs. Proyectado) |
| :--- | :--- | :--- | :--- |
| **ACT-01** | **Cliente / Visitante** *(Actor Principal MVP)* | Usuario final que accede a la plataforma desde dispositivos móviles o de escritorio para explorar y adquirir plantas de distintos viveros. | **En MVP:** Consultar catálogo global y por vivero, aplicar filtros y búsqueda, ver detalle de planta, agregar/editar/eliminar ítems en el carrito, visualizar subtotales por tienda y total general. |
| **ACT-02** | **Administrador de Vivero** *(Modelado en JSON / Fase Backend)* | Representante o propietario de un vivero afiliado que oferta su inventario dentro de la plataforma. | **En MVP:** Sus datos y catálogo se cargan mediante archivos estructurados (`viveros.json` y `plantas.json`).<br>**Con Backend:** Gestionar perfil de su vivero, publicar/editar plantas, actualizar precios y controlar stock. |
| **ACT-03** | **Administrador General** *(Documentado en Arquitectura)* | Gestor central encargado de la gobernanza y operatividad global de la plataforma multitienda. | **En MVP:** No requiere interfaz activa.<br>**Con Backend:** Aprobar o dar de baja viveros, moderar categorías globales y supervisar métricas de la plataforma. |

---

## 3. Módulos funcionales

1. **MOD-01 — Catálogo Multitienda y Exploración:** Renderizado dinámico de tarjetas de plantas cargadas desde fuentes JSON, mostrando la identificación del vivero propietario, precio, disponibilidad y atributos botánicos clave.
2. **MOD-02 — Búsqueda y Filtrado Inteligente:** Motor de filtrado en tiempo real ejecutado en el cliente por texto libre (nombre común o científico), vivero/tienda, categoría (interior, exterior, suculentas, etc.) y disponibilidad.
3. **MOD-03 — Vista Detallada de Producto y Vivero:** Modal o vista dedicada con especificaciones de cuidado de la planta (luz, riego, nivel de dificultad) e información de contacto y ubicación del vivero que la comercializa.
4. **MOD-04 — Carrito de Compras / Cotizador Multivivero:** Gestión interactiva del pedido con ajuste de cantidades, validación de stock disponible, desglose de subtotales por vivero, cálculo de total general y persistencia automática en `localStorage`.
5. **MOD-05 — Simulación de Checkout / Reserva de Pedido:** Formulario accesible con validaciones en tiempo real para confirmar datos del cliente y generar un resumen o comprobante final del pedido.
6. **MOD-06 — Gestión de Viveros (Simulación Admin - Opcional):** Módulo ligero para registrar o editar plantas temporalmente en memoria local (`localStorage`) con fines demostrativos sin requerir servidor.

---

## 4. Requisitos Funcionales (RF)

### RF-001: Carga dinámica del catálogo multitienda
* **Descripción:** El sistema debe leer de forma asíncrona los datos de plantas y viveros desde una fuente JSON local y renderizar las tarjetas de producto en la interfaz sin recargar la página.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Alta *(Es la base estructural sobre la que opera toda la aplicación)*.
* **Reglas de negocio asociadas:** RN-001, RN-002.

### RF-002: Filtrado por vivero y atributos de planta
* **Descripción:** El usuario debe poder filtrar el catálogo general seleccionando uno o varios viveros específicos, categorías botánicas o estado de disponibilidad en stock.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Alta *(Define la naturaleza multitienda del catálogo y facilita la comparación entre proveedores)*.
* **Reglas de negocio asociadas:** RN-001, RN-006.

### RF-003: Búsqueda predictiva por nombre de planta o vivero
* **Descripción:** El sistema debe proporcionar un campo de búsqueda con etiqueta accesible (`<label>`) que filtre dinámicamente los resultados visibles conforme el usuario escribe.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Alta *(Requisito fundamental de interactividad dinámica en el cliente)*.
* **Reglas de negocio asociadas:** RN-006.

### RF-004: Visualización de ficha técnica y datos del vivero
* **Descripción:** Al seleccionar una planta, el sistema debe desplegar su detalle completo (descripción, requerimientos de riego y luz, precio unitario, stock disponible y datos del vivero vendedor).
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Media *(Enriquece la toma de decisión del usuario antes de añadir un producto al carrito)*.
* **Reglas de negocio asociadas:** RN-001, RN-003.

### RF-005: Gestión de carrito de compras / cotización multivivero
* **Descripción:** El usuario debe poder agregar plantas al carrito, incrementar o decrementar cantidades y eliminar ítems, visualizando de forma clara a qué vivero pertenece cada producto seleccionado.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Alta *(Componente central del flujo principal de usuario de principio a fin)*.
* **Reglas de negocio asociadas:** RN-003, RN-004.

### RF-006: Cálculo automático de subtotales y total del pedido
* **Descripción:** El sistema debe calcular y actualizar en tiempo real el subtotal por ítem, el subtotal agrupado por vivero (cuando corresponda) y el monto total general del carrito.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Alta *(Indispensable para el cierre del flujo de compra/cotización)*.
* **Reglas de negocio asociadas:** RN-004, RN-005.

### RF-007: Persistencia local del estado del carrito
* **Descripción:** El sistema debe almacenar automáticamente el contenido del carrito en `localStorage` ante cada modificación y restaurarlo íntegro si el usuario recarga o cierra la pestaña del navegador.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Alta *(Garantiza la continuidad de la sesión del usuario sin backend activo)*.
* **Reglas de negocio asociadas:** RN-004.

### RF-008: Formulario de confirmación / reserva de pedido
* **Descripción:** El usuario debe poder completar un formulario semántico (nombre completo, teléfono/correo, modalidad de retiro en vivero o envío) con validación de campos y generación de un resumen de confirmación.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Media *(Cierra el recorrido del usuario entregando retroalimentación de finalización)*.
* **Reglas de negocio asociadas:** RN-005, RN-007.

### RF-009: Retroalimentación de estados de interfaz (vacío, error, confirmación)
* **Descripción:** El sistema debe mostrar mensajes explícitos y comprensibles cuando una búsqueda no arroje resultados, cuando ocurra un error al cargar los datos JSON o cuando se agregue o confirme un pedido.
* **Actor:** ACT-01 (Cliente / Visitante)
* **Prioridad:** Alta *(Crítico para la usabilidad, accesibilidad y prevención de errores de usuario)*.
* **Reglas de negocio asociadas:** RN-006.

---

## 5. Requisitos No Funcionales (RNF)

| Categoría | ID | Especificación del Requisito |
| :--- | :--- | :--- |
| **Usabilidad y Accesibilidad** | **RNF-001** | Todo el flujo principal (navegar, filtrar, abrir detalle, agregar al carrito y confirmar) debe ser 100 % operable mediante teclado (`Tab`, `Enter`, `Esc`), manteniendo un indicador de foco (`:focus-visible`) claramente perceptible. |
| **Usabilidad y Accesibilidad** | **RNF-002** | La interfaz debe respetar una relación de contraste legible (mínimo WCAG AA $4.5:1$ para texto normal) y contar con mensajes claros de confirmación, error y ausencia de resultados. |
| **Estándares Web (HTML5)** | **RNF-003** | La estructura del documento debe emplear etiquetas semánticas HTML5 (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`), jerarquía lógica de encabezados (`<h1>` a `<h3>`) y elementos `<label>` vinculados mediante `for`/`id` a cada control de formulario. |
| **Diseño Visual y Responsive** | **RNF-004** | El diseño CSS3 debe adaptarse fluidamente a resoluciones móviles (desde $360\text{ px}$) y de escritorio (hasta $1440\text{ px}$ o superior), conservando coherencia en paleta cromática, tipografía, espaciados y estados visuales de botones (`hover`, `active`, `disabled`). |
| **Rendimiento** | **RNF-005** | La carga inicial de la interfaz y el renderizado del catálogo JSON deben completarse en menos de $1.5\text{ segundos}$ en conexiones estándar, y el filtrado en memoria debe responder en menos de $100\text{ ms}$. |
| **Compatibilidad** | **RNF-006** | La aplicación debe funcionar sin errores en consola en las versiones recientes de Google Chrome, Mozilla Firefox, Microsoft Edge y Safari (móvil y escritorio). |
| **Mantenibilidad y Proceso** | **RNF-007** | El código fuente debe alojarse en un repositorio compartido de GitHub con al menos $3$ commits verificables y descriptivos por cada integrante del equipo, uso de ramas por funcionalidad y al menos un *Pull Request* con revisión cruzada. |
| **Documentación y Trazabilidad** | **RNF-008** | El archivo `README.md` debe incluir un diagrama de arquitectura (flujo navegador-datos-almacenamiento), la explicación de las responsabilidades que asumiría un backend real y el registro documentado de al menos $2$ intervenciones de IA en distintas etapas del proyecto. |
| **Disponibilidad y Escalabilidad** | **RNF-009** | Al ser una aplicación estática en el cliente, debe ser desplegable en servicios de alojamiento estático (GitHub Pages / Vercel) con disponibilidad continua y estructura de datos JSON normalizada para migrar a una API REST sin reescribir la capa de vista. |
| **Legal y Privacidad** | **RNF-010** | Los datos ingresados en formularios de reserva o almacenados en `localStorage` permanecerán exclusivamente en el dispositivo del usuario sin transmisión a terceros, informando de ello en el pie de página. |

---

## 6. Reglas de negocio

* **RN-001 (Propiedad exclusiva de catálogo):** Cada registro de planta debe estar asociado obligatoriamente a un único `vivero_id` válido. Dos viveros distintos pueden ofrecer la misma especie botánica con precios, fotografías y niveles de stock independientes.
* **RN-002 (Integridad de precios):** Todo producto visible en el catálogo debe tener un precio numérico estrictamente mayor a cero ($\text{precio} > 0$); los productos sin precio válido no se renderizan para compra.
* **RN-003 (Control de stock local):** El usuario no puede agregar al carrito una cantidad superior al atributo `stock` declarado para esa planta en el catálogo del vivero correspondiente. Si $\text{stock} = 0$, el botón de compra debe mostrarse deshabilitado con la etiqueta *"Agotado"*.
* **RN-004 (Unicidad en el carrito):** Si el usuario agrega una planta que ya existe en el carrito (mismo `planta_id` y `vivero_id`), el sistema no debe duplicar la fila, sino incrementar su cantidad hasta el límite máximo definido por `stock`.
* **RN-005 (Cálculo de totales):** El total del pedido equivale estrictamente a la sumatoria de $\sum (\text{precio\_unitario} \times \text{cantidad})$ de todos los ítems activos en el carrito.
* **RN-006 (Búsqueda insensible a mayúsculas y tildes):** El motor de búsqueda debe normalizar cadenas de texto (ignorando mayúsculas, minúsculas y signos diacríticos) para evitar falsos negativos cuando el usuario busque especies comunes.
* **RN-007 (Modalidad de cierre del pedido):** El flujo principal opera bajo la modalidad de carrito de compras con cálculo de total y formulario de confirmación/reserva de pedido por vivero.

---

## 7. Supuestos y restricciones del proyecto

### Supuestos asumidos
1. **Alcance sin servidor activo:** El proyecto se desarrollará como una aplicación *frontend* autónoma alimentada por archivos `.json` locales y persistencia en `localStorage`, documentando la arquitectura *backend* (autenticación de viveros y base de datos compartida) en el `README.md`.
2. **Moneda única:** Todos los viveros registrados operan bajo una misma moneda local para permitir la suma directa del total del carrito sin conversión cambiaria.
3. **Dataset inicial realista:** Se dispondrá de un conjunto de datos inicial estructurado (entre 12 y 20 plantas distribuidas en 3 o 4 viveros) para demostrar adecuadamente los filtros multitienda.

### Restricciones técnicas y metodológicas
1. **Equipo de desarrollo en parejas:** El desarrollo, historial de Git (mínimo $3$ commits por integrante) y sustentación deben distribuirse equitativamente entre ambos miembros del equipo.
2. **Flujo de trabajo profesional en Git:** Es obligatorio trabajar mediante ramas por funcionalidad (*feature branches*) y realizar al menos una revisión cruzada mediante *Pull Request* antes de integrar cambios a la rama principal.
3. **Trazabilidad de asistencia por IA:** Se deben documentar formalmente $2$ intervenciones de Inteligencia Artificial en etapas distintas del proyecto, detallando: *prompt utilizado, propuesta obtenida, decisión tomada por el equipo y método de verificación*.

---

## 8. Dudas / puntos por aclarar

Antes de iniciar la fase de codificación, el equipo debe definir los siguientes aspectos operativos:

1. **Modalidad de cierre del pedido:** En el carrito multivivero, ¿el usuario simulará una **compra directa con total a pagar**, una **solicitud de cotización** o una **reserva para retiro en vivero**?
2. **Agrupación visual en el carrito:** Si un cliente agrega plantas de distintos viveros en una misma sesión, ¿se mostrará un **listado único con total general** o se agruparán visualmente los ítems con **subtotales separados por cada vivero**?
3. **Simulación de panel de vivero (RF opcional):** ¿Se incluirá una vista sencilla (*"Registrar planta en vivero"*) que permita añadir productos temporalmente en `localStorage` para enriquecer la demostración, o el catálogo será estrictamente de solo lectura desde los archivos `.json`?
4. **Stack tecnológico de estilos:** ¿La interfaz se maquetará con **CSS3 puro** (variables CSS, Flexbox y Grid) o se integrará un framework utilitario como Tailwind CSS?

---

## 9. Propuesta de alcance por fases (MVP → v1 → v2)

Planificación incremental diseñada para asegurar una entrega funcional sólida en el corto plazo y una ruta clara de escalabilidad hacia producción:

| Fase | Objetivo de la fase | Requisitos incluidos | Entregables clave |
| :--- | :--- | :--- | :--- |
| **Fase 1: MVP** *(Entrega Principal)* | Garantizar que el flujo principal funcione de principio a fin en el cliente cumpliendo todos los criterios de arquitectura, accesibilidad y control de versiones. | **RF-001, RF-002, RF-003, RF-005, RF-006, RF-007, RF-009**.<br>Todos los **RNF-001 a RNF-010**. | • Maquetación HTML5 semántica + CSS3 *responsive*.<br>• Archivos `data/viveros.json` y `data/plantas.json`.<br>• Catálogo, búsqueda, filtro por vivero y carrito persistido en `localStorage`.<br>• `README.md` con diagrama de arquitectura y bitácora de 2 usos de IA.<br>• Repositorio GitHub con ramas, PR y $\ge 6$ commits (3 por integrante). |
| **Fase 2: v1** *(Mejora de Experiencia y Simulación de Viveros)* | Enriquecer la ficha botánica, optimizar la visualización multivivero del carrito y permitir pruebas dinámicas de carga de inventario en el cliente. | **RF-004, RF-008** + Módulo **MOD-06** (alta temporal de plantas en `localStorage` por vivero). | • Modal de ficha técnica botánica (luz, riego, toxicidad para mascotas).<br>• Agrupación visual del carrito con subtotales por vivero.<br>• Formulario de checkout/reserva con resumen imprimible o descargable. |
| **Fase 3: v2** *(Arquitectura Full Stack Real — Producción)* | Implementar el *backend* documentado en el `README.md` para habilitar los 3 actores reales con autenticación y base de datos compartida. | Gestión real de **ACT-02 (Admin Vivero)** y **ACT-03 (Admin General)** con persistencia en servidor. | • API REST (Node.js/Express o Python/FastAPI) + Base de datos relacional.<br>• Sistema de autenticación y autorización por roles (JWT).<br>• Panel CRUD real para que cada vivero administre su inventario y stock.<br>• Integración con pasarela de pagos o envío directo de pedidos por WhatsApp Business API. |