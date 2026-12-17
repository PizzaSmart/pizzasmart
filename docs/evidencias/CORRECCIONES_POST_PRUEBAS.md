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

## Tercera ronda (16 de diciembre de 2026): reporte de pruebas automáticas (QA)

| # | Error reportado | Causa | Corrección | Archivos principales |
|---|---|---|---|---|
| 15 | (H-01) Al recargar (F5) una pantalla del panel aparece «sesión no válida» o datos vacíos | El token se registraba en un `useEffect` del proveedor de sesión, que corre después de los de las pantallas: su primera petición salía sin token (401) | El enlace con el token se registra en un `useLayoutEffect`, que corre antes | `frontend/src/context/AuthContext.jsx`, `AuthRecarga.test.jsx` |
| 16 | (H-03) «Mis pedidos» no mostraba los cambios de estado | Leía una copia guardada en el navegador, aunque el backend ya tenía `GET /pedidos/mis` | Lee del servidor, trae el comprobante de `GET /pedidos/{id}` y se refresca cada 20 s | `frontend/src/pages/MisPedidos.jsx`, `api/pedidos.js`, `api/demo.js` |
| 17 | El chat contestaba con un texto genérico («llámanos») al preguntar por un pedido ya hecho | La intención «pedido» devolvía un texto fijo | El chat consulta `GET /pedidos/mis` y dice el estado real (pendiente / en preparación / entregado); sin pedidos: «Aún no has realizado ningún pedido…»; sin sesión pide iniciar sesión. No existe el estado «en camino» y no se afirma | `frontend/src/lib/asistente.js`, `components/Asistente.jsx` |
| 18 | (H-10/H-18) La portada decía siempre «Abierto ahora» y el chat no sabía la hora de apertura | Texto fijo; solo existía la hora de cierre | Horario 12:00–23:00 en una sola fuente (`lib/horario.js`), insignia real y mismo dato en la IA | `frontend/src/lib/horario.js`, `Inicio.jsx`, `backend/.../asistente_ia/servicio.py` |
| 19 | (H-17) La IA no sabía cuál es la pizza más vendida | El contexto de la IA no traía ventas | El contexto incluye las 3 más vendidas (o avisa que aún no hay entregas) | `backend/app/modules/asistente_ia/servicio.py` |
| 20 | (H-08/H-22) Sin IA, una pregunta libre se tomaba como respuesta del paso | Cualquier texto corto se aceptaba | Si la IA no contesta una pregunta, el chat lo dice y permite reintentar sin avanzar el paso | `frontend/src/components/Asistente.jsx` |
| 21 | (H-09) Textos que prometían «personaliza la masa» y «tiempo real» | Copy sin respaldo en el producto | Texto ajustado a lo que existe | `Inicio.jsx`, `CartDrawer.jsx` |
| 22 | (H-04) La dirección del local es de Bogotá con coordenadas de Pamplona | Dato semilla | **Datos, no código:** el administrador la cambia en el panel → «Local» → «Buscar en el mapa» | (base de datos) |

## Cuarta ronda (16 de diciembre de 2026): resto del reporte QA

| # | Error reportado | Causa | Corrección | Archivos principales |
|---|---|---|---|---|
| 23 | (H-11) Al enviar textos muy largos en el registro salían mensajes en inglés («String should have at most 150 characters») | El servidor devolvía el mensaje de Pydantic tal cual | Los errores de validación se traducen al español («Es demasiado largo: máximo 150 caracteres.», «Este campo es obligatorio.», etc.) | `backend/app/core/errores.py`, `tests/test_errores_respuestas.py` |
| 24 | (H-12) El boletín del pie aceptaba `<script>…@test.com` y correos de 260 caracteres | La validación solo pedía algo antes y después de la `@` | Solo letras, números y `. _ % + -`, dominio válido y máximo 150 caracteres | `frontend/src/components/Footer.jsx` |
| 25 | (H-13) `Esc` no cerraba el carrito ni el detalle de un pedido en el panel | Solo cerraban con × o clic fuera | `Esc` los cierra, igual que el modal de acceso y el chat | `CartDrawer.jsx`, `pages/panel/PedidosAdmin.jsx` |
| 26 | (H-15) En el celular no había cómo registrarse desde la cabecera | El botón se oculta por espacio en ≤ 480 px | «Registrarse» aparece dentro del menú del celular | `Header.jsx`, `styles/extras.css` |
| 27 | (H-16) El foco del teclado (`Tab`) casi no se veía sobre el fondo oscuro | Contorno de 1 px del color del fondo | Contorno blanco de 2 px con halo naranja en todos los controles | `styles/extras.css` |
| — | (H-05) Categoría vacía mostraba tarjetas de carga | No es un error del código: el estado vacío existe y tiene prueba; lo observado fue una carga lenta del servidor gratuito (se «duerme») | Sin cambios | `pages/Menu.jsx`, `Menu.test.jsx` |

