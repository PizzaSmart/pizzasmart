# Contrato de API · Sprint 2 (para el equipo Frontend)

Base: `/api/v1`. Errores siempre como `{"error": {"codigo", "mensaje", "detalles": []}}`.
Autenticación: cabecera `Authorization: Bearer <access_token>`.

## Roles
`CLIENTE`, `EMPLEADO`, `ADMIN` (los 3 perfiles del mockup V3; el mockup muestra «Administrador»). El registro solo crea clientes.
Cuentas demo (crear con `python -m scripts.crear_usuarios --demo`): `cliente@pizzasmart.co / Cliente123*`,
`empleado@pizzasmart.co / Empleado123*`, `admin@pizzasmart.co / Admin123*`.

## Autenticación
| Método | Ruta | Acceso | Notas |
|---|---|---|---|
| POST | `/auth/login` | público | `{email, password}` → `{access_token, token_type, expires_in, usuario{id,nombre,email,rol}}`. 401 `NO_AUTENTICADO` con el mensaje del mockup. |
| POST | `/auth/registro` | público | `{nombre, email, password, confirmar_password}` (mín. 8; `confirmar_password` opcional) → 201 igual que login. 409 `CONFLICTO` si el correo existe; 422 con el mensaje del campo. |
| GET | `/auth/me` | cualquier sesión | Restaura la sesión al recargar. |

`401` = sin sesión/token vencido (mostrar «Inicia sesión»). `403 SIN_PERMISO` = rol sin permiso (pantalla «Acceso denegado»).
El token vence a los `expires_in` segundos (60 min por defecto): al recibir 401 con sesión guardada, limpiar y pedir login.

## Catálogo (cambios)
`GET /productos`, `/categorias/{id}/productos` ahora incluyen `categoria_nombre` (agrupar el menú), `precio_desde`
(variante activa más barata → «Desde $X») y `disponible` (`false`: se muestra con aviso «Producto no disponible», no se puede pedir).
Variantes: `{id, nombre, detalle ("33 cm"), precio_adicional, precio_total}`; tamaños Personal / Mediana / Familiar.

## Pedidos
Acordado con el frontend (`docs/sprint2/CONTRATO_API_SPRINT2.md`). **El servidor recalcula precios y total**; lo que mande el cliente solo sirve para detectar cambios.

### POST /pedidos (solo CLIENTE) → 201
```json
{ "nombre_cliente": "Camila Rojas", "telefono_cliente": "300 555 0198", "direccion_envio": "Calle 106 # 18A-32",
  "metodo_pago": "TARJETA", "costo_envio": 5000, "total_esperado": 70800,
  "items": [{ "producto_id": 4, "variante_id": 11, "cantidad": 2, "precio_unitario": 32900 }] }
```
* `nombre_cliente` opcional (si falta se usa el de la cuenta; si viene vacío → 422). `telefono`/`telefono_cliente` y `precio_unitario`/`precio_unitario_esperado` se aceptan ambos.
* **Envío**: se acepta `distancia_km` (el servidor calcula la zona) **o** `costo_envio`, que debe ser una tarifa real ($5.000 / 7.500 / 11.000 / 15.000; si no → 422 `costo_envio`). Opcionales: `tipo_entrega` (`DOMICILIO` por defecto, `RECOGER` = envío 0), `cupon`.
* `metodo_pago`: TARJETA | PSE | NEQUI | DAVIPLATA | EFECTIVO. Nunca enviar datos de tarjeta.
* Respuesta 201: `{id, codigo, estado:"PENDIENTE", total, subtotal, descuento, costo_envio, creado_en, nombre_cliente, items:[{producto_id, variante_id, nombre_producto, nombre_variante, cantidad, precio_unitario, precio_unitario_historico, subtotal_linea}], ...}`.

### Otros
| Método | Ruta | Acceso |
|---|---|---|
| POST | `/pedidos/cotizacion` | público: mismo cuerpo sin teléfono/dirección/pago → totales del servidor |
| GET | `/pedidos/mis` | CLIENTE |
| GET | `/pedidos/{id}` | dueño, EMPLEADO, ADMIN (ajeno → 404) |

### Errores
| HTTP | codigo | Cuándo |
|---|---|---|
| 401 | `NO_AUTENTICADO` | sin token, inválido o vencido |
| 403 | `SIN_PERMISO` | rol distinto de CLIENTE |
| 404 | `PRODUCTO_NO_DISPONIBLE` | producto/variante inexistente, inactivo o agotado (`detalles[]` con cuáles) |
| 409 | `PRECIO_CAMBIADO` | cambió el precio de una línea o el total no coincide con `total_esperado`; `detalles[]`: `{nombre, precio_anterior, precio_actual}`. No se guarda nada. |
| 422 | `DATOS_INVALIDOS` | cantidad fuera de 1–10, nombre vacío, teléfono/dirección, `costo_envio` inválido, cupón, fuera de cobertura (máx. 15 km); `detalles[].campo` indica el campo |
