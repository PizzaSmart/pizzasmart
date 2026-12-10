# T2-22 · Auditoría de tablas (esquema Sprint 2)

Se comparó el esquema con el mockup V6 y con las reglas del sprint. Verificado en `backend/tests/test_pedidos_bd.py` (necesita `TEST_DATABASE_URL`) y `test_sql_utf8.py`.

| Tabla | Filas demo | Cambios Sprint 2 | Restricciones clave |
|---|---|---|---|
| usuarios | 3 (las crea `crear_usuarios --demo`) | `rol` con CHECK (CLIENTE/EMPLEADO/ADMIN); las cuentas las crea el backend (scrypt) | `email` UNIQUE |
| categorias | 5 | `orden` (orden del menú) | `nombre` UNIQUE; «Postres» vacía a propósito |
| ingredientes | 22 | — | `nombre` UNIQUE, calorías ≥ 0 |
| productos | 7 | `disponible` (Navarra = activa pero no disponible) | `precio_base ≥ 0`; FK RESTRICT a categoría |
| productos_ingredientes | 28 | — | PK compuesta |
| variantes_producto | 21 | `diametro_cm`, `activo`; tamaños Personal/Mediana/Familiar | UNIQUE (producto, tamaño) |
| zonas_envio (nueva) | 4 | tarifas por distancia | `km_max > km_min` |
| cupones (nueva) | 2 | PIZZA10, PRIMERPEDIDO | porcentaje 1–100 |
| pedidos | 6 | email, entrega, zona (FK), pago, subtotal, cupón (código y %), descuento, envío | **`total = subtotal − descuento + envío`**, estado/entrega/pago con CHECK |
| detalle_pedido | 11 | `nombre_producto_historico`, `nombre_variante_historico` | cantidad 1–10; UNIQUE (pedido, tamaño) |

## Hallazgos y decisiones
1. **Rol sin CHECK** (pendiente del Sprint 1) → cerrado con CLIENTE / EMPLEADO / **ADMIN** (el contrato del frontend ya probado usa ADMIN, no ADMINISTRADOR).
2. **Tamaños** del Sprint 1 (Pequeña/Grande) no coincidían con el mockup → ahora Personal/Mediana/Familiar con ±$10.000/+$16.000.
3. **Totales sin garantía** → se agregó el CHECK de coherencia y la prueba que suma las líneas.
4. **Historia de precios**: se guardan nombre y precio en `detalle_pedido`; cambiar el catálogo no altera comprobantes (probado).
5. **Orden del menú** dependía del alfabeto → columna `orden`.
6. Pedidos de invitado: `usuario_id` sigue siendo opcional (`ON DELETE SET NULL`); los 5 pedidos de otras personas del mockup quedan como invitados.
7. IDs de pedido 1044, 1046–1050 (el 1045 no existe en el mockup); el próximo será **PS-1051**.
8. Límite conocido: `GET /cupones/{código}` es público; sin límite de intentos (aceptable para la beta).
9. UTF-8: los 3 `.sql` se validan sin BOM ni «Ã» (mojibake). En Windows usa `chcp 65001` / `PGCLIENTENCODING=UTF8`.

## Acuerdos con backend (revisión de código de T2-11/T2-12)
- `zona_envio` (texto) → **`zona_envio_id`** (FK a `zonas_envio`).
- Se añade **`email_cliente`** (sale de `usuarios.email`).
- Se conserva **`cupon_porcentaje`** (histórico: si el cupón cambia después, el pedido sigue explicado) con CHECK de que va junto al código.
- **`distancia_km` no existe**: la zona ya fija la tarifa; backend deja de insertarlo.
- Nombres históricos de línea: `nombre_producto_historico`, `nombre_variante_historico` (coherentes con `precio_unitario_historico`).
- `categorias.orden` y `variantes_producto.diametro_cm` se usan en el catálogo.
- Los usuarios los crea el backend; `datos_demo.sql` los exige y no los borra.

## Cómo repetir la auditoría
Automático: `psql -U postgres -h localhost -d pizzasmart -f database/auditoria_tablas.sql` y
`-f database/pruebas/integridad_pedidos.sql` (T2-10; termina en ROLLBACK, no deja datos).
A mano:
```sql
SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1;       -- 10 tablas
SELECT conname, conrelid::regclass FROM pg_constraint WHERE contype='c' ORDER BY 2;            -- CHECKs
SELECT p.id FROM pedidos p JOIN detalle_pedido d ON d.pedido_id=p.id
GROUP BY p.id HAVING p.subtotal <> SUM(d.cantidad*d.precio_unitario_historico);                -- debe dar 0 filas
```

## Resultado de la verificación (28/11/2026, PostgreSQL local, base `pizzasmart_verif`)
- `esquema.sql` y `datos_demo.sql` cargan sin errores y se pueden ejecutar dos veces seguidas.
- `auditoria_tablas.sql`: 10 tablas OK · UTF8 OK · 6 reglas de integridad con 0 filas malas · 0 textos corruptos · roles válidos.
- `pruebas/integridad_pedidos.sql`: **11 de 11 casos OK, 0 fallas**; el rollback deja los pedidos en 6.
- La prueba de integridad (casos `BD-01` a `BD-14`) pasó de 11 a **14 casos** (se agregaron pedido atómico con código, variante inactiva y precio cambiado); falta volver a ejecutarla.
- El diagrama `database/diagrama_modelo_fisico.png` se actualizó a las 10 tablas del Sprint 2.
- Aún NO verificado contra la base desplegada (T2-20) ni con el `crear_usuarios` real del backend.

## T2-22 · Registro de cambios: tabla `auditoria` y triggers
`database/auditoria_triggers.sql` (repetible) crea la tabla `auditoria` y un trigger `AFTER INSERT OR UPDATE OR DELETE` por fila en
`pedidos`, `detalle_pedido`, `productos`, `variantes_producto`, `categorias` y `usuarios`.

| Columna | Contenido |
|---|---|
| `tabla`, `fila`, `accion` | tabla afectada, `id` del registro y operación (INSERT / UPDATE / DELETE) |
| `datos_antiguos`, `datos_nuevos` | fila completa en JSONB antes y después (sin `password_hash`) |
| `usuario_id` | quién lo hizo; `NULL` si el cambio no vino de la API (psql, scripts) |
| `fecha`, `ip`, `user_agent`, `detalle` | cuándo, desde dónde, con qué navegador y notas (p. ej. «password_hash modificado») |

- **Usuario, IP y user-agent:** `usuario_actual` (backend/app/modules/auth/dependencias.py) los deja en la conexión con `set_config('app.usuario_id' | 'app.ip' | 'app.user_agent', ...)`; el trigger los lee. `login` (rehash) y `registro` también los fijan. La IP sale de `X-Forwarded-For` o de la conexión: es informativa, no prueba forense.
- **Un dato de contexto inválido nunca impide el cambio** (queda NULL). Un `UPDATE` sin cambios reales no se registra. `TRUNCATE` (lo usa `datos_demo.sql`) no dispara triggers por fila.
- **`password_hash`:** nunca se guarda; si cambia, `detalle` lo anota sin el valor.
- **Pruebas:** `backend/tests/test_auditoria_bd.py` (PostgreSQL real, incluye casos por la API) y `test_auditoria_contexto.py`.
- **Aplicarlo:** `python -m scripts.inicializar_bd` lo aplica al final; a mano: `psql ... -v ON_ERROR_STOP=1 -f database/auditoria_triggers.sql`.
- `database/auditoria_tablas.sql` sigue siendo la auditoría de solo lectura (UTF-8, 10 tablas, integridad) y no cambia.
