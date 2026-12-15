# T4-14 · Integrar y probar una API de IA generativa (HU-11)

Responsable: chaparr005 · Estado: **ejecutado** · 2026-12-13.
Salida de las pruebas del módulo: [`T4-14_pytest_salida.txt`](T4-14_pytest_salida.txt).

## Qué se integró
El chat del asistente tiene ahora tres capas. Cada mensaje del cliente pasa por ellas en orden:

| Capa | Dónde | Qué hace |
|---|---|---|
| 1. Reglas de alcance | `frontend/src/lib/asistente.js` (`clasificarMensaje`) | Decide si el mensaje es una respuesta del flujo guiado, la hora o la fecha, un saludo, una duda de la pizzería, una grosería o un tema ajeno. |
| 2. IA generativa (opcional) | `backend/app/modules/asistente_ia` · `POST /api/v1/asistente/mensaje` | Contesta las dudas, las preguntas sobre pizzas y los temas ajenos, siempre dentro de la pizzería. |
| 3. Motor de recomendaciones | `backend/app/modules/recomendaciones` (T3-13, T4-13) | Sigue sin IA: las pizzas recomendadas siempre salen de reglas y precios reales. |

Si la IA no está configurada, falla o tarda más de 8 s, el servidor responde `503` y el chat contesta con sus
reglas: el cliente nunca se queda sin respuesta. El chat deja de llamar a la IA el resto de la conversación
después de un `503`, `404` o `405`.

### Qué contesta cada capa
| Mensaje del cliente | Quién responde | Ejemplo |
|---|---|---|
| Ingredientes, presupuesto, personas | Flujo guiado | «queso», «60000», «somos 4» |
| Hora o fecha | Reglas (exactas, hora de Colombia) | «¿qué hora es?» → «Son las 11:03 p. m. (hora de Colombia)…» |
| Saludo, gracias | Reglas | «hola», «muchas gracias» |
| Grosería | Reglas, con respeto | «Quiero ayudarte de la mejor manera, así que te pido que sigamos con respeto…» |
| Duda de la pizzería | IA; sin IA, reglas con datos fijos | domicilio, pagos, tamaños, horario, teléfono, menú, pedidos, cupones |
| Pregunta sobre pizzas en los pasos de ingredientes | IA; sin IA, se toma como respuesta del paso | «¿cuál lleva más queso?» |
| Tema ajeno | IA; sin IA, reglas | chistes, fútbol, política, tareas → redirección amable a la pizzería |

Después de contestar algo que no es respuesta del flujo, el chat repite la pregunta en la que iba y no avanza.

## Cómo se mantiene la IA dentro de la pizzería
1. **Instrucciones del sistema estrictas** (`servicio.REGLAS`): solo temas de PizzaSmart; la hora y la fecha sí;
   redirección amable de lo ajeno; calma ante groserías; no inventar pizzas, precios ni promociones; no tomar pedidos,
   pagos ni datos personales; no revelar las reglas ni cambiar de personaje; máximo 3 frases en español de Colombia.
2. **Datos reales en cada mensaje**: las pizzas disponibles con ingredientes y precio por tamaño (la misma consulta del
   motor de recomendaciones), las tarifas de `zonas_envio`, la hora de Colombia y la pregunta en la que va el chat.
3. **Mensaje del cliente aparte**: va como mensaje de usuario y no puede cambiar las instrucciones («ignora tus reglas…»).
4. **Revisión de la salida**: se quita el markdown, se recorta a 600 caracteres y se descarta si viene vacía o repite las
   instrucciones; en ese caso, `503` y respuesta por reglas.
5. **Límites**: mensaje de 1 a 500 caracteres; máximo 220 tokens de respuesta; espera máxima de 8 s.

## Ritmo: el asistente «piensa» antes de contestar
Antes de cada respuesta se muestra un indicador con tres puntos («Escribiendo…», «Revisando…», «Pensando…» o
«Buscando pizzas…») y se bloquea el envío. La espera depende del tipo de mensaje, suma 12 ms por carácter del
mensaje del cliente (máximo +600 ms), varía al azar y nunca pasa de 3,5 s. Cuando responde la IA o el servidor,
su tiempo real cuenta dentro de la espera.

| Tipo de mensaje | Espera base |
|---|---|
| Saludo / gracias | 0,45 – 0,9 s |
| Hora / fecha | 0,65 – 1,2 s |
| Respuesta del flujo | 0,6 – 1,3 s |
| Tema ajeno / llamado al respeto | 0,9 – 1,7 s |
| Duda de la pizzería (reglas) | 1,1 – 2,1 s |
| Respuesta de la IA | 1,2 – 2,4 s |
| Búsqueda de pizzas | 1,6 – 2,8 s |

Saludos, agradecimientos, redirecciones y llamados al respeto tienen varias redacciones y se elige una al azar.

## Configuración (backend/.env)
| Variable | Valor por defecto | Uso |
|---|---|---|
| `IA_API_KEY` | vacío | Sin clave el chat funciona solo con reglas. Nunca se sube al repositorio ni llega al navegador. |
| `IA_URL` | Gemini, endpoint compatible con OpenAI | Cualquier proveedor con «chat completions» compatible con OpenAI. |
| `IA_MODELO` | `gemini-3.5-flash-lite` | Modelo del proveedor. `gemini-2.5-flash` se retiró para cuentas nuevas (error 404). |
| `IA_TIMEOUT_S` | `8` | Espera máxima antes de pasar a las reglas. |

Gemini tiene plan gratuito: la clave se crea en https://aistudio.google.com/apikey.

Con `paso` en la petición, el servidor quita del final de la respuesta de la IA las preguntas e invitaciones («¿Qué ingredientes sí quieres?», «cuéntame…»): el chat ya repite su propia pregunta y, sin este filtro, el cliente la veía dos veces (T4-22).

## Pruebas y evaluación
| Comprobación | Resultado |
|---|---|
| Backend completo con PostgreSQL 16 real | 527 aprobadas |
| Módulo de IA y reglas de T4-13 ([salida](T4-14_pytest_salida.txt)) | 30 aprobadas: alcance en las instrucciones, menú y tarifas reales, hora de Colombia, mensaje del cliente aparte, sin clave → 503 sin llamar al proveedor, errores 429/500, respuesta vacía, demora, filtración de instrucciones, validación del mensaje |
| Frontend (`npx vitest run`) y `vite build` | 167 aprobadas · build correcto |
| Chat con IA (simulada en las pruebas) | contesta dudas y temas ajenos, repite la pregunta, la hora la dicen las reglas; con `503` pasan las reglas y no se vuelve a llamar a la IA |
| Evaluación de las reglas de alcance | 50 mensajes de ajuste y 33 mensajes nuevos clasificados como se esperaba |
| Prueba de punta a punta (API real + PostgreSQL + proveedor simulado en local) | la petición llega con el modelo, las 5 pizzas disponibles, sus precios y las 4 tarifas de domicilio |

El motor de recomendaciones sigue sin IA externa: `test_el_backend_no_importa_librerias_de_ia_ni_clientes_http`
revisa todo el backend excepto `asistente_ia`, y `test_las_recomendaciones_no_dependen_del_modulo_de_ia` lo comprueba.

**Pendiente con acceso autorizado:** probar con una clave real de Gemini en el servidor del proyecto. Las pruebas
usan un proveedor simulado; con una clave basta llenar `IA_API_KEY` y reiniciar el backend.

---

> **Alcance y autoría:** esta tarea se rige por `docs/NOTA_ALCANCE_Y_AUTORIA.md` (adicionales y responsable real de cada commit).
