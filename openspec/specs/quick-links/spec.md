# quick-links Specification

## Purpose

Los enlaces rápidos: las webs que se abren a menudo, guardadas con su URL (solo `http` y `https`), un
título opcional y un grupo opcional, en un orden manual. Se gestionan en Más › Enlaces y se abren con
un toque desde Hoy.

## Requirements

### Requirement: Guardar enlaces rápidos

La aplicación SHALL permitir crear un enlace con una URL, un título opcional y un grupo opcional. La
URL SHALL usar `http` o `https`; si se escribe sin esquema SHALL guardarse con `https://` delante, y
cualquier otro esquema SHALL rechazarse tanto en el cliente como en el Worker con un mensaje que diga
por qué. Si el título está vacío SHALL mostrarse el dominio de la URL sin `www.`.

#### Scenario: Pegar una URL en Enlaces

- **WHEN** en la sección Enlaces se pega `https://www.ejemplo.com/panel` en la barra de captura y se envía
- **THEN** se crea un enlace con esa URL al final de la lista
- **AND** se muestra con el título "ejemplo.com" hasta que se le ponga otro
- **AND** se abre su detalle para editarlo

#### Scenario: URL sin esquema

- **WHEN** se guarda la URL `ejemplo.com`
- **THEN** el enlace queda guardado como `https://ejemplo.com`

#### Scenario: Esquema no permitido

- **WHEN** se intenta guardar `javascript:alert(1)` desde la app o directamente contra la API
- **THEN** no se guarda nada
- **AND** la app explica que solo se admiten direcciones web
- **AND** la API responde 400 con el código de validación de siempre

### Requirement: Lista de enlaces

La sección Enlaces, en `/more/links` y accesible desde Más, SHALL mostrar todos los enlaces en su orden
manual, agrupados por su grupo en el orden en que aparece cada grupo por primera vez, y los que no
tienen grupo al final. Cada fila SHALL mostrar la inicial del título, el título y el dominio, y
abrir la URL en una pestaña nueva sin dar acceso a la ventana de Nexus.

#### Scenario: Abrir un enlace

- **WHEN** se toca un enlace de la lista
- **THEN** la URL se abre en una pestaña nueva
- **AND** el enlace lleva `rel="noopener noreferrer"`

#### Scenario: Agrupados

- **WHEN** hay enlaces con los grupos "Trabajo" y "Casa" y uno sin grupo
- **THEN** la lista muestra el bloque del grupo que aparece antes en el orden, después el otro y al final los que no tienen grupo

#### Scenario: Sin enlaces

- **WHEN** no hay ningún enlace
- **THEN** se muestra un estado vacío que explica que basta con pegar una dirección en la barra

### Requirement: Ordenar enlaces

Cada enlace SHALL poder moverse un puesto arriba o abajo dentro de su grupo con botones "Subir" y "Bajar" de al menos
44 px, con actualización optimista. El nuevo orden SHALL enviarse completo y el Worker SHALL
rechazar un orden que no contenga exactamente los enlaces existentes.

#### Scenario: Subir un enlace

- **WHEN** se pulsa "Subir" en el tercer enlace
- **THEN** pasa a ser el segundo antes de que la API responda
- **AND** sigue en segundo lugar al recargar

#### Scenario: El primero no sube

- **WHEN** se mira el primer enlace de un grupo
- **THEN** su botón "Subir" está desactivado

#### Scenario: Orden incompleto

- **WHEN** se envía a la API un orden al que le falta un enlace o que trae uno que no existe
- **THEN** la API responde 400 y el orden guardado no cambia

### Requirement: Editar y borrar enlaces

El detalle de un enlace SHALL permitir cambiar la URL, el título y el grupo con las mismas reglas que
al crearlo, y borrarlo con confirmación.

#### Scenario: Borrar con confirmación

- **WHEN** se pulsa "Borrar" en el detalle de un enlace y se confirma
- **THEN** el enlace desaparece de Enlaces y de Hoy
