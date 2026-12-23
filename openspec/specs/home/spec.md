# home Specification

## Purpose
La pantalla Hoy, con la que se abre Nexus: un resumen de solo lectura de lo que toca hoy (tareas
vencidas y que vencen hoy), de lo que va a sonar en las próximas 24 horas y de las notas fijadas,
desde el que se puede completar una tarea, abrir su detalle o ir a una nota.

## Requirements

### Requirement: Resumen del día en Hoy

La pantalla Hoy SHALL mostrar, debajo de la fecha y del marcador "Ahora", las tareas pendientes
vencidas, las que vencen hoy, las tareas con un aviso en las próximas 24 horas y hasta 5 notas
fijadas, cada grupo en su propio bloque con un título que indique cuántos elementos tiene. El día
SHALL calcularse en Europe/Madrid con la misma regla que la lista de tareas. Un bloque sin
elementos SHALL NOT mostrarse.

#### Scenario: Día con cosas pendientes

- **WHEN** hay una tarea vencida, una que vence hoy, una con aviso dentro de 3 horas y una nota fijada
- **THEN** Hoy muestra los bloques Vencidas, Hoy, Próximos avisos y Notas fijadas, en ese orden
- **AND** el bloque de avisos muestra la hora del aviso

#### Scenario: Aviso lejano

- **WHEN** el único aviso pendiente es dentro de 2 días
- **THEN** no aparece el bloque Próximos avisos

#### Scenario: Más de cinco notas fijadas

- **WHEN** hay 7 notas fijadas
- **THEN** se muestran 5 y un enlace "Ver todas" que lleva a Notas

#### Scenario: Nada pendiente

- **WHEN** no hay tareas vencidas ni de hoy, ni avisos en 24 h, ni notas fijadas
- **THEN** se muestra el estado vacío "Nada pendiente para hoy"

### Requirement: Actuar desde Hoy

Las filas de tareas en Hoy SHALL ser las mismas que en Tareas: completar con el check y abrir el
detalle al tocarlas. Una nota fijada SHALL abrir esa nota. Completar una tarea desde Hoy SHALL
quitarla del resumen sin recargar la pantalla.

#### Scenario: Completar desde Hoy

- **WHEN** se completa con el check una tarea del bloque Hoy
- **THEN** la tarea desaparece del bloque y queda como hecha en Tareas

#### Scenario: Abrir el detalle desde Hoy

- **WHEN** se toca una tarea del bloque Vencidas
- **THEN** se abre su detalle encima de Hoy, como hoja inferior en móvil o diálogo en escritorio

### Requirement: Estados del resumen

Mientras cargan los datos, cada bloque SHALL mostrar un esqueleto. Si falla la carga de las tareas o
de las notas, solo los bloques que dependen de ellas SHALL mostrar un error con un botón
"Reintentar", y el resto del resumen SHALL seguir visible.

#### Scenario: Fallan las notas

- **WHEN** la lista de notas no se puede cargar y la de tareas sí
- **THEN** los bloques de tareas se muestran con normalidad
- **AND** el lugar de Notas fijadas muestra el error con "Reintentar"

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
