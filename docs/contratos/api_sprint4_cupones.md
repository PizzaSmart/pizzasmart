# Contrato API · Cupones (T4-34) — solo ADMIN

Prefijo `/api/v1`. Sin sesión → 401 · no ADMIN → 403.

| Método y ruta | Qué hace |
|---|---|
| `GET /admin/cupones` | Todos, con `veces_usado` (pedidos que usaron el código) |
| `POST /admin/cupones` | Crea · 201 |
| `PATCH /admin/cupones/{id}` | Cambia `porcentaje` y/o `activo` (el código no se edita) |
| `DELETE /admin/cupones/{id}` | 204; si ya se usó → 409 |

Alta: `{"codigo": "verano25", "porcentaje": 25, "activo": true}`. El código se guarda en MAYÚSCULAS
(3–30 caracteres: letras, números, `-`, `_`); `porcentaje` entero de 1 a 100.
Respuesta: `{"id", "codigo", "porcentaje", "activo", "veces_usado"}`.

Errores: 404 · 409 `CONFLICTO` (código repetido; o borrar un cupón usado: «desactívalo») · 422 `DATOS_INVALIDOS`.
Los pedidos ya hechos conservan el porcentaje aplicado. Un cupón inactivo deja de aceptarse en el checkout.

## Cupón en el carrito (T4-42) — CLIENTE

| Ruta | Qué hace |
|---|---|
| `GET /cupones/{codigo}` | Devuelve `{codigo, porcentaje}` si el cupón existe y está activo (el código no distingue mayúsculas). Si no, **404** `NO_ENCONTRADO`. |

* Exige sesión de CLIENTE (401 sin sesión, 403 con otro rol). No guarda nada.
* El carrito solo usa la respuesta para mostrar el descuento; **`POST /pedidos` vuelve a validar** el código y calcula el descuento real.
* Frontend: `api/cuponCarrito.js`; en modo demostración solo existen `PIZZA10` y `PRIMERPEDIDO` (10 %).
