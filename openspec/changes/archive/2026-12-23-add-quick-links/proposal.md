# Proposal

## Why

Cierra la Fase 2 (cambio **2.2**). Hay un puñado de webs que abro casi a diario desde el móvil y el
ordenador (el banco, el correo del trabajo, la intranet, el panel de Cloudflare...). Hoy las busco en
los marcadores de cada navegador, que no se sincronizan entre el móvil y el PC del trabajo. Si están en
Hoy, Nexus pasa a ser lo primero que abro también para eso. Hoy ya está preparada para sumar este
bloque (`add-home-dashboard`).

## What Changes

Aprobado por la persona dueña (2026-12-23):

- **Enlaces dentro de Más**, en `/more/links` (así Más queda marcada como sección activa). No se añade
  una quinta pestaña: la navegación sigue con cuatro secciones y Enlaces se gestiona poco; lo que se usa
  a diario es el bloque de Hoy.
- **Bloque "Enlaces" arriba del todo en Hoy**: una fila compacta con los enlaces en su orden, que se
  abren en una pestaña nueva. Arriba porque es para tocar y salir; el resto de Hoy no cambia.
- **Cada enlace tiene URL y título.** Si no se pone título, se usa el dominio. **Grupo opcional**
  (texto libre, por ejemplo "Trabajo") en vez de categorías gestionadas aparte: en la lista de
  Enlaces se agrupan por él, y en Hoy no se muestra.
- **Orden manual con "Subir" y "Bajar"** dentro de cada grupo, no con arrastrar: funciona igual con el dedo, el teclado y un
  lector de pantalla, y no añade ninguna dependencia.
- **Solo `http` y `https`.** Una URL `javascript:`, `data:` o sin esquema válido se rechaza en el
  cliente y en el Worker. Sin `https://` delante se añade al guardar.
- **Sin favicons de terceros**: cada enlace lleva la inicial del título en un círculo. Pedir iconos a
  otros dominios rompe la CSP (`img-src 'self' data:`) y le dice a terceros qué webs tengo guardadas.
- **La barra de captura crea un enlace estando en Enlaces**, como ya pasa con las notas: se pega una
  URL, se crea y se abre su detalle para ponerle título o grupo.
- **Editar y borrar** desde el detalle, con confirmación al borrar, como tareas y notas.
- **API** `GET`/`POST /api/links`, `PATCH`/`DELETE /api/links/:id` y `PUT /api/links/order` (el orden
  completo de una vez, para que subir y bajar no deje huecos ni empates).
- **Demo**: enlaces ficticios en la semilla y la API en memoria los atiende igual.

### Fuera de alcance

- Categorías como entidad propia, colores e iconos personalizados.
- Comprobar si un enlace sigue vivo, vistas previas o capturas de la web.
- Importar marcadores del navegador.
- Abrir los enlaces dentro de Nexus.

## Capabilities

### New Capabilities

- `quick-links`: crear, listar, ordenar, editar y borrar enlaces rápidos con URL, título y grupo
  opcional.

### Modified Capabilities

- `home`: Hoy muestra el bloque Enlaces encima del resto.
- `app-shell`: la barra de captura crea un enlace en la sección Enlaces.

## Impact

- **D1**: tabla `links` nueva (migración 0004, solo `CREATE TABLE` y un índice por `position`). La
  migración remota la hace la persona dueña **antes** del deploy.
- **Worker**: `routes/links.ts`, `services/links.ts`; `shared/links.ts` con el esquema, la
  normalización de la URL y el título por defecto.
- **SPA**: `features/links/` (lista, detalle, fila de Hoy), la ruta `/more/links` en su propio chunk y la
  entrada en Más. La carga inicial sube unos 2 kB (de 149,8 a 152,0 de 200): la normalización de la URL que usa la
  barra de captura está en `shared/link-url.ts`, sin zod.
- **Demo**: `src/demo/seed.ts` y `src/demo/api.ts`.
