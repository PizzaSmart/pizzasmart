# Contrato de API · Sprint 3 · Tablero de pedidos (HU-07)

Para el tablero de pedidos del frontend (T3-07). Base `/api/v1`, mismas reglas que el
[contrato del Sprint 2](api_sprint2.md): cabecera `Authorization: Bearer <token>` y errores
`{"error": {"codigo", "mensaje", "detalles": []}}`.

Solo **EMPLEADO** y **ADMIN**. Un cliente recibe `403 SIN_PERMISO`; sin sesión, `401 NO_AUTENTICADO`.

## Estados
`PENDIENTE → EN_PREPARACION → ENTREGADO`. Un pedido solo avanza **un paso**: no salta, no retrocede
y no cambia después de `ENTREGADO`.

## GET /pedidos → 200 (T3-11)
Todos los pedidos, del más reciente al más antiguo. Filtros opcionales (query):

| Parámetro | Ejemplo | Nota |
|---|---|---|
| `estado` | `EN_PREPARACION` | uno de los 3 estados |
| `desde` | `2026-12-01` | día de creación, inclusive |
| `hasta` | `2026-12-07` | día de creación, inclusive |
| `limite` | `100` | 1–500, por defecto 100 |

```json
[{"id": 1050, "codigo": "PS-1050", "estado": "PENDIENTE", "nombre_cliente": "Camila Rojas",
  "creado_en": "2026-11-12T14:36:00", "actualizado_en": "2026-11-12T14:36:00",
  "tipo_entrega": "DOMICILIO", "total": 76800.0, "unidades": 2}]
```
Sin coincidencias → `[]`. Filtro inválido (estado desconocido, fecha mal escrita, `desde` > `hasta`) → `422`.
El detalle de un pedido sigue siendo `GET /pedidos/{id}` (comprobante con `items`; ahora trae también `actualizado_en`).

## PATCH /pedidos/{id}/estado → 200 (T3-11, T3-12)
Cuerpo: `{"estado": "EN_PREPARACION"}`. Responde el comprobante actualizado (nuevo `estado` y `actualizado_en`).

| Respuesta | Cuándo |
|---|---|
| `409 TRANSICION_INVALIDA` | salta (`PENDIENTE → ENTREGADO`), retrocede, repite el estado o el pedido ya está entregado. `detalles: [{"estado_actual", "estado_siguiente"}]` (`estado_siguiente` es `null` si ya está entregado). |
| `409 TRANSICION_INVALIDA` | otra persona cambió el estado primero: recargar el tablero. |
| `404 NO_ENCONTRADO` | el pedido no existe. |
| `422` | estado que no existe (p. ej. `CANCELADO`). |

En todos los errores el estado guardado **no cambia**. Sugerencia para el tablero: mostrar solo el botón
del siguiente estado (`estado_siguiente`) y, ante un 409, mostrar el `mensaje` y recargar la lista.
