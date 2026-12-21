## ADDED Requirements

### Requirement: Presupuesto de la carga inicial

El JavaScript que el navegador descarga para pintar la primera pantalla (el script de entrada y
los módulos que precarga) SHALL pesar como máximo 200 KB comprimido con gzip. La CI SHALL
comprobarlo en cada PR y SHALL fallar si se supera.

#### Scenario: Build dentro del presupuesto

- **WHEN** la CI construye la app y mide la carga inicial
- **THEN** imprime el peso de cada fichero y el total
- **AND** el paso pasa si el total es de 200 KB o menos

#### Scenario: Build por encima del presupuesto

- **WHEN** un cambio hace que la carga inicial supere 200 KB comprimidos
- **THEN** el paso del presupuesto falla y el PR no puede pasar la CI
