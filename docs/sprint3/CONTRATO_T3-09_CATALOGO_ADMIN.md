# Catálogo de administración (T3-05 ↔ T3-09/T3-10) · lo que usa el frontend

Estado: **probado contra el backend real el 7-dic-2026** (listar, crear, editar, desactivar y reactivar como ADMIN; empleado recibe 403). Sustituye a la propuesta inicial del frontend, que no coincidía con la API.

Todas las rutas exigen token de **ADMIN** (401 `NO_AUTENTICADO`, 403 `SIN_PERMISO`). Errores en el formato `{"error":{"codigo","mensaje","detalles"}}`; en 422/409 el frontend lee `detalles:[{campo, mensaje}]` y muestra el mensaje bajo el campo.

| Método y ruta | Uso en el frontend (`src/api/admin.js`) |
|---|---|
| `GET /admin/productos` | Lista todos los productos, también inactivos, con sus variantes. |
| `POST /admin/productos` | Crear producto con variantes. |
| `PUT /admin/productos/{id}` | Editar datos y variantes. |
| `PATCH /admin/productos/{id}` con `{"activo": bool}` | Desactivar / reactivar. No borra: el historial de pedidos se conserva. |
| `DELETE /admin/productos/{id}` | Elimina un producto **sin pedidos** (204). Si tiene pedidos responde `409 CONFLICTO` y hay que desactivarlo. El frontend actual no lo usa. |
| `POST /admin/productos/{id}/variantes` · `PATCH` · `DELETE /admin/productos/{id}/variantes/{variante_id}` | Gestión de una variante suelta. El frontend actual edita las variantes dentro del PUT del producto. |
| `GET /admin/ingredientes` | Lista de ingredientes (id, nombre, es_vegetariano, calorias_aprox) para el formulario. |

## Cuerpo de POST/PUT que envía el frontend
```json
{ "categoria_id": 1, "nombre": "Hawaiana", "descripcion": null, "imagen_url": null, "disponible": true,
  "ingredientes": [{"nombre": "queso"}, {"nombre": "piña"}], "precio_base": 38000,
  "variantes": [ {"id": 12, "nombre":"Mediana", "diametro_cm":33, "precio_adicional":0, "activo":true},
                 {"nombre":"Personal", "diametro_cm":25, "precio_adicional":-10000, "activo":true} ] }
```
- El formulario edita el **precio final** de cada tamaño. El frontend lo convierte: `precio_base` = precio de la Mediana (o de la primera variante si no hay Mediana) y `precio_adicional = precio − precio_base`.
- `ingredientes` va como lista de `{nombre}` (el backend acepta ids u objetos con nombre, no texto suelto).

## Validaciones del frontend (el servidor debe repetirlas)
nombre obligatorio y ≤ 100; categoría obligatoria; ≥ 1 variante activa; tamaño no repetido; precio entero > 0 y ≤ 9 999 999.

## Pendiente / no verificado
- Imagen: el frontend envía en `imagen_url` una URL o un data URL JPEG de 900 px. Falta confirmar con backend cómo se almacena una imagen subida desde el formulario.
- Datos de demostración: `pizza-7.jpg` (Hawaiana) no existe en `frontend/public/img`; es de datos, no del Sprint 3.
- CP-17: el criterio de HU-06 aún no dice que cambiar un precio obligue a reconfirmar carritos; ya lo cubre el 409 `PRECIO_CAMBIADO` del Sprint 2.
