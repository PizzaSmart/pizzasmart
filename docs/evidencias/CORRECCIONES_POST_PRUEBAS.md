# Correcciones posteriores a las pruebas del equipo

Registro breve de los errores que los compañeros encontraron al probar la beta publicada
(frontend en Vercel, API en Render, base de datos en Neon). No son tareas nuevas del tablero (T4-xx):
son correcciones de mantenimiento, una por cada hallazgo, con su prueba automática.

- **Fecha de las correcciones:** 15 de diciembre de 2026
- **Ramas:** `fix/errores-pruebas-equipo` → `develop` → `main`
- **Verificación:** frontend 391 pruebas (vitest) · backend 725 pruebas (pytest) · `npm run build` correcto.

| # | Error reportado | Causa | Corrección | Archivos principales |
|---|---|---|---|---|
| 1 | Panel de admin/empleado desordenado en celular | `.section-wrap` dejaba el panel con ancho `100% − 40 px`; cabecera y menú sin ajuste a 390 px | Ancho completo en móvil, cabecera compacta, menú con desplazamiento horizontal | `frontend/src/pages/Panel.css` |
| 2 | La hora del pedido no coincide con la real (5:08 p. m. en vez de 12:08) | La BD guarda `TIMESTAMP` en UTC sin zona; el navegador la leía como hora local | La sesión de BD fija UTC; el frontend interpreta la fecha como UTC y la muestra en `America/Bogota` | `backend/app/core/database.py`, `frontend/src/lib/formato.js`, `pedidosLocales.js`, `pedidosAdmin.js` |
| 3 | El asistente de IA repite al final «¿Qué ingredientes sí quieres?» tras responder una duda | La respuesta añadía siempre la pregunta del paso | La respuesta ya no añade la pregunta (los botones/paso siguen visibles) | `frontend/src/components/Asistente.jsx` |
| 4 | El cuadro del chat pierde el cursor al enviar | El campo se deshabilitaba mientras la IA pensaba | Se devuelve el foco al campo al terminar la respuesta | `frontend/src/components/Asistente.jsx` |
| 5 | Al escribir «15» personas el chat vuelve al presupuesto | El presupuesto se guardaba como frase («Mi presupuesto es de 350.000») y no se podía interpretar | El intérprete acepta frases de presupuesto y de personas («somos 15») | `frontend/src/lib/asistente.js` |
| 6 | Boletín del pie: al enviar no desaparece y la flecha no hace nada | El formulario no tenía lógica | Validación del correo, mensaje de gracias y el campo desaparece (demostración: no se guarda el correo) | `frontend/src/components/Footer.jsx` |
| 7 | «Términos» y «Privacidad» no abren nada | Enlaces sin destino | Páginas `/terminos` y `/privacidad` | `frontend/src/pages/Legal.jsx`, `App.jsx` |
| 8 | El modal «Únete a PizzaSmart» se cierra al seleccionar texto | Se cerraba con cualquier `click` sobre el fondo, también al soltar el ratón fuera tras arrastrar | Solo cierra si el clic empieza y termina sobre el fondo | `frontend/src/components/AuthModal.jsx`, `admin/ModalAdmin.jsx` |
| 9 | El teléfono (Nequi/Daviplata/contacto) acepta letras sin avisar | Sin filtro | Solo números, `+`, espacios y guion; aviso «Este campo es solo para números.» | `frontend/src/components/CartDrawer.jsx`, `lib/formato.js` |
| 10 | Hay que pulsar «Ver detalle» o «+» para abrir un producto | Solo los botones navegaban | Toda la tarjeta abre el producto (los botones conservan su función) | `frontend/src/components/TarjetaPizza.jsx`, `styles/extras.css` |

## Segunda ronda (15 de diciembre de 2026, tarde)

| # | Error reportado | Causa | Corrección | Archivos principales |
|---|---|---|---|---|
| 11 | En un celular con zoom o letra grande desaparece el botón «Empezar de nuevo» | La ventana del chat usaba `100vh` (incluye la barra del navegador) y las respuestas rápidas ocupaban tres filas | La ventana se ajusta a `100dvh`, la cabecera no se sale y las respuestas rápidas van en una sola fila con desplazamiento | `frontend/src/components/Asistente.css` |
| 12 | Las respuestas rápidas estorban cuando contesta la IA | Se mostraban siempre, aunque la IA ya conversara libremente | Cuando la IA contesta, las respuestas rápidas se esconden detrás de «Mostrar sugerencias»; si no hay IA (503/404) siguen a la vista | `frontend/src/components/Asistente.jsx`, `Asistente.test.jsx` |
| 13 | (Revisión previa al video) En un portátil a 1280 px la tabla de pedidos del panel cortaba «Pendiente», «En preparación» y el botón de acción | El detalle del pedido iba al lado de la tabla hasta 1180 px y la tabla quedaba en ~480 px | El detalle pasa debajo de la tabla por debajo de 1500 px; a 1536 y 1920 px sigue al lado | `frontend/src/pages/Panel.css` |
| 14 | (Revisión previa al video) En celular, la nota de las tablas de Cupones y Usuarios quedaba en una columna de ~80 px y el menú mostraba una barra de desplazamiento blanca | El `<caption>` de la tabla convertida en bloques se encogía; barra nativa sin estilo | La nota ocupa todo el ancho y la barra del menú es delgada y oscura | `frontend/src/pages/panel/AdminTablas.css`, `Panel.css` |