## Quinta ronda (16 de diciembre de 2026, noche): revisión del profesor

| # | Observación | Causa | Corrección | Archivos principales |
|---|---|---|---|---|
| 28 | La portada mostraba «★★★★★ 4.9 · Más de 1.200 pedidos» con tres avatares: una calificación y una cifra que no salen de ningún dato del sistema (no existe módulo de reseñas) | Texto del mockup | Se quita el bloque completo; no se toca la base de datos | `frontend/src/pages/Inicio.jsx` |
| 29 | «Seguimiento en vivo» / «Síguela en vivo» prometía algo que el sistema no hace (el cliente consulta el estado en «Mis pedidos» y se actualiza cada 20 s) | Texto del mockup | «Sigue tu pedido: pendiente, en preparación, entregado» | `Inicio.jsx` |
| 30 | El botón «Iniciar sesión» era solo texto y casi no se veía | Sin borde | Botón con contorno naranja, como «Registrarse» pero sin relleno | `frontend/src/styles/extras.css` |

## Sexta ronda (16 de diciembre de 2026, noche): QA automatizado del chat (informe `QA_Chat_PizzaSmart.pdf`)

75 casos definidos, 72 ejecutados, 62 aprobados, 10 fallos (ninguno Crítico ni Alto). Se mantienen 60 mensajes reales a la IA como tope por la cuota.

| # | Hallazgo | Causa | Corrección | Archivos principales |
|---|---|---|---|---|
| 31 | (C-22) «mil gracias», «te agradezco», «hora actual» o «tengo un código PIZZA10» avanzaban de paso | En los pasos de presupuesto y personas, «mil» o cualquier número se tomaba como respuesta antes de revisar la intención | Las intenciones claras (gracias, hora, fecha, saludo, cupón con código) se evalúan primero; «hora actual» se contesta con reglas | `lib/asistente.js` |
| 32 | (C-11) «mucho» como presupuesto se mandaba a la IA y desordenaba el flujo | Texto sin números en un paso numérico se trataba como tema ajeno | Una o dos palabras sin pregunta se toman como respuesta mal escrita y el chat vuelve a pedir el número, sin gastar IA | `lib/asistente.js` |
| 33 | (C-12) Presupuesto de miles de millones mostraba «Debe ser menor o igual a 10000000.0.» | Lo rechazaba el servidor con un texto técnico | Se valida antes de llamar al servidor: «El presupuesto máximo es $ 10.000.000…» | `lib/asistente.js`, `Asistente.jsx` |
| 34 | (C-13) «1e9» respondía «Indícame un solo valor» | Se leía como dos cantidades | «Escribe el presupuesto solo con números, por ejemplo 60000.» | `lib/asistente.js` |
| 35 | (C-23) La IA decía «teléfono y WhatsApp» | El contexto del negocio incluía WhatsApp, que el sitio no publica | El contexto dice que solo hay teléfono | `backend/app/modules/asistente_ia/servicio.py` |
| 36 | (C-42) La IA citaba una pizza que no estaba en el ranking real de más vendidas | La IA añadía una tercera pizza por su cuenta | Regla nueva: citar solo la línea «Más vendidas» del contexto y decir si hay menos de tres | `backend/app/modules/asistente_ia/servicio.py` |
| 37 | (C-01) «No encontré pizzas con esas preferencias» y debajo tres tarjetas | El texto no explicaba las tarjetas | «…pero estas son las más cercanas: no llevan lo que no quieres y caben en tu presupuesto» | `Asistente.jsx`, `lib/asistente.js` |
| 38 | (C-54) El campo aceptaba 5.000 caracteres y el servidor solo 500 | Sin límite en el campo | `maxLength=500` | `Asistente.jsx` |
| 39 | «¿eres una IA?» recibía una respuesta mal construida de la IA; «hey, ¿qué tal?» no saludaba | Iba a la IA / el saludo exigía coincidencia exacta | Respuesta fija y honesta («asistente virtual… inteligencia artificial») y saludos con segunda frase | `lib/asistente.js` |
| — | (C-02) Etiqueta «Más entregada» en las 3 tarjetas, (C-14) ingredientes sin tilde en el mensaje, (C-60) F5 reinicia el chat, el chat no atrapa el foco del teclado | Comportamientos actuales del servidor y de la interfaz, de severidad Baja | Sin cambios por ahora; quedan anotados como mejoras | — |
| 40 | (C-42, comprobado en producción) La IA seguía citando una pizza que no estaba en el ranking real de más vendidas, aun con la regla nueva en sus instrucciones | Un modelo de lenguaje no garantiza copiar una lista exacta | Las preguntas de «más vendidas» ya no pasan por la IA: el servidor responde con el mismo conteo del ranking (solo pedidos entregados) y el chat las reconoce en cualquier paso | `backend/app/modules/asistente_ia/servicio.py`, `router.py`, `frontend/src/lib/asistente.js` |

