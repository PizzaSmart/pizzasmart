# PizzaSmart — Entrega integral académica

**Proyecto:** pizzería digital con catálogo, pedidos, asistente guiado y recomendaciones basadas en ventas.  
**Estudiantes:** 10 (PO1, PO2, SM y D01–D07). **Sprints:** 4 de una semana.

## Dónde empezar

1. `documentacion/00_SRS_PizzaSmart.md`: documento maestro, capítulos 1–29, control documental y anexos.
2. `documentacion/01_PRD_PizzaSmart.md`: producto, usuarios, requisitos, restricciones y pantallas.
3. `documentacion/02_TRD_PizzaSmart.md`: arquitectura, endpoints, flujos, base de datos y casos de prueba.
4. `planificacion/03_Plan_Scrum_Backlog.md`: Scrum, funciones de PO/SM/D01–D07, 11 HU, criterios de aceptación y 4 sprints.
5. `planificacion/04_Historias_y_Tareas.md`: **solo** historias y tareas; para entregar a los líderes.
6. `planificacion/06_Tareas_Scrum.csv`: tareas editables con responsable, horas, dependencias y estado.
7. `diagramas/00_Diagramas_Mermaid.md`: 12 flujos funcionales, arquitectura, estados, ER y despliegue.
8. `diagramas/*.png`: diagramas visuales; `*.svg` gráficos vectoriales y `*.mmd` fuentes editables.
9. `datos/`: scripts SQL de esquema, datos demo y consultas de prueba.

## Equipo

- **PO1:** único responsable de prioridad y aceptación de producto; **PO2:** apoyo delegado en requisitos y pruebas.
- **SM:** facilita Scrum, impedimentos y evidencias, sin considerarse desarrollador adicional.
- **D01 + D02:** diseño UX/UI. **D03 + D04:** frontend. **D05 + D06 + D07:** backend, base de datos y recomendaciones.

## Entregas de los cuatro sprints

| Sprint | Resultado funcional demostrable |
|---|---|
| 1 | Consultar catálogo, detalles, categorías y variantes almacenadas en PostgreSQL. |
| 2 | Carrito, pedido transaccional y acceso por roles. |
| 3 | Catálogo administrativo, estados de pedidos y recomendaciones verificadas por reglas. |
| 4 | Pruebas, correcciones, documentación y MVP integrado; LLM/panel top si se dispone de capacidad. |

## Datos y ejecución previstos

Se propone PostgreSQL para el diseño físico. Sobre una **base de datos vacía**, ejecutar en orden:

```sh
psql -d pizzasmart -f datos/esquema_postgresql.sql
psql -d pizzasmart -f datos/datos_demo.sql
psql -d pizzasmart -f datos/consultas_verificacion.sql
```

El modelo genera ocho tablas y registros demostrativos ficticios, pero **no incluye una aplicación implementada**. Las APIs y pantallas son especificaciones de desarrollo para los estudiantes, no componentes ya programados. El bootstrap seguro de usuarios internos debe implementarse en el Sprint 2; las claves no están incluidas en el SQL. No ejecutar el seed más de una vez en la misma BD sin limpiar datos.

## Alcance de IA

El MVP obligatorio incluye **motor de recomendación por reglas** y asistente guiado; el uso de una API de IA generativa externa es condicionado a autorización, clave y tiempo disponible. La IA externa nunca decide precios ni registra órdenes.

## Convenciones

`Debe`: compromiso de MVP; `Debería`: trabajo negociable; `Podría`: opcional. Los diseños son propuestas; deben validarse en Sprint Planning, Sprint Review y con los Product Owners.
