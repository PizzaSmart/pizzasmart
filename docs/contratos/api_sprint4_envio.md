# Contrato API · Envío por zonas (Sprint 4)

Prefijo de todas las rutas: `/api/v1`. Errores con la forma estándar
`{"error": {"codigo", "mensaje", "detalles": []}}` (ver `api_errores.md`).

## T4-26 · Zonas de envío

### `GET /envio/zonas` — público (sin sesión)
Zonas **activas**, ordenadas por `km_min`. Cada zona cubre `km_min < distancia ≤ km_max`.
```json
[{"id": 1, "nombre": "Zona cercana", "km_min": "0.0", "km_max": "3.0", "precio": "5000.00"}]
```

### `GET /admin/envio/zonas` — ADMIN
Todas las zonas (también inactivas). Añade `activo` y `tiene_pedidos`.

### `POST /admin/envio/zonas` — ADMIN · 201
Cuerpo (todos los campos; `activo` es opcional y por defecto `true`):
```json
{"nombre": "Zona lejana", "km_min": 15, "km_max": 20, "precio": 18000, "activo": true}
```
Responde la zona creada con la misma forma que `GET /admin/envio/zonas`.

### `PUT /admin/envio/zonas/{id}` — ADMIN · 200
Reemplaza `nombre`, `km_min`, `km_max`, `precio` y `activo` (se envía la zona completa).
Cambiar una tarifa **no modifica pedidos ya hechos**; los pedidos nuevos usan la tarifa vigente.
No hay `DELETE`: para retirar una zona se desactiva (`activo: false`).

### Reglas y errores
| Caso | Respuesta |
|---|---|
| Sin sesión | 401 `NO_AUTENTICADO` |
| Cliente o empleado en rutas `/admin/...` | 403 `SIN_PERMISO` |
| Zona inexistente (PUT) | 404 `NO_ENCONTRADO` |
| `km_min` < 0, tarifa < 0, nombre vacío, decimales de más, campos desconocidos | 422 `DATOS_INVALIDOS` |
| `km_max` ≤ `km_min` | 422 `DATOS_INVALIDOS` |
| Zona **activa** que se cruza con otra activa | 422 `DATOS_INVALIDOS` (el mensaje nombra la otra zona) |
| Nombre repetido (sin distinguir mayúsculas) | 409 `CONFLICTO` |

Cruce: cada zona es el intervalo (km_min, km_max]. 0–3 y 3–6 **no** se cruzan; 0–3 y 2–5 sí.
Las zonas inactivas pueden cruzarse, pero reactivarlas vuelve a validar el cruce.
La validación vive en el servicio; si existe la restricción `ex_zonas_envio_sin_cruce` (T4-25) es la
segunda barrera. Mientras se guarda, la tabla se bloquea para que dos administradores no creen cruces a la vez.

## T4-28 · Estimación por dirección
Pendiente. Debe ser `POST /envio/estimar`, **pública** (la lista de seguridad ya la admite).
