# T4-08 (frontend) ↔ top 5 de pizzas más vendidas (backend T3-14)

**Estado:** el panel «Más vendidas» (`/panel/ventas`, solo ADMIN en el menú) usa la ruta real del backend.

`GET /api/v1/recomendaciones/mas-vendidas?limite=5` — **pública** (límite 1 a 10).

```json
{ "tipo": "MAS_VENDIDAS" | "DESTACADAS", "mensaje": "...", "aviso": null,
  "items": [ { "puesto": 1, "producto_id": 4, "nombre": "Margarita", "imagen_url": "/img/pizza-4.jpg", "categoria": "Clásicas",
               "etiqueta": "Más entregada", "unidades_entregadas": 58, "precio_desde": 32900, "variante_id": 11, "variante": "Mediana" } ] }
```

- `MAS_VENDIDAS`: unidades de pedidos `ENTREGADO` (empate: menor precio). El panel muestra puesto, barra proporcional y unidades.
- `DESTACADAS`: todavía no hay pedidos entregados; `puesto` y `unidades_entregadas` son `null` y viene un `aviso`. El panel muestra el aviso y los destacados «Desde $X», **sin ranking ni barras** (no se afirma popularidad).
- El backend no devuelve ingresos: el panel solo los muestra si el servidor los manda.
- El frontend recorta a 5 y no inventa datos. Sin pedidos entregados ni destacados: «Aún no hay ventas que mostrar».

**Pruebas:** `lib/ventas.test.js` (7) y `pages/panel/MasVendidas.test.jsx` (7): orden, máximo 5, destacados, vacío, 404, 403 y red.
