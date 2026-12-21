# Proposal

## Why

"Hoy" es la pantalla con la que se abre Nexus, y desde `add-app-shell` es un *placeholder*: la
fecha, el marcador de "ahora" y "Nada pendiente para hoy" **aunque haya tareas para hoy o
vencidas**. Para ver qué toca hacer hay que ir a Tareas, y lo fijado en Notas no aparece en ningún
sitio de un vistazo. Es lo primero que se ve en el móvil cada día y lo primero que verá quien mire
una demo de Nexus.

## What Changes

- **Hoy pasa a ser un resumen de solo lectura**, de arriba abajo:
  1. Fecha y marcador "Ahora", como hasta ahora.
  2. **Vencidas** y **Hoy**: las mismas filas que en Tareas (completar con el check, tocar para
     abrir el detalle), con la misma regla de día en Europe/Madrid.
  3. **Próximos avisos**: las tareas pendientes con un aviso en las próximas 24 h, ordenadas por
     hora del aviso, mostrando la hora.
  4. **Notas fijadas**: título y enlace a la nota, como máximo 5, con "Ver todas" si hay más.
- Cada bloque vacío **desaparece**; si están vacíos todos, se mantiene el estado vacío actual.
  Si una de las dos consultas falla, solo ese bloque muestra el error con "Reintentar".
- **Sin endpoints nuevos ni migración**: reutiliza `GET /api/tasks?status=todo` (que ya trae
  `next_reminder_at`) y `GET /api/notes`, con las **mismas claves de caché** que Tareas y Notas.
  Entrar en Hoy y después en Tareas no repite la petición, y el presupuesto de invocaciones no cambia.
- La barra de captura sigue creando tareas desde Hoy y abriendo su detalle encima.

### Fuera de alcance

- **Enlaces rápidos**: el ROADMAP los pone en Hoy, pero `add-quick-links` (2.2) aún no existe. Se
  añadirán como un bloque más cuando exista.
- **Deploy automático** (GitHub Actions + `CLOUDFLARE_API_TOKEN`): el ROADMAP lo asocia a este
  cambio, pero es configuración con secretos y no tiene nada que ver con la pantalla. Va en un
  `chore/` aparte que prepara la persona dueña.
- Próximas tareas (mañana en adelante) y tareas sin fecha: ya están en Tareas, y aquí harían ruido.
- Refresco automático mientras la pantalla está abierta (gastaría invocaciones).

## Capabilities

### New Capabilities

- `home`: el resumen de la pantalla Hoy.

## Impact

- `src/features/today/` (página, bloques y una función pura de selección con `now` inyectado).
- Reutiliza `useTasks`, `useNotes`, `groupTasks`, `TaskRow` y `useTaskDetail`, sin cambiarlos.
- Tests unitarios de la selección y de la página, y e2e en móvil y escritorio.
- `docs/ARCHITECTURE.md` (§ de la SPA) y `docs/PROGRESS.md`. El presupuesto de carga inicial lo
  comprueba la CI: Hoy es una sección `lazy()`, así que no debería moverlo.