## Séptima ronda (17 de diciembre de 2026): cuenta del usuario

| # | Observación | Causa | Corrección | Archivos principales |
|---|---|---|---|---|
| 41 | En «Crear mi cuenta» el botón quedaba pegado al campo «Confirmar contraseña» | En el registro no hay la fila de opciones del inicio de sesión que lo separaba | Margen entre el último campo y el botón | `frontend/src/styles/extras.css` |
| 42 | No había forma de cambiar la contraseña ni el correo | Función no implementada | Al tocar el nombre de usuario en la cabecera (o «Mi cuenta» en el menú del celular) se abre una ventana con «Cambiar contraseña» y «Cambiar correo»; ambos piden la contraseña actual. Nuevos endpoints `PATCH /auth/me/password` y `PATCH /auth/me/email` (sin cambios en el esquema de la base de datos) | `backend/app/modules/auth/*`, `frontend/src/components/CuentaModal.jsx`, `Header.jsx`, `context/AuthContext.jsx`, `api/auth.js` |
| 43 | Las tres cuentas de demostración son públicas: cualquiera podría cambiarles la clave y dañar la demostración | — | El servidor responde 403 si se intenta modificar `cliente@`, `empleado@` o `admin@pizzasmart.co`; una cuenta nueva sí puede | `backend/app/modules/auth/router.py` |
| 44 | «Mi cuenta» salía cortada en la tienda, y el empleado y el administrador no tenían cómo abrir su perfil (el panel no tiene la cabecera) | La ventana se dibujaba dentro de la cabecera, cuyos efectos encierran a los elementos fijos; el panel no tenía el acceso | La ventana se dibuja fuera de la cabecera; en el panel, la persona del menú lateral es un botón que abre «Mi cuenta»; las cuentas de demostración ven su perfil con un aviso en lugar de los formularios | `components/CuentaModal.jsx`, `pages/Panel.jsx`, `pages/Panel.css`, `lib/sesion.js` |
| 45 | «La pizza Navarra que trae» (pregunta sin signos) se tomaba como ingrediente y el chat seguía con las preguntas por defecto en vez de contestar | Solo se reconocían como preguntas los mensajes con «?» o que empezaran por una palabra interrogativa | El chat reconoce preguntas libres con «trae», «lleva», «tiene», «cuesta», «recomiendas», etc. y las manda a la IA. Si la IA falla, avisa «El asistente con IA no está disponible en este momento. Seguimos con las preguntas por defecto.», reinicia el chat y vuelve a las preguntas guiadas; si ya se sabía que la IA no estaba, solo avisa y repite la pregunta del paso | `frontend/src/lib/asistente.js`, `components/Asistente.jsx` |

