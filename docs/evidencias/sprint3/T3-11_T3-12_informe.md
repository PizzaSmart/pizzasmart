# T3-11 / T3-12 · Tablero de pedidos y cambios de estado (HU-07)

Responsable: lealdidier2018-blip · Estado: **ejecutado** · 2026-12-06.
`pytest -v` con PostgreSQL real: **286 passed, 0 skipped** (Windows, PostgreSQL 18). Salida completa en
[`../sprint4/T4-11_T4-12_pytest_salida.txt`](../sprint4/T4-11_T4-12_pytest_salida.txt). Contrato para el
frontend (T3-07): [`docs/contratos/api_sprint3.md`](../../contratos/api_sprint3.md).

## Criterios de aceptación de HU-07
| Criterio | Prueba | Resultado |
|---|---|---|
| PENDIENTE → EN_PREPARACION actualiza estado y fecha | `test_pendiente_a_en_preparacion_actualiza_estado_y_fecha`, `test_cambiar_estado_actualiza_estado_y_fecha` (BD) | PASA |
| EN_PREPARACION → ENTREGADO es válido | `test_en_preparacion_a_entregado`, `test_api_flujo_de_estados_con_bd_real` (BD) | PASA |
| Saltar EN_PREPARACION/PENDIENTE → ENTREGADO da 409 sin modificar el estado | `test_saltar_a_entregado_da_409_sin_modificar_el_estado`, `test_transiciones_rechazadas` (7 casos) | PASA |
| Retroceder, repetir o cambiar un pedido entregado da 409 | `test_retroceder_o_repetir_da_409`, `test_flujo_completo_y_luego_ya_no_cambia` | PASA |
| Dos personas a la vez: el segundo cambio no pisa al primero | `test_si_otra_persona_lo_cambio_primero_da_409`, `test_cambiar_estado_no_pisa_un_cambio_ajeno` (BD) | PASA |
| Un filtro muestra solo las coincidencias y su detalle | `test_filtro_por_estado_devuelve_solo_coincidencias`, `test_filtro_por_fechas_es_inclusivo`, `test_el_detalle_del_filtrado_se_consulta_por_id`, `test_listar_filtra_por_estado` (BD) | PASA |
| Solo EMPLEADO y ADMIN (cliente 403, sin sesión 401) | `test_tablero_solo_para_el_personal`, `test_cliente_no_puede_cambiar_estados`, `test_api_cliente_no_ve_el_tablero_ni_cambia_estados` (BD) | PASA |

Archivos: `tests/test_estados_pedido.py` (36 casos, sin BD) y `tests/test_estados_pedido_bd.py` (9 casos, BD real
con los pedidos PS-1044 … PS-1050 del seed).

## Prueba manual (curl contra la API con la base de demostración)
```
GET  /pedidos?estado=EN_PREPARACION  → [PS-1049 · Valentina Pérez · 3 unidades · 119.700]
PATCH /pedidos/1050/estado {"estado":"ENTREGADO"}       → 409 TRANSICION_INVALIDA
PATCH /pedidos/1050/estado {"estado":"EN_PREPARACION"}  → 200 · PS-1050 EN_PREPARACION · actualizado_en = ahora
```
