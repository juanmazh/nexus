# Proposal

## Why

Nexus es el proyecto más sólido del portfolio, pero **nadie fuera de la persona dueña puede verlo**:
la app está tras Cloudflare Access y sus datos son personales. Un enlace a GitHub y unas capturas no
transmiten lo que importa (mobile-first, captura rápida, detalle en hoja inferior, avisos). Hace
falta una versión que cualquiera pueda abrir en su móvil, tocar sin miedo y que no exponga nada real.

## What Changes

- **Build de demo** (`pnpm build:demo`): la misma SPA, con el cliente RPC apuntando a una **API en
  memoria dentro del navegador** en vez de al Worker. Nada sale a la red: no hay Worker, D1, Access
  ni secretos.
- **API en memoria** (`src/demo/`): implementa los mismos endpoints que usa la SPA (tareas, avisos,
  notas, silencio nocturno, `me`, aviso de prueba) validando con **los mismos esquemas de
  `shared/`** que el Worker, así que los errores de formulario son los reales.
- **Datos de ejemplo ficticios** relativos a "ahora" (una vencida, dos para hoy, avisos en las
  próximas horas, notas fijadas con Markdown), para que Hoy se vea lleno al entrar.
- **Los cambios viven en `sessionStorage`**: sobreviven a recargar, y cerrar la pestaña vuelve al
  estado inicial. Un botón "Reiniciar demo" en Más lo hace a mano.
- **Banda "Modo demo"** fija y discreta, con enlace al repositorio, para que nadie la confunda con
  la app real. El aviso de prueba de Telegram dice que en la demo no se envía nada.
- **Publicación como sitio estático aparte** (`demo/wrangler.jsonc`, Worker solo de assets, sin
  `main`), en `nexus-demo.juanmazh-dev.workers.dev`. Requiere **ADR-012**, porque ADR-001 dice "un
  único Worker". El deploy lo hace la persona dueña.

### Fuera de alcance

- La landing pública (`add-landing`): enlazará a esta demo; es el siguiente cambio.
- Que los e2e usen esta misma API en memoria en lugar de `e2e/fixtures.ts`: tendría sentido (una
  sola implementación del stub), pero es un refactor de la suite y va aparte.
- Dominio propio (fase 3).

## Capabilities

### New Capabilities

- `demo-mode`: la versión pública de demostración y sus garantías (sin red, sin datos reales).

## Impact

- `src/lib/api.ts`: el `fetch` del cliente se elige en tiempo de build con `import.meta.env.MODE`.
- `src/demo/` (nuevo): API en memoria, datos de ejemplo y almacenamiento. Solo entra en el build de demo.
- Banda de demo en la shell y "Reiniciar demo" en Más, solo en modo demo.
- `vite.config.ts` (modo `demo` sin el plugin de Cloudflare, salida en `dist/demo`), `package.json`,
  `demo/wrangler.jsonc` y un job de la CI que construye la demo y comprueba que no contiene llamadas a `/api`.
- `docs/ARCHITECTURE.md` (ADR-012) y `docs/PROGRESS.md`.
