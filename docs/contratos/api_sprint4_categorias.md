# Contrato API · Categorías (T4-32) — solo ADMIN

Prefijo `/api/v1`. Sin sesión → 401 `NO_AUTENTICADO` · no ADMIN → 403 `SIN_PERMISO`.

| Método y ruta | Qué hace |
|---|---|
| `GET /admin/categorias` | Todas (también inactivas), ordenadas como en el menú, con `total_productos` |
| `POST /admin/categorias` | Crea · 201 |
| `PUT /admin/categorias/{id}` | Reemplaza `nombre`, `descripcion`, `orden`, `activo` |
| `DELETE /admin/categorias/{id}` | 204; con productos → 409 |

Cuerpo de POST/PUT: `{"nombre": "Bebidas", "descripcion": null, "orden": 5, "activo": true}`
(`nombre` 1–100 caracteres, `orden` 0–999; solo `nombre` es obligatorio).
Respuesta: `{"id", "nombre", "descripcion", "orden", "activo", "total_productos"}`.

Errores: 404 `NO_ENCONTRADO` · 409 `CONFLICTO` (nombre repetido sin distinguir mayúsculas, o categoría con productos:
el mensaje dice cuántos) · 422 `DATOS_INVALIDOS`.
Una categoría con productos no se borra: se desactiva (`activo: false`) y deja de verse en el menú.
