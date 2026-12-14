# Contrato API · Estadísticas de productos más vendidos (T4-10)

Para el panel «Estadísticas» del administrador (mockup: «ANALÍTICA · SOLO ADMINISTRADOR»). Base: `/api/v1`.

## `GET /admin/estadisticas/productos-mas-vendidos`

**Quién:** solo `ADMIN` (cabecera `Authorization: Bearer <token>`).
Sin sesión → 401 `NO_AUTENTICADO` · cliente o empleado → 403 `SIN_PERMISO`.

**Parámetros (todos opcionales)**

| Nombre | Tipo | Por defecto | Regla |
|---|---|---|---|
| `limite` | entero | 5 | de 1 a 20 (el mockup muestra el top 5) |
| `desde` | fecha `YYYY-MM-DD` | sin filtro | incluye ese día completo (por fecha de creación del pedido) |
| `hasta` | fecha `YYYY-MM-DD` | sin filtro | incluye ese día completo |

`desde` posterior a `hasta`, una fecha inválida o un `limite` fuera de rango → 422 `DATOS_INVALIDOS`.

**Qué cuenta**
- Solo pedidos en estado `ENTREGADO` (un pedido pendiente o en preparación todavía no es una venta). Si un pedido pasa a ENTREGADO, entra en la siguiente consulta.
- Los importes salen del **precio histórico** de cada línea (lo cobrado en su momento): editar un precio después no cambia las ventas pasadas.
- El nombre es el **actual** del producto.
- Orden: unidades (mayor a menor) → ingresos (mayor a menor) → id del producto (menor primero). Es siempre el mismo orden.

**Respuesta 200**
```json
{
  "criterio": "Unidades de pedidos en estado ENTREGADO",
  "limite": 5,
  "desde": null,
  "hasta": null,
  "resumen": {
    "ventas_entregadas": 465900.0,
    "pedidos_totales": 6,
    "pedidos_entregados": 4,
    "ticket_promedio": 116475.0,
    "unidades_entregadas": 11
  },
  "productos": [
    {"posicion": 1, "producto_id": 1, "nombre": "Pamplona", "categoria": "Especiales", "unidades": 3, "pedidos": 2, "ingresos": 132700.0},
    {"posicion": 2, "producto_id": 4, "nombre": "Margarita", "categoria": "Clásicas", "unidades": 3, "pedidos": 1, "ingresos": 98700.0}
  ]
}
```
(el ejemplo muestra 2 de los 5 productos; con los datos del mockup salen Pamplona, Margarita, Cuatro quesos, Vegetariana y Diablo).

| Campo | Significado |
|---|---|
| `resumen.ventas_entregadas` | suma del `total` (con envío y descuento) de los pedidos ENTREGADO |
| `resumen.pedidos_totales` | pedidos de cualquier estado en el período |
| `resumen.ticket_promedio` | ventas_entregadas ÷ pedidos_entregados, en pesos enteros (0 si no hay) |
| `resumen.unidades_entregadas` | TODAS las pizzas entregadas, no solo las del top |
| `productos[].unidades` | suma de cantidades en pedidos ENTREGADO |
| `productos[].pedidos` | en cuántos pedidos ENTREGADO distintos aparece |
| `productos[].ingresos` | suma de cantidad × precio histórico |

**Estado vacío:** sin pedidos entregados responde **200** con `productos: []` y el resumen en ceros (el mockup muestra «Aún no hay pedidos entregados»). No es un error.

**Notas para el frontend**
- La barra de cada producto se puede dibujar con `unidades / unidades del primero`.
- Con `desde`/`hasta` los KPI del `resumen` se calculan sobre ese mismo período.

## Relación con `GET /recomendaciones/mas-vendidas`
| | `GET /recomendaciones/mas-vendidas` | `GET /admin/estadisticas/productos-mas-vendidos` |
|---|---|---|
| Quién | público | solo `ADMIN` |
| Para qué | el chat y el top 5 del panel (con foto y «destacadas» si no hay ventas) | analítica del administrador (resumen de ventas, ticket promedio, unidades totales, ingresos por producto) |
| Sin ventas entregadas | `tipo: DESTACADAS` con pizzas de la casa | `200` con `productos: []` y el resumen en ceros |
| Foto del producto | sí (`imagen_url`) | no |

Los dos cuentan solo pedidos `ENTREGADO`. Ninguno reemplaza al otro.

