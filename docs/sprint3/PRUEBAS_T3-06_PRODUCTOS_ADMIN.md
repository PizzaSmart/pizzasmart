# T3-06 · Pruebas de validaciones y desactivación en la UI (CP-17)

Automáticas (`npm test`): `src/lib/productoAdmin.test.js` (14) y `src/pages/panel/ProductosAdmin.test.jsx` (8).

| Caso | Qué se comprueba | Prueba |
|---|---|---|
| Nombre vacío / > 100 | Mensaje bajo el campo y **no** se envía | productoAdmin.test, ProductosAdmin.test |
| Sin categoría | Mensaje y no se envía | productoAdmin.test |
| Precio vacío, texto, 0, negativo, decimal, > máximo | Mensaje por variante y no se envía | productoAdmin.test (6 casos) |
| Tamaño repetido o vacío | Mensaje en la variante | productoAdmin.test |
| Todas las variantes inactivas | Mensaje general | productoAdmin.test |
| Crear producto válido | POST con `precio_base` = Mediana y adicionales relativos | ProductosAdmin.test |
| Editar un precio | PUT con el precio nuevo | ProductosAdmin.test |
| Error 409/422 del servidor | El formulario no se cierra, no se pierde lo escrito, el mensaje se muestra | ProductosAdmin.test |
| Desactivar | Pide confirmación, avisa que el historial se conserva, hace PATCH `{activo:false}` y **nunca DELETE** | ProductosAdmin.test |
| Cancelar la confirmación | No hay petición | ProductosAdmin.test |
| Empleado (403) | Aviso «Solo el administrador puede editar el catálogo» | ProductosAdmin.test |

**Reconfirmación de precio en carritos (CP-17):** el criterio de HU-06 aún no lo dice explícitamente. Ya lo cubre el flujo de Sprint 2 (`flujo.test.jsx`, prueba del 409 `PRECIO_CAMBIADO`): el carrito actualiza el precio y exige un segundo clic. Falta que el Product Owner lo escriba en el criterio.

**Manual (probado con el backend real, T3-09/T3-10):** entrar como admin → Panel → Productos → crear, editar precio, desactivar y reactivar; comprobar en `/menu` que el cambio se ve y que un carrito con ese producto avisa del nuevo precio.
