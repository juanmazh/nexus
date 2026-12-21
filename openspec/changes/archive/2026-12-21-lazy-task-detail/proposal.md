# Proposal

## Why

La carga inicial de la app está **en el límite** del presupuesto de `docs/DESIGN.md` (≤ 200 kB de JS
comprimido): el build de `main` pesa **198,4 kB** con gzip-9 y **~200,7 kB** según el informe de
Vite (entrada + los tres chunks que precarga). Desde `open-detail-on-capture`, el detalle de la tarea vive en la shell
(`TaskDetailProvider`), así que su formulario, la sección de avisos, los esquemas Zod y el
`Drawer`/`Dialog` de Base UI se descargan para pintar cualquier sección, aunque no se abra ninguna
tarea. En un móvil con mala cobertura eso es tiempo de arranque que no aporta nada, y la siguiente
funcionalidad (el dashboard de Hoy) no tiene sitio.

Además, el presupuesto solo se ha vigilado midiendo a mano en `PROGRESS.md`, y llegó al límite sin que
nada avisara.

## What Changes

- **El detalle de la tarea se carga bajo demanda**: la shell sigue montando el provider, pero el
  panel es un chunk aparte. Se precarga cuando el navegador está libre tras el primer pintado, de
  modo que al tocar una fila o capturar una tarea normalmente ya está en memoria. Prototipo medido:
  carga inicial de **~200,7 KB a ~151 KB** (−25 %), con 105 e2e y 519 tests en verde sin tocarlos.
- **Si el chunk falla** (deploy con la app abierta): se aplica la recarga única de
  `reload-on-stale-chunk`; si aun así falla, un toast en español lo dice y el siguiente toque lo
  reintenta. La shell nunca se cae.
- **El presupuesto pasa a comprobarse en la CI**: un script lee `dist/client/index.html`, suma el
  JS que el navegador descarga al arrancar (entrada + `modulepreload`) comprimido con gzip y falla
  por encima de 200 KB. Va en el job `verify`, después del build.

### Fuera de alcance

- Reducir el chunk de entrada (React, React Router, TanStack Query, Base UI): no hace falta para
  volver al presupuesto con margen.
- Cambiar cómo se ve o se comporta el detalle.

## Capabilities

### Modified Capabilities

- `app-shell`: se añade el presupuesto de carga inicial como requisito comprobable.
- `tasks`: el detalle se abre igual aunque su código llegue bajo demanda, y su fallo de carga no
  rompe la shell.

## Impact

- `src/features/tasks/task-detail-context.tsx` (carga diferida, precarga en reposo y recuperación).
- `scripts/check-bundle.mjs` (nuevo), script `pnpm check:bundle` y un paso en `.github/workflows/ci.yml`.
- Tests unitarios del provider y un e2e del fallo de carga.
- `docs/DESIGN.md §` del presupuesto (deja de ser "orientativo": lo vigila la CI) y `docs/PROGRESS.md`.
