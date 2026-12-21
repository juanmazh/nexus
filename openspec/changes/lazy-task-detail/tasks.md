# Tasks

## 1. Detalle bajo demanda

- [x] 1.1 `task-detail-context.tsx`: `loadTaskDetail()` memorizado que olvida la promesa si se rechaza, `lazy()` montado tras la primera apertura (`design.md D1`). Tests: no se renderiza antes de abrir; tras abrir, se queda montado.
- [x] 1.2 Precarga en reposo con `requestIdleCallback` y alternativa `setTimeout` (`D2`). Test con temporizadores falsos.
- [x] 1.3 Error boundary con toast y reintento en el siguiente `openTask` (`D3`). Test: el primer import falla → toast y la shell sigue; el segundo funciona.

## 2. Presupuesto vigilado

- [ ] 2.1 `scripts/check-bundle.mjs` y script `pnpm check:bundle` (`D4`).
- [ ] 2.2 Paso `Bundle budget` en el job `verify` de `.github/workflows/ci.yml`, después del build.

## 3. End-to-end y cierre

- [ ] 3.1 `e2e/tasks.spec.ts`: el chunk del detalle falla siempre → al tocar una fila sale el toast, sin scroll horizontal, y la navegación sigue; los e2e existentes del detalle, sin cambios.
- [ ] 3.2 `docs/DESIGN.md` (el presupuesto lo vigila la CI) y `docs/PROGRESS.md` con la medida final. Definición de hecho de `AGENTS.md §9`.
