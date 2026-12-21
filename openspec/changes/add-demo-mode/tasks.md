# Tasks

## 1. API en memoria

- [ ] 1.1 `src/demo/store.ts`: estado, persistencia en `sessionStorage` y reinicio (`design.md D4`). Tests.
- [ ] 1.2 `src/demo/seed.ts`: datos de ejemplo relativos a `now` (`D3`). Tests: Hoy tiene los cuatro bloques con el seed.
- [ ] 1.3 `src/demo/api.ts`: tareas, avisos, notas, silencio nocturno, `me` y aviso de prueba, con los esquemas de `shared/` (`D2`). Test de contrato.

## 2. Build de demo

- [ ] 2.1 `src/lib/api.ts` con `fetch` de demo solo en modo `demo` (`D1`); `vite.config.ts` y `pnpm build:demo` → `dist/demo` (`D6`).
- [ ] 2.2 Banda "Modo demo", "Reiniciar demo" en Más y mensaje del aviso de prueba (`D5`). Tests.
- [ ] 2.3 `demo/wrangler.jsonc` y `_headers` (`D6`).

## 3. Garantías, e2e y cierre

- [ ] 3.1 Script y job de la CI (`D7`); el build normal no incluye `src/demo` y sigue en presupuesto.
- [ ] 3.2 e2e contra `dist/demo` en móvil y escritorio: Hoy lleno al entrar, crear y completar, recargar conserva, "Reiniciar demo" vuelve al inicio; ninguna petición sale de la página.
- [ ] 3.3 ADR-012 en `docs/ARCHITECTURE.md`, `README.md` (enlace a la demo) y `docs/PROGRESS.md`. Definición de hecho de `AGENTS.md §9`.
