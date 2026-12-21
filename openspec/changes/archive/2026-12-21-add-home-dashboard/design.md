# Design

## Context

`TodayPage` es estático. Todo lo que necesita ya existe en la SPA:

- `useTasks("todo")` → lista ordenada por la API, cada fila con `next_reminder_at`.
- `groupTasks(tasks, now, tz)` → `overdue` / `today` / `upcoming` / `noDate`.
- `useNotes("")` → lista con `pinned`, fijadas primero.
- `TaskRow` y `useTaskDetail().openTask` → la misma fila y el mismo detalle que en Tareas.

## Decisions

### D1 · Una función pura decide qué se ve

`summarizeToday(tasks, notes, now, tz)` en `src/features/today/summary.ts` devuelve
`{ overdue, today, reminders, pinned, morePinned }`. `now` inyectado, como en `groupTasks`, para que
"hoy" y "próximas 24 h" sean deterministas en los tests. La página solo pinta lo que devuelve.

- `overdue` y `today`: tal cual de `groupTasks`, en el orden de la API.
- `reminders`: tareas con `next_reminder_at` en `[now, now + 24 h)`, ordenadas por esa hora. Una
  tarea vencida o de hoy con aviso aparece en los dos bloques: son preguntas distintas ("qué toca"
  y "qué me va a sonar").
- `pinned`: las 5 primeras con `pinned`; `morePinned` si hay más.

### D2 · Mismas claves de caché

Hoy usa exactamente `useTasks("todo")` y `useNotes("")`. Las mutaciones optimistas de Tareas (completar,
crear desde la barra) ya actualizan esa caché, así que Hoy refleja el cambio sin código nuevo.

### D3 · Estados por bloque

- Cargando: un `Skeleton` por bloque con la forma de dos filas.
- Error: el bloque muestra "No se han podido cargar …" y "Reintentar" (`refetch`), el resto sigue.
- Vacío: el bloque no se pinta. Si no se pinta ninguno y nada está cargando ni ha fallado, el
  `EmptyState` actual.

### D4 · Títulos de bloque

`h2` con el recuento ("Vencidas · 2"), para que un lector de pantalla pueda saltar de bloque en
bloque. Vencidas usa el mismo tratamiento de color que en Tareas; nada nuevo en la paleta.

## Risks / Trade-offs

- Dos consultas al abrir la app en vez de cero. Con caché compartida y `staleTime` actual, entrar
  después en Tareas o Notas no repite ninguna: el coste neto es el de abrir esas secciones.
- Una nota fijada muy larga de título: se trunca a una línea con `truncate`, como en Notas.
