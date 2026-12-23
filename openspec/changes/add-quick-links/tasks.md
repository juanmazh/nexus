# Tasks

## 1. Datos y API

- [ ] 1.1 `shared/links.ts`: esquema, normalización de la URL (solo `http`/`https`, `https://` por defecto) y título por defecto. Tests.
- [ ] 1.2 Migración 0004 `links` (id, url, title, group, position, created_at, updated_at) con Drizzle.
- [ ] 1.3 `services/links.ts` y `routes/links.ts`: CRUD y `PUT /api/links/order` que exige el conjunto exacto. Tests del Worker, incluidos 400 por esquema y por orden incompleto.

## 2. SPA

- [ ] 2.1 `features/links/`: hooks con TanStack Query y mutaciones optimistas (crear, editar, ordenar, borrar).
- [ ] 2.2 Página `/links` en su propio chunk: grupos, filas con inicial, Subir/Bajar, estado vacío, entrada en Más.
- [ ] 2.3 Detalle con `ResponsiveDialog`: URL, título, grupo, borrar con confirmación.
- [ ] 2.4 Barra de captura: en `/links` crea un enlace y abre su detalle.
- [ ] 2.5 Bloque Enlaces en Hoy, encima de Vencidas.

## 3. Demo, e2e y cierre

- [ ] 3.1 Enlaces ficticios en `src/demo/seed.ts` y rutas en `src/demo/api.ts`. Tests.
- [ ] 3.2 `e2e/links.spec.ts` en móvil y escritorio: pegar, ordenar, abrir con `noopener`, borrar, fila de Hoy sin scroll horizontal de página.
- [ ] 3.3 `pnpm check:bundle` (≤ +2 kB), docs (`ARCHITECTURE.md`, `PROGRESS.md`) y definición de hecho de `AGENTS.md §9`.
