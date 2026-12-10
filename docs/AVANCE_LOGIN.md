# Avance individual: inicio de sesión

## Archivos

- `index.html`: botón de cuenta, estado y diálogo HTML semántico con labels.
- `css/auth.css`: identidad visual del login, diseño adaptable y estados.
- `js/auth.js`: validación de credenciales de prueba, roles, sesión, expiración, cierre y mensajes.
- `js/main.js`: integración y restricción demostrativa de las acciones de gestión.
- `tests/test_auth.mjs`: prueba unitaria con DOM simulado.
- `tests/test_login.py`: prueba de navegador reproducible, pendiente de ejecución exitosa.

## Resultados efectivamente comprobados

| Prueba | Resultado |
|---|---|
| Estado invitado y campos vacíos | Aprobada con DOM simulado |
| Credenciales incorrectas | Aprobada con DOM simulado |
| Mostrar/ocultar contraseña | Aprobada con DOM simulado |
| Cliente, administrador y acceso restringido por rol | Aprobada con DOM simulado |
| Persistencia de ID/caducidad sin contraseña y cierre | Aprobada con DOM simulado |
| Cancelar como invitado | Aprobada con DOM simulado |
| Sintaxis de todos los módulos JS | Aprobada con Node |
| IDs únicos y etiquetas asociadas | Aprobada mediante análisis HTML |
| Flujo navegador, teclado real, recarga, carrito y móvil | Pendiente: Chromium devolvió ERR_BLOCKED_BY_ADMINISTRATOR en la navegación del entorno de elaboración |

No se declara certificación WCAG ni compatibilidad comprobada con todos los navegadores. El diálogo nativo aporta modalidad y comportamiento de foco; se deben confirmar Tab, Shift+Tab, Esc, foco visible y contraste en el equipo local. El script de navegador permite ejecutar estas comprobaciones parcialmente.

## Registro de IA — intervención propuesta para la bitácora

- Solicitud original (extracto): «somos 3 integrantes, por favor prioriza el login, para que muestre mi avance.» Se proporcionó el ZIP, el SRS y la rúbrica.
- Propuesta obtenida: crear un módulo separado de acceso, reutilizar la marca y las variables de estilo, ofrecer perfiles ficticios y mantener el catálogo accesible a invitados.
- Decisión incorporada en el código generado: usar `sessionStorage` para evitar persistir contraseñas o mantener un acceso indefinido; aplicar un control de rol demostrativo al módulo de gestión ya existente. Esta decisión requiere revisión y aceptación del integrante/equipo.
- Verificación: pruebas unitarias y validaciones estáticas aprobadas; pruebas de navegador pendientes debido a la restricción descrita.
- El equipo debe registrar una segunda intervención de IA en una etapa diferente, con su propia decisión y verificación reales. No se inventan decisiones del equipo ni evidencias.

## Git: propuesta de tres aportes verificables

Partiendo de la rama original actualizada, crear una rama propia (`git switch -c feature/login`). Copiar los archivos modificados desde este ZIP al repositorio real. Revisar `git diff` y crear los commits por separado bajo la cuenta del integrante. Ejemplo de agrupación (adaptar a los cambios realmente revisados):

```bash
git add index.html css/auth.css
git commit -m "feat(login): crear interfaz accesible de inicio de sesión"
git add js/auth.js js/main.js
git commit -m "feat(auth): integrar sesión demo y control de roles"
git add README.md docs/AVANCE_LOGIN.md tests/test_auth.mjs tests/test_login.py
git commit -m "test(auth): documentar y probar el módulo de acceso"
git push -u origin feature/login
```

Abrir un Pull Request para revisión por otro integrante. No se han creado commits ni subido cambios a GitHub; el archivo ZIP no contiene historial Git. La rúbrica exige tres commits propios por integrante (nueve para tres integrantes) y al menos una revisión cruzada. La consigna escrita habla de parejas; confirmar con el docente la modalidad de tres personas.

## Guion de demostración

1. Abrir catálogo como invitado y mostrar que no se bloquea la exploración.
2. Abrir login y enviar campos vacíos. Mostrar un error de credenciales.
3. Seleccionar Cliente, iniciar sesión, recargar y comprobar estado. Intentar entrar a gestión y observar la restricción.
4. Cerrar sesión. Seleccionar Gestión Vivero (Demo), elegir Administrador e iniciar sesión. Mostrar que el panel se abre y que cerrar sesión regresa al catálogo.
5. Repetir con teclado y comprobar en 360 px. Explicar por qué el frontend no es un sistema de autenticación real y cómo migraría a backend.
