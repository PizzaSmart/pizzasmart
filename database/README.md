# database

| Archivo | Para qué |
|---|---|
| `esquema.sql` | Esquema completo del Sprint 2 (10 tablas). Base **nueva**. Idempotente. |
| `migracion_sprint2.sql` | Solo si ya tenías la base del Sprint 1 (agrega columnas, tablas y CHECK). |
| `datos_demo.sql` | Datos **idénticos al mockup V6**. Borra y recarga las tablas (solo demo/beta). |
| `auditoria_tablas.sql` | T2-22: solo lee; tablas, restricciones, integridad, UTF-8 (cada bloque dice OK/FALLA). |
| `auditoria_triggers.sql` | T2-22: crea la tabla `auditoria` y los triggers que registran INSERT/UPDATE/DELETE en `pedidos`, `detalle_pedido`, `productos`, `variantes_producto`, `categorias` y `usuarios` (antes/después, usuario, fecha, IP y user-agent; nunca `password_hash`). Repetible. |
| `pruebas/integridad_pedidos.sql` | T2-10: 14 casos (totales, límites, duplicados, rollback, histórico). Termina en ROLLBACK. |
| `diagrama_modelo_fisico.png` / `.dot` | Diagrama del modelo físico del Sprint 2 (10 tablas). El `.dot` es el código fuente: se regenera con `dot -Tpng -Gdpi=110 diagrama_modelo_fisico.dot -o diagrama_modelo_fisico.png` (Graphviz). |

## Orden de carga (base nueva)
```bash
export PGCLIENTENCODING=UTF8          # Windows: antes, chcp 65001
psql -U postgres -h localhost -d pizzasmart -v ON_ERROR_STOP=1 -f database/esquema.sql
cd backend && python -m scripts.crear_usuarios --demo && cd ..     # el backend crea las 3 cuentas demo
psql -U postgres -h localhost -d pizzasmart -v ON_ERROR_STOP=1 -f database/datos_demo.sql
psql -U postgres -h localhost -d pizzasmart -v ON_ERROR_STOP=1 -f database/auditoria_triggers.sql   # T2-22: después del seed
psql -U postgres -h localhost -d pizzasmart -f database/auditoria_tablas.sql
psql -U postgres -h localhost -d pizzasmart -f database/pruebas/integridad_pedidos.sql
```
`datos_demo.sql` falla a propósito si todavía no existe `cliente@pizzasmart.co`.
Los `.sql` están en **UTF-8 sin BOM**. Roles: `CLIENTE`, `EMPLEADO`, `ADMIN`. Estados: `PENDIENTE`, `EN_PREPARACION`, `ENTREGADO`.
`python -m scripts.inicializar_bd` ya aplica `auditoria_triggers.sql` al final (el seed demo no queda auditado la primera vez; al repetir la carga demo sí se registran sus INSERT).
Auditoría y decisiones: `docs/sprint2/AUDITORIA_BD.md`.
