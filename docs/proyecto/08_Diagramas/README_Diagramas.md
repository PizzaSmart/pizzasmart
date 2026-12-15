# Diagramas de PizzaSmart

Los archivos **.mmd** son diagramas Mermaid editables. `00_Diagramas_Mermaid.md` contiene todos los flujos F-01 a F-12 y D-01 a D-07.

Las representaciones **.png** y **.svg** son versiones visuales preparadas para insertar en informes:

- `er_conceptual`: entidades y cardinalidades del modelo conceptual.
- `er_pizzasmart`: ER lógico completo con ocho tablas (diseño original; ver Anexo A para `zonas_envio`, `cupones` y `auditoria`).
- `er_catalogo`: vista lógica catálogo, variantes e ingredientes.
- `er_pedidos`: vista lógica de pedidos y usuarios internos.
- `arquitectura_componentes`: frontend, backend modular, BD y LLM opcional.
- `flujo_pedido`: persistencia transaccional del pedido y gestión de 409.
- `flujo_recomendacion`: selección de candidatos verificados y fallback.
- `estados_pedido`: estados permitidos.
- `casos_de_uso`: permisos por actor y módulos.

`PB-04_Compra_Atencion.bpmn` incluye un **modelo BPMN 2.0 intercambiable** para abrir en un modelador y mejorar visualmente carriles y conectores; el XML está pensado como una base editable, no como una simulación ejecutable. Para las versiones finales del proceso de negocio, utilizar el modelo junto con F-04/F-08.

**Nota:** diagramas conceptuales de datos no sustituyen las restricciones reales de `../datos/esquema_postgresql.sql`. Las tablas `usuarios` y `pedidos` carecen de relación FK intencionalmente.
