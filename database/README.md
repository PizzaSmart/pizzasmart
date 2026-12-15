# database

| Archivo | Para qué |
|---|---|
| `esquema.sql` | Esquema completo vigente (10 tablas, con las reglas de T3-10 y T4-09). Base **nueva**, y también se puede volver a ejecutar sobre una base existente (idempotente). |
| `migracion_sprint2.sql` | Solo si ya tenías la base del Sprint 1 (agrega columnas, tablas y CHECK). |
| `datos_demo.sql` | Datos **idénticos al mockup V4**. Borra y recarga las tablas (solo demo/beta). |
| `auditoria_tablas.sql` | T2-22: solo lee; tablas, restricciones, integridad, UTF-8 (cada bloque dice OK/FALLA). |
| `migraciones/T4-09_integridad_pedidos.sql` | T4-09: para una base **ya existente** (p. ej. Neon). Agrega la FK compuesta producto/variante de cada línea y el CHECK del correo en minúsculas. Idempotente. Haz respaldo antes. |
| `pruebas/validacion_t4_09.sql` | T4-09: solo lee. Cuenta anomalías de pedidos, líneas y precios históricos (todas deben ser 0). Úsalo **antes y después** de migrar. |
| `pruebas/integridad_pedidos.sql` | T2-10 / T4-09: 16 casos (totales, límites, duplicados, rollback, histórico, variante de otro producto, correo). Termina en ROLLBACK. |
| `consultas/T4-10_productos_mas_vendidos.sql` | T4-10: consulta de referencia (PREPARE) de los productos más vendidos. El endpoint del backend aplica la misma regla. |
| `diagrama_modelo_fisico.png` / `.dot` | Diagrama del modelo físico del Sprint 2 (10 tablas). El `.dot` es el código fuente: se regenera con `dot -Tpng -Gdpi=110 diagrama_modelo_fisico.dot -o diagrama_modelo_fisico.png` (Graphviz). |

## Orden de carga (base nueva)
```bash
export PGCLIENTENCODING=UTF8          # Windows: antes, chcp 65001
psql -U postgres -h localhost -d pizzasmart -v ON_ERROR_STOP=1 -f database/esquema.sql
cd backend && python -m scripts.crear_usuarios --demo && cd ..     # el backend crea las 3 cuentas demo
psql -U postgres -h localhost -d pizzasmart -v ON_ERROR_STOP=1 -f database/datos_demo.sql
psql -U postgres -h localhost -d pizzasmart -f database/auditoria_tablas.sql
psql -U postgres -h localhost -d pizzasmart -f database/pruebas/integridad_pedidos.sql
```
`datos_demo.sql` falla a propósito si todavía no existe `cliente@pizzasmart.co`.
Los `.sql` están en **UTF-8 sin BOM**. Roles: `CLIENTE`, `EMPLEADO`, `ADMIN`. Estados: `PENDIENTE`, `EN_PREPARACION`, `ENTREGADO`.
Auditoría y decisiones: `docs/sprint2/AUDITORIA_BD.md`. Informe de T4-09/T4-10: `docs/evidencias/sprint4/T4-09_T4-10_informe.md`.

## Base existente (p. ej. Neon): primero respaldo y revisión, después migración
```bash
pg_dump "$DATABASE_URL" -Fc -f ../respaldo_antes_t4_09.dump        # NUNCA subir el respaldo al repo
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/pruebas/validacion_t4_09.sql   # anomalías = 0 antes de migrar
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migraciones/T4-09_integridad_pedidos.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/pruebas/validacion_t4_09.sql   # y otra vez después
```
`database/esquema.sql` ya incluye lo mismo: una base nueva no necesita la migración.
