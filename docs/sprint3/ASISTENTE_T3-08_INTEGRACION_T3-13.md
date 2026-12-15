# T3-08 · Integración del asistente con T3-13 (`POST /recomendaciones`)

Contrato real (backend, Chaparro): `docs/contratos/api_sprint3_recomendaciones.md`. Este documento solo dice cómo lo usa el frontend.

- Las 4 preguntas se hacen una por una; **al terminar la P4** se envía todo junto, tal como lo escribió la persona: `{ingredientes_si, ingredientes_no, presupuesto, personas}` (en `ingredientes_*` va el texto de la respuesta, p. ej. `"queso y chorizo"`, `"Ninguno"`).
- **Toda la interpretación y validación la hace el servidor.** El frontend ya no valida presupuesto/personas/ingredientes en cada paso.
- **422 `DATOS_INVALIDOS`**: se muestra `detalles[0].mensaje` como mensaje del asistente y el chat vuelve a la pregunta de `detalles[0].campo` (`ingredientes_si`→P1, `ingredientes_no`→P2, `presupuesto`→P3, `personas`→P4). Las demás respuestas se conservan: al corregir, consulta de nuevo sin repetir preguntas.
- **Conflicto** (mismo ingrediente en P1 y P2): el 422 trae `detalles[0].ingredientes`; el chat ofrece «Sí lo quiero» (se quita de «no») y «No lo quiero» (se quita de «sí») y consulta de nuevo.
- **200**: `mensaje` (texto previo a las tarjetas), hasta 3 `recomendaciones` (tarjeta: imagen, `etiqueta`, `nombre · tamano`, `precio_unitario`, `razon`, botón «Ver detalle y pedir» → `/pizza/{producto_id}?variante={variante_id}`), `nota` y `no_reconocidos` («No reconocí: … Seguí con lo demás.»). Si `cantidad` > 1 la tarjeta dice «2 × Familiar … total $X».
- **Sin resultados** es un 200 con `recomendaciones: []`: se muestra `mensaje` con «Ajustar respuestas» y «Ver el menú completo».
- **404/405** (modo demo o servidor sin la ruta): `consultaLocal` (`src/lib/asistente.js`) calcula en el navegador con el catálogo público y devuelve la misma forma. No se usa con el backend real.
- **Alternativas (T3-14):** si `recomendaciones` viene vacía y trae `alternativas` (mismo formato), se muestra `mensaje` y luego `mensaje_alternativas` con las tarjetas de `alternativas` (máx. 3) y los botones «Ajustar respuestas» y «Ver el menú completo». Si hay recomendaciones, las alternativas no se muestran.
- Pendiente de T3-14: etiquetas «Más entregada» / «Disponible» (el frontend las pinta tal cual llegan).
