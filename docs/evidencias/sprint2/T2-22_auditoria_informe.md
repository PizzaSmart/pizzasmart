# T2-22 · Auditoría de tablas (tabla `auditoria` + triggers) — corrección tras revisión del profesor

## Qué observó el profesor
La tarea T2-22 (#100) pedía una tabla `auditoria` con: tabla, operación, id del registro, datos anteriores y posteriores, usuario y fecha, más triggers en `pedidos`, `detalle_pedido`, `productos`, `variantes_producto`, `categorias` y `usuarios`, **sin guardar `password_hash`**. Lo entregado en Sprint 2 fue `database/auditoria_tablas.sql`, un script que **verifica** las tablas, y `docs/sprint2/AUDITORIA_BD.md` (revisión del esquema). Eso no cumplía el entregable.

## Corrección (ya en `develop`)
El entregable pedido se construyó en **T4-17** (`database/auditoria_triggers.sql`, commit "auditoria con usuario, IP y user-agent"). Este informe lo vincula formalmente a T2-22 y adjunta evidencia ejecutada (`T2-22_auditoria_triggers_salida.txt`, PostgreSQL 16, 14-dic-2026).

| Requisito de T2-22 | Cumplimiento | Evidencia |
|---|---|---|
| Tabla con tabla, operación, id de registro | columnas `tabla`, `accion` (INSERT/UPDATE/DELETE), `fila` | salida §1 |
| Datos anteriores y posteriores | `datos_antiguos`, `datos_nuevos` (jsonb) | salida §1 |
| Usuario y fecha | `usuario_id`, `fecha` (además `ip`, `user_agent`, `detalle`) | salida §1 |
| Triggers en las 6 tablas | `trg_auditoria_{categorias,detalle_pedido,pedidos,productos,usuarios,variantes_producto}` en INSERT/UPDATE/DELETE | salida §2 |
| Excluir `password_hash` | función `log_audit_change()` lo omite; prueba con UPDATE en `usuarios`: `datos_nuevos ? 'password_hash'` = false y `datos_antiguos ? 'password_hash'` = false | salida §3 |

## Cómo reproducir
```bash
psql -U <usuario> -d <base> -f database/esquema.sql
psql -U <usuario> -d <base> -f database/auditoria_triggers.sql
psql -U <usuario> -d <base> -c "select tabla, count(*) from auditoria group by 1;"
```
Nota: `usuario_id` queda vacío cuando el cambio no pasa por la API (p. ej. un UPDATE directo en psql); desde la API se registra el usuario autenticado, su IP y user-agent.

## Estado de la tarea
T2-22 se considera **cumplida con la evidencia de T4-17**. Se conserva `auditoria_tablas.sql` como script de verificación complementario (no como entregable principal).

## Responsabilidad
T2-22 pertenece a D05 (Giovanny Peñalosa, usuario Andresbiz), quien subió el script de verificación en Sprint 2. La tabla con triggers (T4-17) la hicieron Chaparro (backend) y Giovanny; el detalle está en `docs/MATRIZ_RESPONSABILIDADES.md`.
