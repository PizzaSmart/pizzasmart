# Contrato de errores de la API (T4-23)

Toda respuesta de error, de cualquier ruta, tiene esta forma y **nunca** incluye trazas, rutas de archivos, claves ni direcciones internas:

```json
{ "error": { "codigo": "NO_ENCONTRADO", "mensaje": "El recurso solicitado no existe.", "detalles": [] } }
```

| HTTP | `codigo` | Cuándo |
|---|---|---|
| 400 | `SOLICITUD_INVALIDA` | Solicitud mal formada |
| 401 | `NO_AUTENTICADO` | Falta el token, es inválido o venció |
| 403 | `SIN_PERMISO` | El rol no puede hacer esto |
| 404 | `NO_ENCONTRADO` | Ruta o recurso inexistente (también `PRODUCTO_NO_DISPONIBLE` en pedidos) |
| 405 | `METODO_NO_PERMITIDO` | Método HTTP no permitido para la ruta |
| 409 | `CONFLICTO`, `PRECIO_CAMBIADO`, `TRANSICION_INVALIDA` | Conflicto con el estado actual |
| 422 | `DATOS_INVALIDOS` | Datos inválidos; `detalles` lista `{campo, mensaje}` |
| 500 | `ERROR_INTERNO` | Fallo no previsto: «Ocurrió un error inesperado. Intenta de nuevo.» |
| 503 | `SERVICIO_NO_DISPONIBLE` | Base de datos no disponible (no configurada, caída o con la conexión cortada) o IA no disponible |

## Reglas
- El **500 también lleva las cabeceras CORS** del origen permitido. Antes salía sin ellas y el navegador lo descartaba: el frontend mostraba «sin conexión» en lugar del mensaje de error. Un origen no configurado no recibe cabeceras.
- Un fallo de la base a mitad de una petición (`OperationalError`, `InterfaceError`) responde **503**, no 500.
- La traza completa queda **solo en el log** del servidor (`pizzasmart`), con el método y la ruta: `Error no controlado en GET /ruta`. Los 503 y cualquier 5xx también se registran.
