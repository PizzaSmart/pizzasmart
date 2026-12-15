# T4-09 y T4-10 · Informe (área de base de datos)

## Alcance
- **T4-09** · Validar integridad de pedidos, precios históricos y consultas PostgreSQL.
- **T4-10** · Crear endpoint de estadísticas de productos más vendidos.

## Qué se revisó de lo entregado antes
| # | Hallazgo | Qué se hizo |
|---|---|---|
| 1 | La migración T4-09 (FK compuesta producto/variante) estaba solo en `migraciones/`; `esquema.sql` no la tenía, así que una base **nueva** quedaba distinta de una base migrada. | Se agregó a `esquema.sql` (idempotente, mismos nombres de restricción). |
| 2 | El backend asume un CHECK de correo en minúsculas («lo exige un CHECK») pero el esquema no lo tenía. | Se agregó a `esquema.sql` y a la migración (primero se pasan a minúsculas los correos existentes). |
| 3 | La restricción nueva no tenía prueba en `integridad_pedidos.sql`. | Casos nuevos BD-15 (variante de otro producto) y BD-16 (correo en mayúsculas). |
| 4 | BD-07 dejaba el precio subido dentro de la transacción (el detalle de BD-14 mostraba 48.900). | BD-07 restaura el precio al terminar. |
| 5 | Las carpetas nuevas `migraciones/` y `consultas/` no estaban cubiertas por la prueba de UTF-8; `T4-10_...sql` no traía `SET client_encoding`. | `test_sql_utf8.py` ahora recorre también esas carpetas y el archivo ya trae el `SET`. |
| 6 | T4-10 se había entregado solo como consulta SQL (`PREPARE`), pero la tarea pide un **endpoint**. | Se implementó `GET /api/v1/admin/estadisticas/productos-mas-vendidos` (solo ADMIN) con pruebas; la consulta SQL queda como referencia alineada. |
| 7 | El diagrama del modelo físico no mostraba la FK compuesta ni las reglas de T3-10 (índices únicos y triggers). | Diagrama y leyenda actualizados. |
| 8 | No había forma de detectar, sin base de datos, una consulta del backend que apunte a una columna que ya no existe. | `scripts/verificar_consultas.py` + `tests/test_consultas_sql.py`. |

La migración en sí (FK compuesta con `UNIQUE (producto_id, id)`), el script `validacion_t4_09.sql` y la consulta de T4-10 son correctos en su lógica.

## Qué cubre cada artefacto
- `database/migraciones/T4-09_integridad_pedidos.sql` · para una base existente (Neon). Idempotente.
- `database/pruebas/validacion_t4_09.sql` · solo lee; las anomalías deben ser 0 antes y después de migrar.
- `database/pruebas/integridad_pedidos.sql` · 16 casos; termina en ROLLBACK.
- `backend/app/modules/estadisticas/` · endpoint de T4-10 (contrato en `docs/contratos/api_sprint4_estadisticas.md`).
- `backend/scripts/verificar_consultas.py` · revisa tablas y columnas de todas las consultas del backend contra `esquema.sql`.

## Verificado al preparar el paquete (sin PostgreSQL ni FastAPI disponibles)
- `verificar_consultas`: **70 consultas** del backend y de `database/` revisadas contra el esquema nuevo → **0 problemas**; el revisor detecta tabla inexistente, columna inexistente, INSERT y UPDATE con columnas erróneas.
- Regla de codificación (UTF-8 sin BOM, sin CR, con `SET client_encoding`) → los **8 scripts SQL** cumplen, incluidas las carpetas nuevas.
- Lógica del servicio de estadísticas (ticket promedio con redondeo, posiciones, vacío, período invertido) → 5 pruebas pasan.
- Todo el código Python compila.

## Ejecución con PostgreSQL 16 sobre `develop` (14-dic-2026)
| Prueba | Comando | Resultado esperado | Resultado |
|---|---|---|---|
| Base nueva desde `esquema.sql` | ver INSTRUCCIONES, paso 3 | carga sin errores | ✔ carga sin errores (`inicializar_bd` sobre una base vacía) |
| `validacion_t4_09.sql` | `psql ... -f database/pruebas/validacion_t4_09.sql` | anomalías = 0 | ✔ 0 anomalías en las 7 reglas |
| `auditoria_tablas.sql` | `psql ... -f database/auditoria_tablas.sql` | ninguna línea FALLA/FALTA/REVISAR | ✔ ninguna línea FALLA/FALTA/REVISAR |
| `integridad_pedidos.sql` | `psql ... -f database/pruebas/integridad_pedidos.sql` | 16 de 16 OK | ✔ 16 de 16 OK, 0 fallas (también tras migrar) |
| Migración sobre una base antigua | ver INSTRUCCIONES, paso 4 | termina en COMMIT y la validación da 0 | ✔ termina sin errores (código 0); anomalías 0 antes y 0 después |
| Backend sin BD | `pytest` | todo pasa | ✔ 462 pasan, 104 se saltan (las que piden PostgreSQL) |
| Backend con BD | `TEST_DATABASE_URL=... pytest tests/test_estadisticas_bd.py` | todo pasa | ✔ 10 pasan (`test_estadisticas_bd.py`); con la suite completa y PostgreSQL: 566 pasan |

Valores esperados de `test_estadisticas_bd.py` con el seed del mockup: Pamplona 3 u. ($132.700), Margarita 3 u. ($98.700), Cuatro quesos 2 u. ($99.800), Vegetariana 2 u. ($73.800), Diablo 1 u. ($40.900); ventas entregadas $465.900; ticket promedio $116.475; 11 unidades; 6 pedidos.

## Neon (despliegue temporal del Sprint 2)
No se tocó. La migración y el esquema se aplican en el despliegue, con respaldo y autorización (ver INSTRUCCIONES, sección 6).

## Integración con `develop` (14-dic-2026)
- **Registrar el router.** El módulo `estadisticas` no estaba incluido en `backend/app/main.py`: se añadieron `from app.modules.estadisticas import router as estadisticas` y `api.include_router(estadisticas.router)`. Sin esas dos líneas la ruta responde 404.
- **`verificar_consultas.py` y los `WITH`.** El revisor marcaba como «tabla inexistente» el nombre temporal `vendidas` de la consulta de recomendaciones (`WITH vendidas AS (...)`). Ahora ignora los nombres definidos con `WITH nombre AS (`. Resultado: 69 consultas revisadas, 0 problemas.
- **Dos rutas de «más vendidos», con usos distintos.** `GET /recomendaciones/mas-vendidas` (público; lo usan el chat y el top 5 del panel) y `GET /admin/estadisticas/productos-mas-vendidas` (solo ADMIN; trae el resumen de ventas). No se pisan: son rutas y permisos distintos. Ver el contrato.
- **Base ya creada.** Quien tenga una base anterior debe correr antes `database/migraciones/T4-09_integridad_pedidos.sql` (pasa los correos a minúsculas y agrega la llave compuesta). En Neon, solo con respaldo y autorización.
