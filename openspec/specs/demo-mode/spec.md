# demo-mode Specification

## Purpose
La demo pública de Nexus: la misma app, sin backend ni autenticación, con una API en memoria
dentro del navegador y datos de ejemplo ficticios, para que cualquiera pueda probarla sin cuenta y
sin que exista ningún dato real que exponer.

## Requirements

### Requirement: Demo pública sin backend

El build de demo SHALL funcionar sin Worker, sin base de datos y sin autenticación, respondiendo a
todas las peticiones de la SPA con una API en memoria dentro del navegador. La demo SHALL NOT hacer
ninguna petición de red a una API ni contener datos reales.

#### Scenario: Ninguna petición sale de la página

- **WHEN** se abre la demo y se crea, completa y edita una tarea, y se crea una nota
- **THEN** ninguna petición a `/api` llega a la red

#### Scenario: Validación real

- **WHEN** en la demo se guarda una tarea con el título en blanco
- **THEN** se muestra el mismo mensaje de error que en la app real

### Requirement: Datos de ejemplo

Al entrar por primera vez, la demo SHALL contener tareas, avisos y notas ficticios fechados respecto
al momento actual, de modo que Hoy muestre tareas vencidas, de hoy, próximos avisos y notas fijadas.

#### Scenario: Primera visita

- **WHEN** se abre la demo en una pestaña nueva
- **THEN** Hoy muestra los bloques Vencidas, Hoy, Próximos avisos y Notas fijadas

### Requirement: Cambios de la sesión

Los cambios hechos en la demo SHALL conservarse al recargar la página y SHALL desaparecer al cerrar
la pestaña. Más SHALL ofrecer "Reiniciar demo", que vuelve a los datos de ejemplo.

#### Scenario: Recargar

- **WHEN** se completa una tarea y se recarga la página
- **THEN** la tarea sigue completada

#### Scenario: Reiniciar

- **WHEN** se pulsa "Reiniciar demo" en Más
- **THEN** la demo vuelve a los datos de ejemplo iniciales

### Requirement: La demo se identifica como tal

La demo SHALL mostrar en todas las pantallas una banda que diga que es una demo con datos de
ejemplo, con un enlace al repositorio, sin tapar la cabecera ni la barra de captura y sin causar
scroll horizontal a 360 px. El aviso de prueba de Telegram SHALL indicar que en la demo no se envía nada.

#### Scenario: Banda en móvil

- **WHEN** se abre cualquier sección de la demo a 360 px
- **THEN** la banda de demo es visible, la barra de captura también y no hay scroll horizontal
