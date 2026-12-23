## ADDED Requirements

### Requirement: Enlaces en Hoy

Si hay enlaces, Hoy SHALL mostrar un bloque "Enlaces" encima de Vencidas, debajo del marcador
"Ahora", con todos los enlaces en su orden manual como una fila compacta de elementos de al menos
44 px que se abren en una pestaña nueva, y un enlace a la sección Enlaces para gestionarlos. El
bloque SHALL NOT contar para el estado vacío "Nada pendiente para hoy" ni mostrarse si no hay
enlaces.

#### Scenario: Hoy con enlaces

- **WHEN** hay tres enlaces y una tarea vencida
- **THEN** Hoy muestra el bloque Enlaces con los tres en su orden y después Vencidas

#### Scenario: Solo enlaces

- **WHEN** hay enlaces pero nada pendiente
- **THEN** se ven el bloque Enlaces y el estado vacío "Nada pendiente para hoy"

#### Scenario: Muchos enlaces en el móvil (360 px)

- **WHEN** hay 12 enlaces a 360 px de ancho
- **THEN** la fila se desplaza en horizontal dentro del bloque
- **AND** la página no tiene scroll horizontal
