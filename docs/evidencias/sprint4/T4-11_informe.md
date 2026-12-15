# T4-11 · Pruebas de autenticación, permisos, validaciones y seguridad básica (HU-05)

Responsable: lealdidier2018-blip · Estado: **ejecutado** · 2026-12-06.
`pytest -v` con PostgreSQL real: **286 passed, 0 skipped** · salida en `T4-11_T4-12_pytest_salida.txt`.

## Qué se probó
| Área | Qué se comprueba | Archivo | Resultado |
|---|---|---|---|
| Rutas protegidas | Toda ruta que no está en la lista pública exige sesión (401 + `WWW-Authenticate: Bearer`). Una ruta nueva sin protección hace fallar la prueba. | `test_seguridad_api.py` | PASA |
| Token | Cabeceras mal formadas (`Basic`, `Bearer` vacío, sin esquema), token por query string, usuario borrado, rol del token distinto al de la BD | `test_seguridad_api.py` | PASA |
| JWT y contraseñas | Firma alterada, otra clave, `alg=none`, vencido, sin `exp`; scrypt con sal, hash malformado | `test_seguridad.py` (T2-12) | PASA |
| Login y registro | Clave mala = correo inexistente, cuenta desactivada, no se elige el rol, correo repetido | `test_auth_api.py` (T2-13) | PASA |
| Permisos por rol | Matriz cliente/empleado/admin/anónimo; tablero y cambio de estado solo personal | `test_integracion_sprint2.py`, `test_estados_pedido.py` | PASA |
| Datos ajenos | Un cliente no ve pedidos de otro (404, no revela que existe) | `test_seguridad_api.py` | PASA |
| Inyección SQL | En login, ruta y filtros: 401/422, nunca 500; texto malicioso se guarda como texto y las tablas siguen intactas | `test_seguridad_api.py`, `test_seguridad_api_bd.py` (BD) | PASA |
| Validaciones | Campos demasiado largos, carrito vacío o de más de 50 líneas, cantidades absurdas, cuerpo que no es JSON → 422 | `test_seguridad_api.py` | PASA |
| Fugas de información | Ninguna respuesta trae el hash; un error interno responde 500 genérico sin detalles ni traza | `test_seguridad_api.py` | PASA |
| CORS | Solo el origen configurado recibe `Access-Control-Allow-Origin` | `test_seguridad_api.py` | PASA |

## Hallazgos
- **Corregido:** `scripts/inicializar_bd.py` y `scripts/crear_usuarios.py` se caían en Windows al redirigir la
  salida (la consola en cp1252 no imprime «✔»). Ahora fuerzan UTF-8.
- **Pendiente (recomendación, no bloquea):** el login no limita intentos fallidos. Para producción conviene un
  límite por IP/correo (p. ej. 5 intentos por minuto) en el proxy o en la API.

---
> **Alcance y autoría:** esta tarea se rige por `docs/NOTA_ALCANCE_Y_AUTORIA.md` (adicionales y responsable real de cada commit).
