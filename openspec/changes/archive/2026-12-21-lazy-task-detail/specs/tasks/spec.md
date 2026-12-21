## ADDED Requirements

### Requirement: El detalle se carga bajo demanda

El código del detalle de la tarea SHALL NOT formar parte de la carga inicial de la app. SHALL
precargarse cuando el navegador esté libre tras el primer pintado y SHALL abrirse igual que hasta
ahora al tocar una fila o al capturar una tarea. Si su código no se puede descargar, la app SHALL
avisar con un toast en español, SHALL mantener la shell utilizable y SHALL volver a intentarlo la
siguiente vez que se abra una tarea.

#### Scenario: Abrir el detalle

- **WHEN** se toca una fila o se captura una tarea
- **THEN** el detalle se abre como hoja inferior en móvil o diálogo en escritorio, como hasta ahora

#### Scenario: El código del detalle no llega

- **WHEN** se toca una fila y el fichero del detalle no se puede descargar
- **THEN** se muestra un toast que dice que no se ha podido abrir la tarea
- **AND** la navegación y la barra de captura siguen disponibles
- **AND** al volver a tocar una fila se intenta descargar de nuevo
