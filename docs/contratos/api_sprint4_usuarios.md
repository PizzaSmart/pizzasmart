# Contrato API · Usuarios y roles (T4-36) — solo ADMIN

Prefijo `/api/v1`. Sin sesión → 401 · no ADMIN → 403. **Nunca se devuelve `password_hash`** ni la contraseña.

| Método y ruta | Qué hace |
|---|---|
| `GET /admin/usuarios?rol=&activo=` | Lista: administradores, empleados y luego clientes |
| `POST /admin/usuarios` | Crea un EMPLEADO o ADMIN con contraseña temporal · 201 |
| `PATCH /admin/usuarios/{id}` | Cambia `nombre`, `rol` y/o `activo` |

Alta: `{"nombre": "Nora Páez", "email": "nora@pizzasmart.co", "password": "Temporal123", "rol": "EMPLEADO"}`.
`password`: de 8 a 128 caracteres (se guarda con scrypt). `email` se normaliza a minúsculas. `rol`: EMPLEADO o ADMIN.
Respuesta: `{"id", "nombre", "email", "rol", "activo", "creado_en"}`.

Reglas: un administrador **no** puede quitarse su propio rol ni desactivarse → 409 `CONFLICTO`.
Una cuenta desactivada no puede iniciar sesión y su token anterior deja de valer.
Otros errores: 404 · 409 (correo repetido) · 422 (correo inválido, clave corta, rol no permitido, campos desconocidos).
No hay `DELETE`: las cuentas se desactivan para conservar el historial de pedidos y la auditoría.
