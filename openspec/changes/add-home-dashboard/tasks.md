# Tasks

## 1. Selección

- [x] 1.1 `src/features/today/summary.ts`: `summarizeToday` (`design.md D1`). Tests: vencidas y de hoy en orden de la API; avisos solo en las próximas 24 h y ordenados; completadas fuera; máximo 5 fijadas con `morePinned`; cambio de día en Europe/Madrid.

## 2. Pantalla

- [ ] 2.1 Bloques Vencidas y Hoy con `TaskRow` y `openTask`; Próximos avisos con la hora; Notas fijadas con enlace y "Ver todas" (`D3`, `D4`).
- [ ] 2.2 Estados por bloque: esqueleto, error con "Reintentar" que no afecta al resto, y estado vacío global. Tests de la página.

## 3. End-to-end y cierre

- [ ] 3.1 `e2e/today.spec.ts` en móvil y escritorio: con una vencida, una de hoy, un aviso y una nota fijada se ven los cuatro bloques; completar desde Hoy la quita; sin datos, el estado vacío; sin scroll horizontal y con 44 px.
- [ ] 3.2 `docs/ARCHITECTURE.md` y `docs/PROGRESS.md`. Definición de hecho de `AGENTS.md §9`.
