# Especificación de Requisitos del Sistema (SRS)
## Plataforma Web: Catálogo Multitienda de Plantas y Viveros

**Estándar de referencia:** ISO/IEC/IEEE 29148 / IEEE 830  
**Versión del documento:** 2.0 (Auditada y Enriquecida)  
**Fecha:** Diciembre 2026  

---

## Tabla de Contenidos
1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Actores del sistema](#2-actores-del-sistema)
3. [Módulos funcionales](#3-módulos-funcionales)
4. [Casos de uso principales](#4-casos-de-uso-principales)
5. [Requisitos Funcionales (RF)](#5-requisitos-funcionales-rf)
6. [Requisitos No Funcionales (RNF)](#6-requisitos-no-funcionales-rnf)
7. [Reglas de negocio y Requisitos de Datos](#7-reglas-de-negocio-y-requisitos-de-datos)
8. [Escenarios de Error, Borde y Métricas de Éxito (KPIs)](#8-escenarios-de-error-borde-y-métricas-de-éxito-kpis)
9. [Matriz de Trazabilidad](#9-matriz-de-trazabilidad)
10. [Supuestos, Restricciones y Decisiones Arquitectónicas](#10-supuestos-restricciones-y-decisiones-arquitectónicas)
11. [Propuesta de Alcance por Fases y Definition of Done (DoD)](#11-propuesta-de-alcance-por-fases-y-definition-of-done-dod)

---

## 1. Resumen ejecutivo

### 1.1 Descripción del sistema
La **Aplicación Web de Catálogo Multitienda de Plantas y Viveros** es una plataforma interactiva de comercio electrónico y exhibición botánica diseñada para centralizar la oferta comercial de múltiples viveros independientes en un único entorno digital. Construida bajo una arquitectura *frontend* desacoplada mediante estándares web abiertos (HTML5 semántico, CSS3 *Mobile-First* y JavaScript ES6+ modular), la aplicación permite a los usuarios explorar especies vegetales de distintos proveedores, aplicar filtros multicriterio en tiempo real, consultar fichas técnicas de cuidado y gestionar una reserva de compra multivivero con cálculo automático de subtotales por tienda y total consolidado.

### 1.2 Objetivo principal y propuesta de valor
El objetivo principal del sistema es eliminar la fragmentación informativa que enfrentan los compradores al buscar plantas ornamentales, medicinales o de interior entre distintos viveros locales, proporcionando un flujo continuo, accesible y verificable de principio a fin: desde el descubrimiento en el catálogo hasta la generación del resumen de reserva persistido en el navegador (`localStorage`). Su valor diferencial reside en unificar inventarios heterogéneos bajo una interfaz inclusiva (cumplimiento WCAG 2.2 nivel AA) y respaldada por un modelo de datos normalizado listo para escalar hacia una arquitectura *Full Stack* cliente-servidor.

### 1.3 Glosario de términos
* **Catálogo Multitienda:** Interfaz unificada que exhibe productos pertenecientes a dos o más entidades comerciales (viveros) distintas, identificando explícitamente la procedencia de cada ítem.
* **Vivero:** Establecimiento comercial proveedor que oferta plantas e insumos botánicos dentro de la plataforma.
* **Reserva de Pedido (Checkout Simulado):** Proceso de cierre del carrito en el cliente mediante el cual el usuario registra sus datos de contacto y modalidad de entrega, generando un comprobante local sin transacción financiera bancaria real.
* **Stock Disponible:** Cantidad máxima de unidades de una especie específica que un vivero declara tener disponible para reserva inmediata.
* **MVP (Producto Mínimo Viable):** Primera versión funcional del sistema que implementa el flujo crítico de usuario de principio a fin con calidad verificable.
* **DOM XSS:** Vulnerabilidad de inyección de código JavaScript malicioso provocada al insertar entradas no sanitizadas del usuario directamente en el árbol DOM del navegador.

### 1.4 Diagrama de contexto del sistema

```mermaid
flowchart LR
    ACT01["ACT-01: Cliente / Visitante\n(Navegador Web Móvil/Escritorio)"]
    ACT02["ACT-02: Admin de Vivero\n(Proveedor de datos / Simulación v1)"]
    ACT03["ACT-03: Admin General\n(Gobernanza - Fase v2 Backend)"]

    subgraph Frontera_Sistema ["Frontera del Sistema (SPA Cliente - MVP / v1)"]
        APP["Aplicación Web\nCatálogo Multitienda de Plantas"]
    end

    JSON[("Fuentes de Datos Estáticas\ndata/viveros.json\ndata/plantas.json")]
    LS[("Almacenamiento Local\nWeb Storage API (localStorage)")]

    ACT01 <-->|"Consulta catálogo, filtra,\ngestiona carrito y reserva"| APP
    ACT02 -.->|"Suministra catálogo inicial\n(Simulación CRUD en v1)"| APP
    ACT03 -.->|"Administración global\n(Proyectado Fase v2)"| APP
    JSON -->|"Lectura asíncrona (fetch)"| APP
    APP <-->|"Persistencia de carrito,\npreferencias y altas locales"| LS
```

---

## 2. Actores del sistema

Dado el alcance técnico basado en almacenamiento local (`JSON` y `localStorage`) con proyección a una arquitectura cliente-servidor completa, se definen los siguientes actores:

| ID | Actor | Descripción | Permisos principales (Alcance MVP vs. Proyectado) |
| :--- | :--- | :--- | :--- |
| **ACT-01** | **Cliente / Visitante** *(Actor Principal Activo)* | Usuario final que accede a la plataforma desde dispositivos móviles o de escritorio para buscar, comparar y reservar plantas de distintos viveros. | **En MVP:** Explorar catálogo global y por vivero, aplicar filtros y búsqueda, consultar detalle de planta, agregar/modificar/eliminar ítems en el carrito, visualizar subtotales por vivero y total general, y generar resumen de reserva. |
| **ACT-02** | **Administrador de Vivero** *(Modelado en JSON / Simulado en v1)* | Representante o propietario de un vivero afiliado que oferta su inventario dentro de la plataforma. | **En MVP:** Su perfil y catálogo se cargan mediante archivos estructurados (`viveros.json` y `plantas.json`).<br>**En v1 (Simulado):** Registrar nuevas plantas en `localStorage` asociadas a su vivero.<br>**En v2 (Backend):** Autenticarse y gestionar CRUD real de su inventario y pedidos. |
| **ACT-03** | **Administrador General** *(Proyectado Fase v2)* | Gestor central encargado de la gobernanza, auditoría y operatividad global de la plataforma multitienda. | **En MVP / v1:** Sin interfaz operativa (documentado en arquitectura).<br>**En v2 (Backend):** Aprobar o suspender viveros, moderar categorías globales y consultar métricas consolidadas. |

---

## 3. Módulos funcionales

1. **MOD-01 — Catálogo Multitienda y Exploración:** Carga asíncrona y renderizado dinámico de tarjetas de plantas desde JSON, identificando claramente el vivero propietario, precio unitario, disponibilidad y etiquetas botánicas.
2. **MOD-02 — Búsqueda y Filtrado Inteligente:** Motor de filtrado en memoria del cliente por texto libre (nombre común o científico), vivero/tienda, categoría botánica (interior, exterior, suculentas, aromáticas) y disponibilidad en stock.
3. **MOD-03 — Vista Detallada de Producto y Vivero:** Diálogo modal accesible (*focus trap* y cierre por `Esc`) con especificaciones de cuidado (luz, frecuencia de riego, toxicidad para mascotas) e información de contacto y ubicación del vivero vendedor.
4. **MOD-04 — Carrito de Compras / Reserva Multivivero:** Gestión interactiva del pedido agrupado visualmente por vivero, con control de cantidades limitado por stock, cálculo en tiempo real de subtotales por tienda y total general, y persistencia automática en `localStorage`.
5. **MOD-05 — Checkout Simulado y Comprobante de Reserva:** Formulario semántico con validación en tiempo real para registrar datos del cliente, modalidad de entrega (retiro en vivero o envío) y generación de un resumen de reserva limpio y sanitizado.
6. **MOD-06 — Gestión Simulada de Viveros (Fase v1):** Interfaz secundaria controlada para que un vivero registre plantas de prueba en `localStorage`, fusionándolas dinámicamente con el catálogo base sin modificar los archivos `.json` originales.

---

## 4. Casos de uso principales

### CU-01: Explorar y filtrar plantas por vivero y características
* **Actor:** ACT-01 (Cliente / Visitante)
* **Módulos:** MOD-01, MOD-02
* **Precondición:** La aplicación cargó correctamente `viveros.json` y `plantas.json`.
* **Flujo principal:**
  1. El usuario accede a la vista principal y visualiza la cuadrícula con todas las plantas activas.
  2. El usuario selecciona un vivero específico en el selector de tiendas y escribe un término en el buscador (ej. *"monstera"*).
  3. El sistema filtra los registros en memoria en menos de $100\text{ ms}$ y actualiza la cuadrícula junto con un anuncio accesible (`aria-live`) indicando la cantidad de resultados encontrados.
* **Flujos alternativos:**
  * *FA-01 (Sin resultados):* Si ningún registro coincide con la combinación de filtros, el sistema muestra un estado vacío descriptivo y un botón *"Limpiar filtros"*.
* **Postcondición:** El usuario visualiza únicamente las plantas que cumplen los criterios seleccionados.

### CU-02: Consultar ficha técnica de planta e información del vivero
* **Actor:** ACT-01 (Cliente / Visitante)
* **Módulos:** MOD-01, MOD-03
* **Precondición:** Existen tarjetas de plantas renderizadas en el catálogo.
* **Flujo principal:**
  1. El usuario hace clic o presiona `Enter` sobre el botón *"Ver detalle"* de una tarjeta de planta.
  2. El sistema abre un modal accesible, traslada el foco al encabezado del modal y activa el atrapado de foco (*focus trap*).
  3. El usuario consulta requerimientos de luz, riego, stock disponible, dirección del vivero y botón directo para agregar al carrito.
  4. El usuario cierra el modal mediante el botón *"Cerrar"* o la tecla `Esc`.
* **Flujos alternativos:**
  * *FA-01 (Producto agotado):* Si `stock == 0`, el modal muestra el estado *"Agotado"* y deshabilita el botón de adición al carrito.
* **Postcondición:** El modal se cierra y el foco del teclado retorna exactamente al botón que lo invocó.

### CU-03: Gestionar carrito multivivero con validación de stock y persistencia
* **Actor:** ACT-01 (Cliente / Visitante)
* **Módulos:** MOD-04
* **Precondición:** El usuario visualiza una o más plantas con `stock > 0`.
* **Flujo principal:**
  1. El usuario pulsa *"Agregar al carrito"* en una planta del *Vivero A* y otra del *Vivero B*.
  2. El sistema valida que la cantidad solicitada no supere el `stock` disponible, agrupa los ítems por vivero en el panel del carrito y calcula los subtotales por tienda y el total general.
  3. El sistema serializa el estado del carrito y lo guarda en `localStorage`.
  4. El usuario incrementa o decrementa cantidades usando controles accesibles (`+` / `-`).
* **Flujos alternativos:**
  * *FA-01 (Límite de stock):* Al alcanzar `cantidad == stock`, el botón `+` se deshabilita y se notifica que se alcanzó el máximo disponible.
  * *FA-02 (Cantidad cero):* Al reducir la cantidad de `1` a `0` o pulsar *"Eliminar"*, el ítem se remueve del carrito y se recalcula el total.
* **Postcondición:** El estado actualizado del carrito queda persistido en `localStorage` y reflejado en el contador del encabezado.

### CU-04: Confirmar reserva de pedido (Checkout simulado)
* **Actor:** ACT-01 (Cliente / Visitante)
* **Módulos:** MOD-04, MOD-05
* **Precondición:** El carrito contiene al menos un (1) ítem válido.
* **Flujo principal:**
  1. El usuario pulsa *"Proceder a la reserva"* en el carrito.
  2. El sistema despliega el formulario semántico de reserva (nombre completo, teléfono/correo, modalidad: *Retiro en vivero* o *Envío a domicilio*).
  3. El usuario completa los datos y envía el formulario.
  4. El sistema valida formatos, sanitiza las cadenas ingresadas, genera un código de reserva local (ej. `RES-2026-XXXX`) con el desglose por vivero y vacía el carrito activo.
* **Flujos alternativos:**
  * *FA-01 (Campos inválidos):* Si faltan datos obligatorios o el formato de correo/teléfono es incorrecto, el sistema enfoca el primer campo erróneo y muestra un mensaje descriptivo vinculado vía `aria-describedby`.
* **Postcondición:** Se presenta el comprobante de reserva en pantalla y el carrito queda vacío en `localStorage`.

### CU-05: Registrar nueva planta en simulación de vivero (Fase v1)
* **Actor:** ACT-02 (Administrador de Vivero - Simulado)
* **Módulos:** MOD-06, MOD-01
* **Precondición:** El usuario accede a la sección *"Gestión Vivero (Demo)"*.
* **Flujo principal:**
  1. El usuario selecciona un vivero existente, ingresa nombre de planta, categoría, precio, stock y descripción.
  2. El sistema valida los campos numéricos (`precio > 0`, `stock >= 0`) y guarda el nuevo objeto en `localStorage` bajo la clave de catálogo extendido.
  3. El catálogo principal se re-renderiza incluyendo la nueva planta etiquetada con su vivero correspondiente.
* **Flujos alternativos:**
  * *FA-01 (Almacenamiento lleno):* Si `localStorage` lanza `QuotaExceededError`, el sistema captura la excepción y muestra una alerta clara sin bloquear la aplicación.
* **Postcondición:** La planta creada queda disponible para filtrado y adición al carrito durante la sesión local.

---

## 5. Requisitos Funcionales (RF)

*(Nota: Se utiliza priorización **MoSCoW** — Must Have [Alta], Should Have [Media], Could Have [Baja] — acompañada de su justificación técnica y de negocio).*

### RF-001: Carga dinámica del catálogo multitienda
* **Módulo:** MOD-01 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El sistema debe leer de forma asíncrona (`fetch` + `async/await`) los archivos `data/viveros.json` y `data/plantas.json`, cruzar ambas entidades mediante `vivero_id` y renderizar las tarjetas de producto sin recargar la página.
* **Prioridad:** **Alta (Must Have)** — *Justificación:* Es el núcleo estructural que habilita toda la visualización del sistema.
* **Reglas de negocio asociadas:** RN-001, RN-002, RN-008.
* **Criterio de aceptación:**
  > **Dado** que los archivos `viveros.json` y `plantas.json` existen y tienen formato válido, **cuando** el usuario carga la aplicación web, **entonces** el sistema renderiza todas las plantas con $\text{precio} > 0$ mostrando su imagen, nombre, precio, estado de stock y el nombre del vivero al que pertenecen.

### RF-002: Filtrado multicriterio por vivero y atributos botánicos
* **Módulo:** MOD-02 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El usuario debe poder filtrar el catálogo combinando simultáneamente el selector de vivero, la categoría botánica y un interruptor de *"Solo disponibles en stock"*.
* **Prioridad:** **Alta (Must Have)** — *Justificación:* Materializa el concepto de catálogo multitienda y permite comparar ofertas entre proveedores.
* **Reglas de negocio asociadas:** RN-001, RN-006.
* **Criterio de aceptación:**
  > **Dado** un catálogo cargado con plantas de al menos 2 viveros distintos, **cuando** el usuario selecciona "Vivero El Bosque" y la categoría "Interior", **entonces** la cuadrícula muestra exclusivamente las plantas que cumplen ambas condiciones de forma simultánea y actualiza el contador de resultados.

### RF-003: Búsqueda predictiva por nombre de planta o vivero
* **Módulo:** MOD-02 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El sistema debe proveer un campo de búsqueda con `<label>` explícito que filtre dinámicamente las tarjetas conforme el usuario escribe (con *debounce* recomendado de $200\text{ ms}$), evaluando coincidencias en nombre común, nombre científico y nombre del vivero.
* **Prioridad:** **Alta (Must Have)** — *Justificación:* Requisito clave de interactividad dinámica en JavaScript moderno.
* **Reglas de negocio asociadas:** RN-006.
* **Criterio de aceptación:**
  > **Dado** que existe una planta registrada como *"Orquídea Phalaenopsis"*, **cuando** el usuario escribe *"orquidea"* (en minúsculas y sin tilde) en el buscador, **entonces** el sistema muestra dicha planta en menos de $100\text{ ms}$.

### RF-004: Visualización de ficha técnica de planta y datos del vivero
* **Módulo:** MOD-03 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** Al activar una planta, el sistema debe desplegar un modal accesible con su fotografía, nombre científico, descripción, nivel de luz, frecuencia de riego, stock numérico y datos de ubicación y contacto del vivero vendedor.
* **Prioridad:** **Media (Should Have)** — *Justificación:* Mejora significativamente la conversión y utilidad botánica sin bloquear el flujo básico de catálogo-carrito.
* **Reglas de negocio asociadas:** RN-001, RN-003.
* **Criterio de aceptación:**
  > **Dado** que el usuario pulsa *"Ver detalle"* en una tarjeta de planta, **cuando** se abre el modal de ficha técnica, **entonces** se muestran los cuidados botánicos y datos del vivero, el foco del teclado se ubica dentro del modal y al presionar la tecla `Esc` el modal se cierra devolviendo el foco al botón de origen.

### RF-005: Gestión de carrito de compras / reserva multivivero
* **Módulo:** MOD-04 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El usuario debe poder agregar plantas al carrito, incrementar o decrementar cantidades unitarias y eliminar ítems, visualizando los productos agrupados por el vivero al que pertenecen.
* **Prioridad:** **Alta (Must Have)** — *Justificación:* Componente central del flujo de usuario obligatorio de principio a fin.
* **Reglas de negocio asociadas:** RN-003, RN-004, RN-007.
* **Criterio de aceptación:**
  > **Dado** que el usuario agrega 2 unidades de una planta del *Vivero A* y 1 unidad de una planta del *Vivero B*, **cuando** abre el panel del carrito, **entonces** visualiza dos bloques diferenciados por vivero sin filas duplicadas para el mismo producto y con controles funcionales para modificar cantidades o eliminar ítems.

### RF-006: Cálculo automático de subtotales por vivero y total general
* **Módulo:** MOD-04 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El sistema debe calcular y actualizar en tiempo real el subtotal por línea ($\text{precio} \times \text{cantidad}$), el subtotal acumulado por cada vivero presente en el carrito y el monto total general del pedido.
* **Prioridad:** **Alta (Must Have)** — *Justificación:* Indispensable para la transparencia financiera y cierre del flujo de reserva.
* **Reglas de negocio asociadas:** RN-004, RN-005.
* **Criterio de aceptación:**
  > **Dado** un carrito con 2 plantas a $\text{Bs. } 35.00$ del *Vivero A* y 1 planta a $\text{Bs. } 50.00$ del *Vivero B*, **cuando** el carrito se renderiza o actualiza, **entonces** muestra Subtotal Vivero A = $\text{Bs. } 70.00$, Subtotal Vivero B = $\text{Bs. } 50.00$ y Total General = $\text{Bs. } 120.00$.

### RF-007: Persistencia local y reconciliación del estado del carrito
* **Módulo:** MOD-04 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El sistema debe guardar automáticamente el carrito en `localStorage` ante cada cambio y restaurarlo al recargar la página, reconciliando precios y stock vigentes frente a `plantas.json`.
* **Prioridad:** **Alta (Must Have)** — *Justificación:* Garantiza continuidad de sesión sin servidor activo y evita inconsistencias si el JSON cambia.
* **Reglas de negocio asociadas:** RN-003, RN-004, RN-009.
* **Criterio de aceptación:**
  > **Dado** que el usuario tiene 3 ítems en el carrito, **cuando** recarga la pestaña del navegador, **entonces** los 3 ítems y sus totales se restauran automáticamente siempre que sigan disponibles en el catálogo JSON.

### RF-008: Formulario de confirmación / reserva de pedido
* **Módulo:** MOD-05 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El usuario debe poder completar un formulario semántico (nombre completo, teléfono o correo, modalidad de entrega: retiro en vivero o envío) con validación de campos, sanitización de texto y generación de un comprobante resumen de reserva.
* **Prioridad:** **Media (Should Have)** — *Justificación:* Cierra formalmente el recorrido de usuario entregando un comprobante verificable.
* **Reglas de negocio asociadas:** RN-005, RN-007, RN-010.
* **Criterio de aceptación:**
  > **Dado** un carrito con al menos un producto y un formulario de reserva con datos válidos, **cuando** el usuario pulsa *"Confirmar Reserva"*, **entonces** el sistema genera un resumen con código único de reserva, desglose por vivero, datos sanitizados del cliente y vacía el carrito activo.

### RF-009: Retroalimentación de estados de interfaz (vacío, error, confirmación)
* **Módulo:** MOD-01, MOD-02, MOD-04, MOD-05 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El sistema debe comunicar de forma visual y mediante regiones `aria-live` los estados de ausencia de resultados en filtros, carrito vacío, confirmación al añadir productos y errores de carga de datos.
* **Prioridad:** **Alta (Must Have)** — *Justificación:* Crítico para usabilidad, accesibilidad y prevención de incertidumbre del usuario.
* **Reglas de negocio asociadas:** RN-006, RN-009.
* **Criterio de aceptación:**
  > **Dado** que el usuario aplica una búsqueda sin coincidencias o ocurre un fallo al leer `plantas.json`, **cuando** el sistema procesa el estado, **entonces** despliega un mensaje claro explicando la situación y ofreciendo una acción de recuperación (*"Limpiar filtros"* o *"Reintentar carga"*).

### RF-010: Sincronización multi-pestaña y resiliencia de almacenamiento local
* **Módulo:** MOD-04 | **Actor:** ACT-01 (Cliente / Visitante)
* **Descripción:** El sistema debe escuchar el evento `window.addEventListener('storage')` para sincronizar el carrito si el usuario tiene dos pestañas abiertas, y capturar excepciones de `JSON.parse` o `QuotaExceededError` sin romper la ejecución de la interfaz.
* **Prioridad:** **Baja (Could Have)** — *Justificación:* Previene condiciones de carrera en el navegador y eleva la robustez técnica frente a fallos de almacenamiento.
* **Reglas de negocio asociadas:** RN-009.
* **Criterio de aceptación:**
  > **Dado** que el usuario tiene la aplicación abierta en dos pestañas simultáneas, **cuando** agrega una planta al carrito en la Pestaña A, **entonces** la Pestaña B actualiza automáticamente su contador y listado de carrito sin necesidad de recargar.

### RF-011: Registro simulado de plantas por vivero en cliente
* **Módulo:** MOD-06, MOD-01 | **Actor:** ACT-02 (Administrador de Vivero - Simulado)
* **Descripción:** En Fase v1, el sistema debe ofrecer un formulario controlado para registrar una nueva planta asociada a un `vivero_id` existente, almacenándola en `localStorage` (`bm_plantas_custom_v1`) y combinándola en memoria con `plantas.json`.
* **Prioridad:** **Baja (Could Have)** — *Justificación:* Permite demostrar la perspectiva del administrador de vivero sin requerir infraestructura de servidor.
* **Reglas de negocio asociadas:** RN-001, RN-002, RN-008.
* **Criterio de aceptación:**
  > **Dado** que el usuario completa el formulario de *"Registrar planta"* con datos válidos y un `vivero_id` existente, **cuando** guarda el registro, **entonces** la nueva planta aparece inmediatamente en el catálogo principal y puede ser filtrada y agregada al carrito.

---

## 6. Requisitos No Funcionales (RNF)

| Categoría | ID | Especificación del Requisito | Criterio / Instrumento de Verificación |
| :--- | :--- | :--- | :--- |
| **Accesibilidad (WCAG 2.2 AA)** | **RNF-001** | Todo el flujo principal debe ser 100 % operable mediante teclado (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Esc`), incluyendo un enlace *"Saltar al contenido principal"* (*skip-link*), foco visible (`:focus-visible` con contorno $\ge 2\text{ px}$), atrapado de foco (*focus trap*) en modales y tamaño mínimo de objetivos táctiles de $44 \times 44\text{ px}$ en móvil (superando el mínimo WCAG 2.2 SC 2.5.8 de $24 \times 24\text{ px}$). | Prueba manual sin ratón + auditoría automatizada **Lighthouse Accessibility $\ge 95$** y extensión **axe DevTools** sin errores críticos. |
| **Usabilidad y Contraste** | **RNF-002** | La interfaz debe garantizar una relación de contraste mínima de $4.5:1$ para texto normal y $3:1$ para texto grande y componentes UI (WCAG 2.2 AA), incorporando regiones `aria-live="polite"` para anunciar actualizaciones del carrito y conteo de filtros. | Verificación con **WebAIM Contrast Checker** y lectura con lector de pantalla (NVDA / VoiceOver). |
| **Estándares Web (HTML5)** | **RNF-003** | El marcado HTML5 debe ser válido y semántico (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, `<footer>`), con jerarquía única de encabezados (`<h1>` único por vista, seguido de `<h2>` y `<h3>`) y asociación explícita `<label for="...">` en todos los controles de entrada. | Validación mediante **W3C Markup Validation Service** con 0 errores estructurales. |
| **Diseño Responsive** | **RNF-004** | La maquetación CSS3 (*Mobile-First*) debe adaptarse sin desbordamiento horizontal (*scroll* horizontal nulo) desde $360\text{ px}$ hasta $1920\text{ px}$, manteniendo consistencia en tokens de color, tipografía y estados visuales (`:hover`, `:focus-visible`, `:active`, `:disabled`). | Inspección en DevTools en viewports de $360\text{ px}$, $768\text{ px}$ y $1440\text{ px}$. |
| **Rendimiento** | **RNF-005** | El *First Contentful Paint* (FCP) y renderizado inicial del catálogo deben completarse en $< 1.5\text{ s}$, y el filtrado/búsqueda en memoria sobre hasta 500 registros debe ejecutarse en $< 100\text{ ms}$. | Auditoría **Google Lighthouse** (Performance $\ge 90$) y medición con `performance.now()` en consola. |
| **Compatibilidad** | **RNF-006** | La aplicación debe operar sin errores ni advertencias críticas en consola en las dos últimas versiones estables de Google Chrome, Mozilla Firefox, Microsoft Edge y Safari (iOS/macOS). | Matriz de pruebas cruzadas en navegadores de escritorio y móvil. |
| **Mantenibilidad y Git** | **RNF-007** | El código debe modularizarse por responsabilidad (`api.js`, `filters.js`, `cart.js`, `ui.js`, `storage.js`) y alojarse en GitHub con al menos $3$ commits descriptivos por integrante, ramas por funcionalidad (`feature/*`) y al menos $1$ *Pull Request* con revisión cruzada. | Inspección del historial de commits y *Pull Requests* cerrados en GitHub. |
| **Documentación** | **RNF-008** | El `README.md` debe contener el diagrama de arquitectura (navegador–JSON–`localStorage`), el diseño conceptual del *backend* futuro (API REST + BD relacional) y el registro de al menos $2$ intervenciones de IA (*prompt, salida, decisión y verificación*). | Revisión documental del archivo `README.md` en la rama `main`. |
| **Disponibilidad y Escalabilidad** | **RNF-009** | La aplicación estática debe desplegarse en GitHub Pages o Vercel con disponibilidad continua, manteniendo desacoplada la capa de acceso a datos para sustituir `fetch('data/*.json')` por endpoints REST en Fase v2 sin alterar la lógica de presentación. | Verificación de URL pública activa (HTTP 200) y revisión de arquitectura en capas. |
| **Legal y Privacidad** | **RNF-010** | Los datos personales ingresados en el checkout simulado y el estado del carrito residen exclusivamente en el `localStorage` del navegador del usuario sin envío a servidores externos, notificándolo explícitamente en el pie de página. | Revisión de pestaña *Network* en DevTools (cero peticiones salientes con datos personales) y aviso visible en `<footer>`. |
| **Seguridad en Cliente** | **RNF-011** | Toda entrada de texto ingresada por el usuario (buscador, checkout `RF-008`, alta simulada `RF-011`) debe insertarse en el DOM exclusivamente mediante `textContent` o creación segura de nodos (`document.createElement`), prohibiendo el uso de `innerHTML` con datos no confiables para mitigar ataques **DOM XSS**. | Revisión estática de código fuente y pruebas de inyección con cadenas `<script>alert(1)</script>` en formularios. |

---

## 7. Reglas de negocio y Requisitos de Datos

### 7.1 Reglas de negocio
* **RN-001 (Propiedad exclusiva de catálogo):** Cada planta debe vincularse obligatoriamente a un único `vivero_id` existente en `viveros.json`. Dos viveros distintos pueden comercializar la misma especie botánica con precios, fotografías y stocks independientes.
* **RN-002 (Integridad de precios):** Todo producto exhibido en el catálogo debe tener un precio numérico estrictamente mayor a cero ($\text{precio} > 0$). Los registros con precio nulo, negativo o no numérico se descartan en la carga.
* **RN-003 (Control de stock local):** Ningún ítem en el carrito puede superar el atributo `stock` vigente de esa planta. Si $\text{stock} = 0$, la tarjeta y el modal deben mostrar la etiqueta *"Agotado"* y deshabilitar la acción de compra.
* **RN-004 (Unicidad en el carrito):** Agregar una planta ya existente en el carrito (mismo `planta_id`) incrementa su cantidad hasta el límite de `stock` en lugar de crear una fila duplicada.
* **RN-005 (Cálculo exacto de totales):** El subtotal por vivero equivale a $\sum (\text{precio\_unitario} \times \text{cantidad})$ de sus ítems, y el total general equivale a la suma exacta de todos los subtotales por vivero, redondeado a 2 decimales.
* **RN-006 (Normalización de búsqueda):** Las búsquedas textuales deben normalizarse mediante `.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")` para ignorar mayúsculas y signos diacríticos.
* **RN-007 (Modalidad de cierre del pedido):** El flujo principal opera bajo la modalidad de **Reserva de Pedido Multivivero** con desglose de subtotales por tienda, total general y comprobante local.
* **RN-008 (Fusión de catálogo base y simulado):** En Fase v1, el catálogo activo resulta de concatenar los registros válidos de `data/plantas.json` con los registros creados localmente en `bm_plantas_custom_v1`, asignando prioridad de identificador a los registros base.
* **RN-009 (Reconciliación y tolerancia a fallos de almacenamiento):** Al restaurar `bm_carrito_v1` desde `localStorage`, el sistema debe verificar cada `planta_id` contra el catálogo cargado; si una planta fue eliminada del JSON se retira del carrito notificando al usuario, y si su `stock` disminuyó se ajusta la cantidad al nuevo máximo disponible.
* **RN-010 (Validación de checkout):** El formulario de reserva exige nombre completo (mínimo 3 caracteres alfabéticos), un medio de contacto válido (teléfono numérico $\ge 7$ dígitos o correo electrónico con formato válido) y selección explícita de modalidad de entrega.

### 7.2 Esquema de Datos JSON Esperado (Contrato de Datos)

#### A) `data/viveros.json`
```json
[
  {
    "vivero_id": "VIV-001",
    "nombre": "Vivero Jardín del Valle",
    "zona": "Achumani, La Paz",
    "telefono": "+591 71234567",
    "horario": "Lun-Sáb 08:30 - 18:30",
    "activo": true
  }
]
```
* **Validaciones:** `vivero_id` (String, obligatorio, único, patrón `^VIV-\d{3}$`), `nombre` (String, obligatorio), `zona` (String, obligatorio), `telefono` (String, obligatorio), `horario` (String, opcional), `activo` (Boolean, obligatorio; si es `false`, no se muestran sus plantas).

#### B) `data/plantas.json`
```json
[
  {
    "planta_id": "PLT-001",
    "vivero_id": "VIV-001",
    "nombre_comun": "Monstera Deliciosa",
    "nombre_cientifico": "Monstera deliciosa",
    "categoria": "Interior",
    "precio": 85.00,
    "stock": 6,
    "luz": "Luz indirecta brillante",
    "riego": "Moderado (1 vez por semana)",
    "pet_friendly": false,
    "imagen_url": "assets/img/monstera.webp",
    "descripcion": "Planta tropical de hojas fenestradas ideal para interiores iluminados."
  }
]
```
* **Validaciones:** `planta_id` (String, obligatorio, único), `vivero_id` (String, obligatorio, FK hacia `viveros.json`), `nombre_comun` (String, obligatorio), `nombre_cientifico` (String, opcional), `categoria` (Enum: `"Interior" | "Exterior" | "Suculentas" | "Aromáticas" | "Frutales"`), `precio` (Number $> 0$, obligatorio), `stock` (Integer $\ge 0$, obligatorio), `luz` y `riego` (String, obligatorios), `pet_friendly` (Boolean, opcional), `imagen_url` (String con *fallback* a imagen por defecto si falla la carga `onerror`).

#### C) Estructura en `localStorage` (`bm_carrito_v1`)
```json
{
  "version": 1,
  "actualizado_en": "2026-12-08T22:00:00Z",
  "items": [
    {
      "planta_id": "PLT-001",
      "vivero_id": "VIV-001",
      "cantidad": 2
    }
  ]
}
```
*(Nota de diseño: No se persiste el precio dentro del carrito en `localStorage`, sino únicamente los IDs y la cantidad, obligando a leer el precio vigente desde `plantas.json` al renderizar para evitar manipulación de precios en almacenamiento local).*

---

## 8. Escenarios de Error, Borde y Métricas de Éxito (KPIs)

### 8.1 Matriz de Escenarios de Error y Borde

| ID | Escenario | Causa Probable | Comportamiento Esperado del Sistema |
| :--- | :--- | :--- | :--- |
| **ERR-01** | Fallo de red o archivo `.json` inexistente / sintaxis inválida | Ruta incorrecta, servidor local detenido o JSON mal formado. | Capturar error en bloque `try/catch`, registrar detalle técnico en `console.error` y mostrar alerta amigable en UI con botón *"Reintentar"* (`RF-009`). |
| **ERR-02** | `localStorage` corrupto (`SyntaxError` en `JSON.parse`) | Modificación manual inválida en DevTools o datos residuales incompatibles. | Capturar excepción, purgar la clave corrupta (`localStorage.removeItem`), inicializar carrito vacío `[]` y continuar la ejecución sin pantalla en blanco. |
| **ERR-03** | Cuota de almacenamiento excedida (`QuotaExceededError`) | Límite de ~5 MB alcanzado en `localStorage` (especialmente en `MOD-06`). | Capturar `DOMException`, mantener el estado en memoria RAM durante la sesión activa y mostrar aviso al usuario indicando que no se pudo guardar localmente. |
| **ERR-04** | Edición concurrente en dos pestañas del navegador | Usuario agrega productos en Pestaña 1 mientras tiene abierta la Pestaña 2. | Escuchar el evento `storage` en `window` (`RF-010`) para re-hidratar el estado del carrito y actualizar contadores automáticamente en ambas pestañas. |
| **ERR-05** | Imagen de planta rota (`404 Not Found`) | URL externa caída o archivo local faltante. | Manejador `onerror` en etiqueta `<img>` que reemplaza automáticamente `src` por una ilustración SVG local genérica (`assets/img/plant-placeholder.svg`) evitando bucles infinitos (`this.onerror = null`). |
| **ERR-06** | Reducción de cantidad a `0` o valor negativo | Clic repetido en botón decrementar (`-`). | Si `cantidad - 1 <= 0`, eliminar el ítem del array del carrito (o solicitar confirmación breve) y actualizar subtotales y `localStorage`. |

### 8.2 Métricas de Éxito / KPIs del Proyecto

| Dimensión | Métrica (KPI) | Meta Objetivo | Método de Medición |
| :--- | :--- | :--- | :--- |
| **Rendimiento** | Tiempo de carga interactiva (FCP) y respuesta de filtro | FCP $< 1.5\text{ s}$ / Filtro $< 100\text{ ms}$ | Google Lighthouse & `performance.now()` |
| **Accesibilidad** | Puntaje de auditoría WCAG 2.2 AA | $\ge 95 / 100$ (0 errores críticos) | Google Lighthouse & axe DevTools |
| **Calidad Funcional** | Tasa de aprobación de criterios de aceptación (RF-001 a RF-011) | $100\text{ \%}$ de casos de prueba aprobados | Matriz de pruebas funcionales manuales |
| **Colaboración Git** | Distribución de aportes y revisión cruzada | $\ge 3$ commits/integrante + $\ge 1$ PR revisado | Historial y Pull Requests en GitHub |
| **Trazabilidad IA** | Documentación auditada de asistencia con IA | $2$ intervenciones completas documentadas | Revisión de sección dedicada en `README.md` |

---

## 9. Matriz de Trazabilidad

| ID RF | Nombre Resumido | Módulo | Actor | RNF Asociados | RN Asociadas | Caso de Uso | Fase |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RF-001** | Carga dinámica del catálogo | MOD-01 | ACT-01 | RNF-003, RNF-005, RNF-009 | RN-001, RN-002, RN-008 | CU-01 | MVP |
| **RF-002** | Filtrado por vivero y atributos | MOD-02 | ACT-01 | RNF-001, RNF-002, RNF-005 | RN-001, RN-006 | CU-01 | MVP |
| **RF-003** | Búsqueda predictiva normalizada | MOD-02 | ACT-01 | RNF-001, RNF-003, RNF-005 | RN-006 | CU-01 | MVP |
| **RF-004** | Ficha técnica y datos del vivero | MOD-03 | ACT-01 | RNF-001, RNF-002, RNF-004 | RN-001, RN-003 | CU-02 | v1 |
| **RF-005** | Gestión de carrito multivivero | MOD-04 | ACT-01 | RNF-001, RNF-004 | RN-003, RN-004, RN-007 | CU-03 | MVP |
| **RF-006** | Cálculo de subtotales y total | MOD-04 | ACT-01 | RNF-002, RNF-005 | RN-004, RN-005 | CU-03 | MVP |
| **RF-007** | Persistencia local del carrito | MOD-04 | ACT-01 | RNF-009, RNF-010 | RN-003, RN-004, RN-009 | CU-03 | MVP |
| **RF-008** | Formulario de reserva (Checkout) | MOD-05 | ACT-01 | RNF-001, RNF-003, RNF-010, RNF-011 | RN-005, RN-007, RN-010 | CU-04 | MVP / v1* |
| **RF-009** | Retroalimentación de estados UI | MOD-01..05 | ACT-01 | RNF-001, RNF-002 | RN-006, RN-009 | CU-01..04 | MVP |
| **RF-010** | Sincronización multi-pestaña | MOD-04 | ACT-01 | RNF-006, RNF-009 | RN-009 | CU-03 | v1 |
| **RF-011** | Alta simulada de plantas (Vivero) | MOD-06 | ACT-02 | RNF-003, RNF-011 | RN-001, RN-002, RN-008 | CU-05 | v1 |

*\*Nota: En el MVP se incluye una confirmación básica de reserva para cerrar el flujo de extremo a extremo; en `v1` se amplía con generación de comprobante imprimible o descargable.*

---

## 10. Supuestos, Restricciones y Decisiones Arquitectónicas

### 10.1 Supuestos asumidos
1. **Alcance *Frontend-First* sin servidor activo:** El sistema opera de forma autónoma en el navegador consumiendo `data/viveros.json` y `data/plantas.json`, documentando la arquitectura *backend* (API REST + PostgreSQL) en el `README.md`.
2. **Moneda única unificada:** **[SUPUESTO AÑADIDO]** Todos los viveros registrados operan en Bolivianos ($\text{Bs.}$) con formato decimal estándar (`0.00`), permitiendo la agregación directa de subtotales sin tasas de cambio.
3. **Dataset inicial representativo:** Se dispondrá de al menos 15 plantas distribuidas en 3 a 4 viveros distintos, incluyendo casos de stock agotado (`stock: 0`) y una misma especie ofertada por dos viveros diferentes para validar la comparación multitienda.
4. **Entorno de ejecución local mediante servidor HTTP:** **[SUPUESTO AÑADIDO]** Debido a las políticas CORS de los navegadores modernos frente al protocolo `file://`, la lectura mediante `fetch()` de archivos `.json` requiere servir el proyecto mediante un servidor local ligero (ej. `python -m http.server`, *Live Server* o despliegue en GitHub Pages).

### 10.2 Restricciones técnicas y metodológicas
1. **Desarrollo colaborativo en parejas:** Distribución equitativa del código, revisión cruzada mediante *Pull Request* y un mínimo de $3$ commits verificables por cada integrante en GitHub.
2. **Trazabilidad obligatoria de asistencia por IA:** Registro explícito en `README.md` de $2$ intervenciones de IA en distintas fases (ej. diseño de esquema JSON y auditoría de accesibilidad), documentando *prompt, propuesta, decisión y verificación*.
3. **Restricción de seguridad en cliente:** Prohibición estricta de incrustar secretos o claves privadas, o manipular el DOM mediante `innerHTML` con entradas de usuario.

### 10.3 Decisiones cerradas sobre puntos por aclarar
Para eliminar ambigüedades previas al desarrollo, se adoptan las siguientes resoluciones técnicas:
1. **Modalidad de cierre (`RF-008`):** Se implementa como **Reserva de Pedido Multivivero** con cálculo de total y generación de comprobante local.
2. **Estructura del carrito (`RF-005`, `RF-006`):** Se adopta la **agrupación visual por vivero** con subtotales independientes por tienda y un **Total General** consolidado al pie.
3. **Panel de vivero (`MOD-06` / `RF-011`):** Se difiere a **Fase v1** como vista secundaria aislada en `localStorage` para no comprometer la estabilidad del flujo principal del MVP.
4. **Stack de estilos:** Se adopta **CSS3 puro moderno** (Variables CSS, Grid, Flexbox, enfoque *Mobile-First*) para garantizar control total sobre accesibilidad (`:focus-visible`), contraste y cero dependencias externas.

---

## 11. Propuesta de Alcance por Fases y Definition of Done (DoD)

| Fase | Objetivo y Dependencias | Requisitos Incluidos | Entregables y *Definition of Done* (DoD) |
| :--- | :--- | :--- | :--- |
| **Fase 1: MVP** *(Entrega Principal)* | Completar el flujo crítico de extremo a extremo (explorar $\rightarrow$ filtrar $\rightarrow$ carrito multivivero $\rightarrow$ confirmación básica) con accesibilidad WCAG 2.2 AA. | **RF-001, RF-002, RF-003, RF-005, RF-006, RF-007, RF-008 (básico), RF-009**.<br>Todos los **RNF-001 a RNF-011**. | **Entregables:** HTML5 semántico, CSS3 *Mobile-First*, `viveros.json`, `plantas.json`, JS modular, `README.md` completo.<br>**DoD:**<br>• Flujo principal operable 100 % con teclado.<br>• Lighthouse Performance $\ge 90$ y Accessibility $\ge 95$.<br>• 0 errores en consola y validación W3C aprobada.<br>• $\ge 6$ commits (3 por persona) y $\ge 1$ PR aprobado en GitHub. |
| **Fase 2: v1** *(Experiencia Enriquecida y Simulación)* | *Depende del MVP estable.* Añade profundidad botánica, tolerancia multi-pestaña y demostración de alta de productos por vivero. | **RF-004, RF-008 (comprobante completo), RF-010, RF-011**.<br>Módulos **MOD-03** y **MOD-06**. | **Entregables:** Modal accesible de ficha técnica (*focus trap*), vista de alta simulada de plantas en `localStorage`, sincronización entre pestañas.<br>**DoD:**<br>• Validación de escenarios `ERR-01` a `ERR-06` sin caídas.<br>• Pruebas de inyección XSS superadas en formularios. |
| **Fase 3: v2** *(Arquitectura Full Stack Real)* | *Depende del modelo de datos estabilizado en v1.* Migra la persistencia a servidor real habilitando a **ACT-02** y **ACT-03**. | Gestión real con autenticación para **ACT-02 (Viveros)** y **ACT-03 (Admin General)**. | **Entregables:** API REST (Node.js/Express o FastAPI) + Base de datos relacional (**PostgreSQL** con transacciones ACID para stock) + Autenticación JWT.<br>**DoD:**<br>• Endpoints protegidos por rol.<br>• Descuento real de stock en base de datos al confirmar pedido.<br>• Integración con pasarela de pagos o WhatsApp Business API. |