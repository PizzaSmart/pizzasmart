# T4-26 · API de zonas de envío

Responsable: Leal Leonardo · Issue #125

## Qué se hizo
- Módulo nuevo `backend/app/modules/envio/` (`zonas.py`, `servicio.py`, `repositorio.py`, `esquemas.py`).
  `__init__.py` agrupa los routers del módulo (zonas, y estimar cuando exista T4-28), así las tareas se suben en cualquier orden.
- Se monta desde `catalogo/router.py` para no depender de `main.py`.
- Rutas: `GET /envio/zonas` (público), `GET/POST /admin/envio/zonas`, `PUT /admin/envio/zonas/{id}` (ADMIN).
- Contrato: `docs/contratos/api_sprint4_envio.md`.
- `tests/test_seguridad_api.py`: la ruta pública se añade a la lista de rutas abiertas.

## Pruebas
- `tests/test_envio_zonas_bd.py`: 22 casos contra PostgreSQL (roles 401/403, lista pública solo activas, crear, editar tarifa sin tocar pedidos viejos, desactivar, 422 por valores inválidos y cruces, 409 por nombre, 404, el pedido nuevo usa la tarifa nueva, y la BD rechaza cruces).
- También pasan sin la migración de T4-25 (la validación del servicio es la primera barrera).
- Suite completa: ver `T4-26_pytest_salida.txt`.
