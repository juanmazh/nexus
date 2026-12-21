# Design

## Context

La SPA habla con el Worker solo a través de `client = hc<AppType>("/")` (ADR-007). `hc` acepta un
`fetch` propio. Los e2e ya demuestran que la app funciona entera contra un stub en memoria
(`e2e/fixtures.ts`, con `page.route`).

## Decisions

### D1 · Sustituir el `fetch`, no la capa de datos

`src/lib/api.ts` pasa a `hc<AppType>("/", { fetch: demoFetch })` solo cuando
`import.meta.env.MODE === "demo"`, con un `import()` que Vite elimina del build normal. El resto de
la SPA (TanStack Query, mutaciones optimistas, errores) no sabe que está en demo. Alternativa
descartada: ejecutar el Hono real en el navegador con SQLite en WASM; sería más fiel, pero añade una
dependencia de cientos de KB y el contrato ya lo garantiza el tipo `AppType`.

### D2 · API en memoria con los esquemas compartidos

`src/demo/api.ts` enruta por método y ruta, valida con los esquemas de `shared/` y responde con la
forma de error `{ error: { code, message } }`. Reglas que replica: orden de la lista, `next_reminder_at`,
completar cancela avisos, máximo 10 avisos, título derivado de la primera línea de la nota y búsqueda
sin tildes (reutilizando `shared/notes.ts`). Un pequeño retardo (150 ms) para que se vean los
estados de carga y las actualizaciones optimistas.

Un test de contrato recorre los endpoints que usa la SPA y comprueba que la demo responde la misma
forma que el Worker para los casos principales.

### D3 · Datos de ejemplo relativos y ficticios

`src/demo/seed.ts` genera el estado a partir de `now`: vencida hace 2 días, dos para hoy (una con
aviso en 2 h), una periódica cada día, tres próximas, una sin fecha, y cuatro notas (dos fijadas, una
con lista y negrita). Ningún dato real (`AGENTS.md §6.5`).

### D4 · Persistencia en `sessionStorage`

Se guarda el estado entero tras cada escritura, bajo `nexus:demo`. Si el almacenamiento falla, la
demo sigue en memoria. "Reiniciar demo" borra la clave y recarga.

### D5 · Señales de demo

Banda superior de una línea ("Modo demo · los datos son de ejemplo" + enlace al repo), dentro de la
safe area y sin tapar la cabecera. `GET /api/me` devuelve `demo@nexus.example`. El aviso de prueba
responde con éxito y el panel muestra "En la demo no se envía nada a Telegram".

### D6 · Publicación (ADR-012)

`vite build --mode demo` sin `@cloudflare/vite-plugin` → `dist/demo/`. `demo/wrangler.jsonc`: Worker
`nexus-demo` **solo de assets** (sin `main`, sin bindings), `not_found_handling:
single-page-application`, con el mismo `_headers` (CSP) y `connect-src 'self'`. Coste 0 €: los
assets no consumen invocaciones. Sin Access: es público a propósito y no contiene nada privado.

### D7 · Garantía en la CI

Un job construye la demo y un script falla si algún chunk de `dist/demo` contiene la URL de la API
real o si falta la marca de demo. Además, el build normal se comprueba sin `src/demo` (el presupuesto
de bundle no debe moverse).

## Risks / Trade-offs

- **Dos implementaciones del contrato** (Worker y demo) pueden divergir. Mitigación: el tipo
  `AppType` obliga a la forma, el test de contrato cubre el comportamiento y, más adelante, los e2e
  pueden pasar a usar esta misma demo.
- Exponer el código de la SPA ya ocurre (repo público); la demo no añade superficie de ataque porque
  no tiene backend.
