# T4-25 · Zonas de envío sin cruces y ubicación del local (Base de datos)

Responsable: Giovanny Peñalosa · Issue #124

## Qué se hizo
- `database/migracion_sprint4_envio.sql` (repetible, dentro de una transacción):
  - Restricción `ex_zonas_envio_sin_cruce`: dos zonas **activas** no pueden cubrir los mismos kilómetros. Cada zona es el intervalo (km_min, km_max]; 0–3 y 3–6 son contiguas y se aceptan, 0–3 y 2–5 se rechazan. Sin extensiones.
  - Tabla `configuracion_local` (una sola fila, `id = 1`): nombre, dirección, latitud y longitud con rangos válidos. Las coordenadas sembradas son un **ejemplo** (Pamplona); hay que actualizarlas con el `UPDATE` documentado en el archivo.
  - Ya existían (esquema.sql): km_min ≥ 0, km_max > km_min, precio ≥ 0.
- `backend/scripts/inicializar_bd.py` ejecuta la migración tras el esquema, así una BD nueva queda completa.
- `database/pruebas/envio_zonas.sql`: 11 casos (ENV-01…ENV-11), terminan en ROLLBACK.

## Pruebas
- BD nueva con `python -m scripts.inicializar_bd` (y repetida): OK.
- BD con datos (zonas demo) y migración aplicada de nuevo: conserva 4 zonas y 1 fila de local.
- BD con zonas cruzadas: la migración se detiene con mensaje claro y no cambia nada.
- `envio_zonas.sql`: 11/11 OK. `integridad_pedidos.sql`: sin FALLA.
- pytest backend: 572 passed.

### Salida de envio_zonas.sql
```
 ENV-01 km_min negativo                        | OK        | Rechazado: new row for relation "zonas_envio" violates check constraint "zonas_envio_km_min_check"
 ENV-02 km_max <= km_min                       | OK        | Rechazado: new row for relation "zonas_envio" violates check constraint "zonas_envio_check"
 ENV-03 tarifa negativa                        | OK        | Rechazado: new row for relation "zonas_envio" violates check constraint "zonas_envio_precio_check"
 ENV-04 zona activa que se cruza (2-5 con 0-3) | OK        | Rechazado: conflicting key value violates exclusion constraint "ex_zonas_envio_sin_cruce"
 ENV-05 zona contigua (15-20 tras 10-15)       | OK        | Aceptada: los límites compartidos no cuentan como cruce
 ENV-06 zona inactiva puede cruzarse           | OK        | Aceptada (no está activa)
 ENV-07 latitud 91                             | OK        | Rechazado: new row for relation "configuracion_local" violates check constraint "configuracion_local_latitud_check"
 ENV-08 longitud -181                          | OK        | Rechazado: new row for relation "configuracion_local" violates check constraint "configuracion_local_longitud_check"
 ENV-09 segunda fila en configuracion_local    | OK        | Rechazado: new row for relation "configuracion_local" violates check constraint "configuracion_local_id_check"
 ENV-10 el local tiene coordenadas             | OK        | 1 fila(s) con latitud y longitud
 ENV-11 reactivar una zona que se cruza        | OK        | Rechazado: conflicting key value violates exclusion constraint "ex_zonas_envio_sin_cruce"
 resumen | casos 
 TODO OK |    11
```

## Para el resto del sprint
T4-26 (API de zonas) debe capturar `psycopg.errors.ExclusionViolation` y responder 422; T4-28 lee la ubicación desde `configuracion_local`.
