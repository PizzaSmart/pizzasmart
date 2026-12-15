# T4-13 · Validación de recomendaciones, casos sin coincidencias y funcionamiento sin IA externa (HU-09)

Responsable: chaparr005 · Estado: **ejecutado** · 2026-12-07 · revalidado 2026-12-13.
Integración continua: ejecución [backend #11](https://github.com/PizzaSmart/pizzasmart/actions/runs/47959661967)
sobre `develop` (commit `36f4e16`): **todas las pruebas en verde**, incluidas las de PostgreSQL 16 real.
Salida local de las pruebas del motor: [`T4-13_pytest_salida.txt`](T4-13_pytest_salida.txt) (47 passed).
Contrato para el chat (T3-08): [`docs/contratos/api_recomendaciones.md`](../../contratos/api_recomendaciones.md).

## Criterios de aceptación de HU-09
| Criterio | Evidencia | Pruebas | Resultado |
|---|---|---|---|
| 1. Hay opciones dentro del presupuesto → máximo tres variantes elegibles con precio real y motivo | CP-09 | `test_cp09_maximo_tres_variantes_elegibles_con_precio_real_y_motivo` (5 casos), `test_ejemplo_del_diseno_queso_sin_chorizo_60000_dos_personas`, `test_recomienda_sin_iniciar_sesion` (API), `test_api_con_bd_real_ejemplo_del_diseno` (BD) | PASA |
| 2. Ninguna pizza cumple → respuesta sin coincidencias y sugerencia de ajustar | CP-10 | `test_cp10_sin_coincidencias_sugiere_ajustar` (4 casos), `test_presupuesto_insuficiente_informa_la_opcion_mas_economica`, `test_casos_sin_tarjetas_responden_200_con_mensaje` (API) | PASA |
| 3. Hay pedidos entregados y pendientes → el ranking solo considera ENTREGADO | CP-11 | `test_cp11_ranking_solo_cuenta_unidades_entregadas`, `test_unidades_solo_de_pedidos_entregados` y `test_al_entregar_un_pedido_sube_el_ranking` (BD) | PASA |
| 4. No hay ventas entregadas → destacados sin afirmar popularidad | — | `test_sin_ventas_entregadas_destacados_sin_afirmar_popularidad`, `test_destacados_cuando_no_hay_ventas` (API), `test_api_mas_vendidas_y_destacados_con_bd_real` (BD) | PASA |

## Funcionamiento sin IA externa
| Comprobación | Prueba | Resultado |
|---|---|---|
| El motor responde con la red bloqueada (`socket` prohibido) | `test_funciona_sin_red` | PASA |
| Misma entrada, misma respuesta (20 repeticiones) | `test_mismo_pedido_misma_respuesta` | PASA |
| Ningún archivo de `backend/app` importa librerías de IA (openai, anthropic, google, langchain, ollama…) ni clientes HTTP | `test_el_backend_no_importa_librerias_de_ia_ni_clientes_http` | PASA |

Las reglas (gustos, exclusiones, tamaños por personas, presupuesto, desempate por menor precio) están en
`backend/app/modules/recomendaciones/motor.py` y no dependen de claves ni servicios externos. T4-14
(API de IA generativa) es opcional y no se integró: el asistente funciona completo sin ella.

## Casos de borde verificados
* Validaciones del diseño T3-01: presupuesto negativo, cero o no numérico; personas 0, negativas o decimales;
  el mismo ingrediente en «sí quiero» y «no quiero» → `422` con el mensaje del diseño.
* Más de 50 personas → `GRUPO_GRANDE` con el teléfono de atención; 50 personas sí se recomiendan
  (10 Familiar + 5 Mediana, respetando el máximo de 10 unidades por tamaño).
* Tildes, mayúsculas y plural («Champiñón» = «Champiñones»); «Sin preferencia» y «Ninguno» no filtran;
  palabras que no son ingredientes se devuelven en `no_reconocidos`.
* Solo se ofrecen pizzas activas, disponibles, de categoría activa y tamaños activos: Navarra (no disponible)
  y Hawaiana (inactiva) nunca aparecen; un tamaño desactivado deja de ofrecerse (`test_tamano_inactivo_o_producto_no_disponible_no_se_ofrece`).
* Las dos rutas del asistente quedaron en la lista de rutas públicas de `test_seguridad_api.py` (T4-11).

## Archivos de prueba
`tests/test_motor_recomendaciones.py` y `tests/test_mas_vendidas.py` (motor, sin BD),
`tests/test_validacion_hu09.py` (esta tarea), `tests/test_recomendaciones_api.py` (API con repositorio en
memoria) y `tests/test_recomendaciones_bd.py` (PostgreSQL real con `datos_demo.sql`).


## Revalidación del 13 de diciembre de 2026

**Hallazgo:** en `develop` y `main` las rutas `POST /recomendaciones` y `GET /recomendaciones/mas-vendidas` no estaban
registradas en `backend/app/main.py` (se perdieron con T4-17, commit `c314552`). El chat recibía 404 y usaba siempre el
cálculo local de respaldo, y 22 pruebas del backend fallaban. Además, el chat enviaba campos distintos a los del contrato.

**Corrección en esta rama** (solo lo de HU-09, sin el panel de cupones del PR #112 que se cerró):
* `backend/app/main.py`: se vuelven a registrar las dos rutas; quedan como públicas en `test_seguridad_api.py`.
* `frontend/src/api/recomendaciones.js`: traduce las respuestas del chat al contrato (`gustos`, `evitar`, `presupuesto`,
  `personas`) y la respuesta de la API a las tarjetas; un `422` devuelve al chat a la pregunta del campo con problema.
* `Asistente.jsx`: cuando no hay coincidencias muestra las `alternativas` (más entregadas) además de «Ajustar respuestas».

**Resultados**
| Comprobación | Resultado |
|---|---|
| Backend completo con PostgreSQL 16 real (`pytest`) | 511 aprobadas |
| Pruebas de HU-09 y seguridad ([salida](T4-13_pytest_salida.txt)) | 118 aprobadas |
| Frontend (`npx vitest run`) y `vite build` | 102 aprobadas · build correcto |
| `database/pruebas/integridad_pedidos.sql` sobre la BD cargada | sin errores |

**Prueba de punta a punta contra la API con `datos_demo.sql`:**
| Caso | Respuesta |
|---|---|
| Queso, sin chorizo, $ 60.000, 2 personas | Margarita, Vegetariana y Cuatro quesos (Mediana), cada una con precio real y motivo |
| «Caviar» (no existe) | «No encontré pizzas con esas preferencias…», alternativas Margarita, Pamplona y Vegetariana; `no_reconocidos: [caviar]` |
| $ 5.000 para 4 personas | «La opción más económica para 4 personas cuesta $ 48.900, por encima de tu presupuesto…» |
| Queso en «sí» y en «no» | `422`: «Mencionaste ese ingrediente en las dos respuestas. ¿Lo quieres o no?» |
| Más vendidas | Ranking solo con unidades entregadas (Margarita primero, 3 unidades) |

El motor sigue sin usar ninguna IA externa ni red (`test_funciona_sin_red`, `test_el_backend_no_importa_librerias_de_ia_ni_clientes_http`).

---
> **Alcance y autoría:** esta tarea se rige por `docs/NOTA_ALCANCE_Y_AUTORIA.md` (adicionales y responsable real de cada commit).
