# T2-14 · Informe de pruebas integradas (Sprint 2)

Responsable: chaparr005 · Estado: **ejecutado** · 2026-11-30 · `pytest -v` = **199 passed** (GitHub Actions, PostgreSQL 16, commit f3770ff). Salida completa en `T2-14_pytest_salida.txt`.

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
| CP-04 | HU-04 | Carrito → cotización → pedido; totales del servidor; límite 10; precio cambiado | `test_integracion_sprint2.py`, `test_pedidos_api.py`, `test_calculos_pedido.py` | PASA |
| CP-05 | HU-04 | Persistencia, FK, rollback, precio histórico | `test_pedidos_bd.py`, `database/pruebas/integridad_pedidos.sql` | PASA |
| CP-06 | HU-05 | Login correcto/incorrecto, hash, JWT manipulado/vencido | `test_auth_api.py`, `test_seguridad.py` | PASA |
| CP-07 | HU-05 | Matriz de permisos por rol (401/403) | `test_integracion_sprint2.py` | PASA |

Adjuntar capturas: `pytest` en verde, salida del script SQL, y la prueba manual con el frontend (T2-06 / T2-07).

## Evidencias
- `T2-14_pytest_salida.txt`: 199 passed (log de Actions).
- `T2-22_auditoria_salida.txt`: auditoría sobre PostgreSQL 16 con UTF-8; 0 FALLA, Pamplona «desde» = 28900, textos sin corrupción. Generada en Linux, no en consola de Windows.
- `database/pruebas/integridad_pedidos.sql`: ejecutado sin errores y con las 6 verificaciones en 0.
- Prueba manual con el frontend (T2-06): reportada por Luis (checkout creó PS-1053 y PS-1055, cupón, domicilio y 409 por cambio de precio); falta adjuntar captura.
