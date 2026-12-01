# T2-14 · Informe de pruebas integradas (Sprint 2) — PLANTILLA

Responsable: chaparr005 · Estado: **pendiente de ejecutar** (completar con la salida real).

## Cómo ejecutar
```bash
cd backend
pip install -r requirements.txt
export JWT_SECRET="una-clave-de-pruebas-de-mas-de-32-caracteres"
export TEST_DATABASE_URL="postgresql://usuario:clave@localhost:5432/pizzasmart"   # incluye las pruebas de BD real
pytest -v
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f ../database/pruebas/cp04_cp05_pedidos.sql
```
En GitHub Actions corre solo (`.github/workflows/backend.yml`).

## Casos de aceptación
| CP | HU | Qué prueba | Archivo | Resultado |
|----|----|------------|---------|-----------|
| CP-04 | HU-04 | Carrito → cotización → pedido; totales del servidor; límite 10; precio cambiado | `test_integracion_sprint2.py`, `test_pedidos_api.py`, `test_calculos_pedido.py` | _ |
| CP-05 | HU-04 | Persistencia, FK, rollback, precio histórico | `test_pedidos_bd.py`, `database/pruebas/integridad_pedidos.sql` | _ |
| CP-06 | HU-05 | Login correcto/incorrecto, hash, JWT manipulado/vencido | `test_auth_api.py`, `test_seguridad.py` | _ |
| CP-07 | HU-05 | Matriz de permisos por rol (401/403) | `test_integracion_sprint2.py` | _ |

Adjuntar capturas: `pytest` en verde, salida del script SQL, y la prueba manual con el frontend (T2-06 / T2-07).
