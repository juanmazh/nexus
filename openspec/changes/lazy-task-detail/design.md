# Design

## Context

`TaskDetailProvider` (en `AppShell`) importa `TaskDetailSheet` de forma estática. Vite mete así en
el grafo inicial el formulario, `RemindersSection`, los esquemas de `@shared/tasks`, `ResponsiveDialog`
con `Drawer` y `Dialog`, y sus dependencias. Medido sobre `main` (`77ce1d2`):

| | Antes | Prototipo |
|---|---|---|
| JS inicial (gzip, informe de Vite) | ~200,7 kB | ~151 kB |
| JS inicial (gzip-9, `check:bundle`) | 198,4 kB | 149,7 kB |
| Chunk del detalle | — | 24,6 KB (+ 23,8 KB de esquemas compartidos) |

## Decisions

### D1 · `lazy()` montado solo después de la primera apertura

El provider guarda `hasOpened`. Hasta la primera llamada a `openTask` no se renderiza el panel; a
partir de ahí se queda montado dentro de un `Suspense` con `fallback={null}`, igual que hoy, para
que la animación de cierre y el foco de Base UI se comporten como ahora. Montarlo solo cuando
`task !== null` cortaría la animación de cierre.

### D2 · Precarga en reposo

Tras montar la shell, `requestIdleCallback` (con `setTimeout` de 2 s donde no exista) llama al mismo
`import()`. El primer pintado no espera al chunk, pero en el uso normal ya está descargado cuando
se toca una fila o se captura. El `import()` se memoriza en una función `loadTaskDetail()`, que
usan tanto la precarga como `lazy()`.

### D3 · Recuperación si el chunk no llega

`lazy()` cachea para siempre una promesa rechazada, así que no basta con reintentar el render.
`loadTaskDetail()` olvida la promesa si se rechaza, y un *error boundary* propio alrededor del
`Suspense`:

1. muestra un toast "No se ha podido abrir la tarea. Inténtalo de nuevo." con el `ToastHost`
   existente;
2. cierra el detalle (`task = null`) y recrea el componente `lazy()` para que el siguiente
   `openTask` vuelva a pedir el chunk.

Antes de llegar aquí ya ha actuado `vite:preloadError` (`reload-on-stale-chunk` D1): este camino es
solo para cuando la recarga no procede (sin conexión o recién recargada).

### D4 · Presupuesto en la CI

`scripts/check-bundle.mjs` (Node, sin dependencias): lee `dist/client/index.html`, toma el
`<script type="module" src>` y cada `<link rel="modulepreload">`, comprime cada fichero con
`zlib.gzipSync` (nivel 9) y suma. Imprime la tabla y sale con código 1 por encima de
**200 000 bytes** (kB decimales, la unidad que imprime Vite y que siempre ha usado `PROGRESS.md`). Se ejecuta con `pnpm check:bundle` en el job `verify`, después de `pnpm build`.
Se mide con gzip y no brotli porque es lo que publicaba `PROGRESS.md` y lo que muestra Vite.

## Risks / Trade-offs

- **Primera apertura sin precarga** (por ejemplo, tocar una fila en el primer segundo): ~25 KB más
  de red antes de ver el panel. En 4G es imperceptible; en una red muy mala puede tardar algo. Se
  acepta frente a cargar ese código siempre.
- La medición en CI con gzip-9 puede diferir unas décimas de KB de la de Vite; el umbral tiene
  margen de sobra (~49 KB).
