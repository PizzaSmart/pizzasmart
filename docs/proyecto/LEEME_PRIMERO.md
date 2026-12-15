# PizzaSmart | Paquete académico organizado

**Versión:** 1.1 · **Fecha:** 27 de octubre de 2026 · **Equipo:** 10 estudiantes (PO1, PO2, SM, D01-D07) · **Duración:** 4 sprints semanales.

Este paquete conserva el material del proyecto PizzaSmart y reorganiza los archivos en las nueve carpetas solicitadas. Incorpora tres documentos Word nuevos con las historias de usuario y las tareas; todo el contenido de trabajo anterior se conserva.

| Carpeta | Material |
|---|---|
| `01_SRS` | Especificación completa del sistema, en Word y Markdown. |
| `02_PRD` | Product Requirements Document: alcance, usuarios, producto y aceptación. |
| `03_TRD` | Technical Requirements Document: arquitectura, contratos API y calidad. |
| `04_Historias_y_Tareas` | **00_Historias_y_Tareas_Consolidado.docx**; **01_Historias_de_Usuario.docx**; **02_Tareas_por_Sprint.docx**; fuente Markdown y CSV editable. |
| `05_Scrum` | Plan Scrum, backlog, ceremonias y cuatro sprints. |
| `06_Flujos` | Flujos funcionales F-01 a F-12, BPMN y diagramas asociados; documento Word de flujos y datos. |
| `07_Base_de_Datos` | DDL, datos de demostración, consultas SQL y diagramas entidad-relación. |
| `08_Diagramas` | Diagrama general, arquitectura, casos de uso, despliegue y fuentes Mermaid. Copia de diagramas ER para consulta. |
| `09_Anexos` | Matriz de trazabilidad y auditoría de la entrega anterior. |

## Documento solicitado: historias de usuario y tareas

1. `04_Historias_y_Tareas/00_Historias_y_Tareas_Consolidado.docx`: un solo Word editable con historias y tareas, separado del SRS.
2. `04_Historias_y_Tareas/01_Historias_de_Usuario.docx`: solo historias, para revisión de requisitos y Product Owners.
3. `04_Historias_y_Tareas/02_Tareas_por_Sprint.docx`: solo tareas con entregables, responsables, horas y dependencias.
4. `04_Historias_y_Tareas/06_Tareas_Scrum.csv`: tabla plana para importar en un tablero (Trello, Jira, etc.).

**Distribución:** D01 y D02 diseñan; D03 y D04 frontend; D05, D06 y D07 backend, base de datos e IA. PO1 ordena y acepta el backlog y PO2 apoya; SM facilita.

**Compromiso MVP:** catálogo + carrito + pedido + panel interno + recomendación guiada por reglas. HU-10 y HU-11 son de prioridad «Debería» y su ejecución depende de la capacidad y disponibilidad de proveedores externos. Los archivos representan especificaciones, diagramas y scripts de base de datos; **no incluyen la aplicación desarrollada**.

**Scripts de datos (PostgreSQL, base vacía):**

```
psql -d pizzasmart -f 07_Base_de_Datos/esquema_postgresql.sql
psql -d pizzasmart -f 07_Base_de_Datos/datos_demo.sql
psql -d pizzasmart -f 07_Base_de_Datos/consultas_verificacion.sql
```

Las credenciales no se entregan en el paquete. El código JavaScript/React, los servicios API y el chatbot deben implementarse durante los sprints.