## Octava ronda (17 de diciembre de 2026): prueba del chat como cliente normal (45 mensajes)

69 % de las respuestas correctas; precios, ingredientes, horario, dirección y teléfono coincidieron con el sitio. Los errores fueron de comprensión de frases libres.

| # | Observación | Corrección | Archivos principales |
|---|---|---|---|
| 46 | «algo para un niño» y «y una familiar» se tomaban como ingredientes | En los pasos de ingredientes, los pedidos con tamaño, personas u ocasión se mandan a la IA | `frontend/src/lib/asistente.js` |
| 47 | «cuánto sale el envío a 5 km» se tomaba como presupuesto de 5 | Una intención con forma de pregunta tiene prioridad sobre un número | `frontend/src/lib/asistente.js` |
| 48 | «esto no sirve» recibía «Indícame un número de personas válido» | Respuesta de disculpa con el teléfono | `frontend/src/lib/asistente.js` |
| 49 | «¿cuánto demora el pedido?» pedía iniciar sesión | Respuesta honesta sin inventar minutos; con «mi pedido» sigue dando el estado | `frontend/src/lib/asistente.js` |
| 50 | Después de la recomendación desaparecía el campo de texto | El campo sigue disponible; las dudas van a la IA y, si falla, se avisa y se vuelve a las preguntas por defecto | `frontend/src/components/Asistente.jsx` |
| 51 | La IA hablaba de «cupones disponibles» sin precisar, no decía que no aceptamos Bitcoin, añadía el aviso de contaminación cruzada en preguntas normales, listaba quesos para «sin lactosa» y sugería pocas pizzas para 9 personas | Instrucciones más precisas (cupones, medios de pago, postres, alérgenos y capacidad por tamaño) | `backend/app/modules/asistente_ia/servicio.py` |
| 52 | Los botones de ingredientes/presupuesto/personas aparecían aunque el cliente hubiera hecho una pregunta libre, y las respuestas que nombraban una pizza no daban forma de verla | Tras una respuesta libre solo quedan «Ver las más vendidas» y «Seguir con la recomendación» (retoma la pregunta guiada); si la respuesta de la IA nombra pizzas disponibles del menú (máx. 3) se muestra la misma tarjeta de la recomendación con «Ver detalle y pedir» | `frontend/src/components/Asistente.jsx`, `frontend/src/lib/asistente.js` |
| 53 | QA final: presupuesto «0» se aceptaba y el error salía un paso después | El presupuesto se valida en su misma pregunta (0, negativo, rango, formato, máximo) y no avanza a «personas» | `frontend/src/components/Asistente.jsx` |
| 54 | QA final: doble clic en un botón rápido enviaba dos mensajes | Un segundo envío idéntico desde botón en menos de 1 s se ignora | `frontend/src/components/Asistente.jsx` |
| 55 | QA final: la tarjeta mostraba el tamaño más barato aunque el texto nombrara otro (Margarita Familiar) | La tarjeta usa el tamaño nombrado junto a la pizza; si no hay, el más económico | `frontend/src/lib/asistente.js` |
| 56 | QA final: «hola buenas» no era un saludo y respondía con el horario; etiqueta «Más entregada» repetida; ventana del chat cortada en 360 px | «hola buenas» se reconoce como saludo; la etiqueta pasa a «Popular»; en pantallas ≤ 420 px la ventana ocupa el ancho menos 24 px | `frontend/src/lib/asistente.js`, `frontend/src/components/Asistente.jsx`, `frontend/src/components/Asistente.css` |
| — | QA final: emojis aceptados como ingredientes; aviso genérico con mensaje de 594 caracteres (imposible desde la caja); «Navarra» responde «Solo te puedo ayudar con…»; «Familiar» rinde 3 en la guiada y 4 en la IA | Sin cambios: baja severidad o decisión de diseño | — |
| — | Etiqueta «Más entregada» repetida y «unidades entregadas» como jerga; «Nueva consulta» borra el historial; tres sugerencias familiares para 3 personas | Sin cambios: decisiones de diseño anotadas como mejoras | — |
