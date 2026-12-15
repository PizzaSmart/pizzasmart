# Verificación de los contratos de API contra el backend real

**Fecha:** 14-dic-2026. **Código:** `develop` (zip `pizzasmart-develop`). **Entorno:** PostgreSQL 16 nueva (`esquema.sql` + `datos_demo.sql` + `auditoria_triggers.sql` + `crear_usuarios --demo`), backend con `uvicorn`, peticiones reales con un script (login, registro, catálogo, pedidos, tablero, recomendaciones, admin, asistente). La IA no se probó con clave real en esta verificación (sin clave responde 503, como dice el contrato).

## Resultado por contrato
| Contrato | Afirmaciones probadas | Resultado |
|---|---|---|
| `api_sprint2.md` (auth) | login 200/401, registro 201/409/422 (mín. 8), `/auth/me`, roles | ✔ coincide |
| `api_sprint2.md` (catálogo) | `categoria_nombre`, `precio_desde`, `disponible`; variantes con `detalle` y `precio_total` | ✔ |
| `api_sprint2.md` (pedidos) | 201 con campos del comprobante; 409 `PRECIO_CAMBIADO` (línea y total); 422 `costo_envio` 6.000, cantidad 11, cupón malo, fuera de cobertura (15 km); 403 empleado; 401 sin token; 404 pedido ajeno; `RECOGER` = envío 0; cupón `PIZZA10` = 10 %; `metodo_pago` fuera de lista → 422 | ✔ |
| `api_sprint3.md` (tablero) | filtros `estado`/`desde`/`hasta`/`limite` (501 → 422, desde>hasta → 422); salto, repetir, estado inexistente, pedido ya entregado → 409/422; 404; 403 cliente | ✔ |
| `api_recomendaciones.md` | `RECOMENDACIONES`, `SIN_COINCIDENCIAS`, `PRESUPUESTO_INSUFICIENTE`, `GRUPO_GRANDE`; 422 (presupuesto ≤ 0, texto > 60, ingrediente repetido); `mas-vendidas` con límite 0 u 11 → 422 | ✔ (texto sobre IA desactualizado → corregido) |
| `CONTRATO_T3-09_CATALOGO_ADMIN.md` | listar, crear, PUT, PATCH activo, 403 empleado, ingredientes como texto → 422 | ✔ (faltaban `DELETE`, rutas de variantes y `/admin/ingredientes` → agregadas; `DELETE` de un producto con pedidos responde 409) |

## Diferencias encontradas y corregidas
1. `api_recomendaciones.md` decía «no se usa ningún servicio de IA externo»: desde T4-14 existe `POST /asistente/mensaje` (solo preguntas libres; las recomendaciones siguen por reglas). Corregido y documentado en `api_sprint4_asistente.md` (nuevo).
2. `sprint2/CONTRATO_API_SPRINT2.md` decía que `distancia_km` solo podía ser 2, 5, 8 o 12: el servidor acepta cualquier distancia hasta 15 km y calcula la zona (≤3 km $5.000 · ≤6 $7.500 · ≤10 $11.000 · ≤15 $15.000). Corregido.
3. Mismo documento: «Mis pedidos» seguía descrito como solo local; el backend ya tiene `GET /pedidos/mis` (el frontend aún no lo usa). Aclarado.
4. `CONTRATO_T3-09_CATALOGO_ADMIN.md`: faltaban 5 rutas reales. Agregadas.
5. `docs/contratos/README.md` estaba vacío: ahora es un índice.
6. `INSTALACION.md` no explicaba la configuración de la IA. Agregado un párrafo.

## Pendiente (no se pudo cerrar desde la documentación)
- `backend/.env.example` y `T4-14_informe.md` siguen con `IA_MODELO=gemini-2.5-flash`, modelo retirado para cuentas nuevas (404). Lo debe cambiar Chaparro (backend) y adjuntar una prueba con clave real.
- Referencias de versión de mockup: unificadas a **V4** (la vigente) en documentos, comentarios del código y SQL (35 menciones en 28 archivos). Solo cambian comentarios y textos; no cambia ninguna lógica.
- El contrato de estadísticas (`api_sprint4_estadisticas.md`) llega con el paquete de base de datos.
- Las carpetas `diseno/` son imágenes del mockup V4 ya comprobadas por el equipo; no se re-verificaron aquí.
