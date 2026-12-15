# T4-23 · Manejo de errores del backend

**Responsable:** Leal Leonardo (backend) · **Issue:** #122

## Qué ya funcionaba
404 de rutas inexistentes, 405 y el 500 genérico ya devolvían el formato `{error:{codigo,mensaje,detalles}}` sin trazas.

## Qué se corrigió
| Problema | Corrección |
|---|---|
| El **500 salía sin cabeceras CORS** (lo arma el middleware más externo de Starlette, por fuera de CORS): el navegador lo descartaba y el frontend decía «sin conexión». Comprobado con `uvicorn` real y `Origin: http://localhost:5173`. | El manejador del 500 agrega `access-control-allow-origin` y `vary: Origin` solo si el origen está en `CORS_ORIGENES`. |
| Una base caída a mitad de la petición daba 500. | `OperationalError` e `InterfaceError` de psycopg → **503** `SERVICIO_NO_DISPONIBLE`. |
| El log no decía qué ruta falló. | `Error no controlado en GET /ruta` (con traza solo en el log) y avisos para los 503 y cualquier 5xx. |
| No había pruebas de 405 ni del log. | 11 pruebas nuevas en `tests/test_errores_respuestas.py`. |

## Pruebas
- Suite completa con PostgreSQL 16: **538 aprobadas** ([salida](T4-23_pytest_salida.txt)).
- Las 3 pruebas nuevas de CORS, log y base caída **fallan con el código anterior** y pasan con el nuevo.
- Prueba real con `uvicorn`: el 500 ahora responde `HTTP/1.1 500`, `access-control-allow-origin: http://localhost:5173`, `vary: Origin` y el cuerpo `{"error":{"codigo":"ERROR_INTERNO",...}}`.

Contrato: [`docs/contratos/api_errores.md`](../../contratos/api_errores.md).
