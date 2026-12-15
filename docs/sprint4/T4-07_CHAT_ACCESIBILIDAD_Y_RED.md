# T4-07 · Corrección del chat, conexión con la API y errores de red (Julián)

**Entrada que faltaba:** la retroalimentación de la Review del Sprint 3. Se aplicó el entregable de diseño **T4-01 (Revisión del chatbot)** y se endureció el manejo de red. Si la Review dejó otras observaciones, pásenlas.

## Revisión de accesibilidad de T4-01 → estado
| Aspecto | Estado en el mockup | Ahora |
|---|---|---|
| Nombre del panel y controles | Cumple | Se mantiene (`role="dialog"` con nombre, campo, Enviar y Cerrar con etiqueta) |
| Cierre con teclado | Cumple | Esc cierra |
| **Foco al cerrar** | Pendiente | Vuelve al botón que abrió el asistente (el banner del menú o el botón flotante) |
| **Foco al abrir** | Mejorable | Pasa al campo «Tu respuesta» |
| **Lectores de pantalla** | Pendiente | `role="log"`, `aria-live="polite"` y `aria-busy` mientras busca |
| **Contraste de «Enviar»** | Pendiente (3,12:1) | `#D93E0D` (≈4,5:1) en Enviar, burbuja del usuario y «Ver detalle y pedir» |
| **Tamaño de texto** | Mejorable | Mensajes 14 px; etiquetas 12 px |
| **Respuestas rápidas** | Mejorable (35 px) | 44 px de alto (también botones del chat y cerrar) |

## Conexión con la API y errores de red
- **Tiempo máximo de 30 s por petición** (`api/cliente.js`): antes una petición colgada dejaba la pantalla cargando para siempre (un servidor gratuito «dormido» puede tardar). Ahora falla con `TIEMPO_AGOTADO` y mensaje claro; cuenta como error de red (`esRed`) y las pantallas ya muestran «Reintentar».
- **Sin internet:** mensaje específico («Parece que no tienes conexión a internet…»).
- **Chat:** si la búsqueda pasa de 6 s avisa «el servidor puede estar despertando» y ofrece **Cancelar**; al cerrar el chat o empezar de nuevo se cancela la petición en curso (no aparecen respuestas viejas). Tras un error la conversación se conserva y **Reintentar** vuelve a consultar sin repetir las preguntas.
- **T4-03 (panel):** textos del tablero de pedidos ≥ 12 px y botones de 44 px en móvil.

## Pruebas
`api/cliente.test.js` (4: tiempo agotado, cancelación del llamador, sin internet, respuesta normal) y `Asistente.test.jsx` (+4: foco, `role="log"`, red con reintento, búsqueda lenta con cancelar). **Total del frontend: 191 pruebas.**

## Sin hacer
- Pruebas con lector de pantalla real y con usuarios (T4-01 tampoco las incluye).
- «Ver las más vendidas» dentro del chat: marcado «Propuesto» en el diseño; depende de T3-14/T4-10.
