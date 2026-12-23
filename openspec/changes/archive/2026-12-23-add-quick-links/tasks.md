# Tasks

## 1. Datos y API

- [x] 1.1 `shared/links.ts`: esquema, normalización de la URL (solo `http`/`https`, `https://` por defecto) y título por defecto. Tests.
- [x] 1.2 Migración 0004 `links` (id, url, title, group, position, created_at, updated_at) con Drizzle.
- [x] 1.3 `services/links.ts` y `routes/links.ts`: CRUD y `PUT /api/links/order` que exige el conjunto exacto. Tests del Worker, incluidos 400 por esquema y por orden incompleto.

## 2. SPA

- [x] 2.1 `features/links/`: hooks con TanStack Query y mutaciones optimistas (crear, editar, ordenar, borrar).
- [x] 2.2 Página `/more/links` en su propio chunk: grupos, filas con inicial, Subir/Bajar, estado vacío, entrada en Más.
- [x] 2.3 Detalle con `ResponsiveDialog`: URL, título, grupo, borrar con confirmación.
- [x] 2.4 Barra de captura: en `/more/links` crea un enlace y abre su detalle.
- [x] 2.5 Bloque Enlaces en Hoy, encima de Vencidas.

## 3. Demo, e2e y cierre

- [x] 3.1 Enlaces ficticios en `src/demo/seed.ts` y rutas en `src/demo/api.ts`. Tests.
- [x] 3.2 `e2e/links.spec.ts` en móvil y escritorio: pegar, ordenar, abrir con `noopener`, borrar, fila de Hoy sin scroll horizontal de página.
- [x] 3.3 `pnpm check:bundle` (+2,2 kB: 152,0), docs (`ARCHITECTURE.md`, `PROGRESS.md`) y definición de hecho de `AGENTS.md §9`.
