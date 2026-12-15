# PizzaSmart — Historias de usuario y tareas por sprint

**Alcance:** exclusivamente Product Backlog, criterios de aceptación y Sprint Backlogs operativos; 10 estudiantes / 4 sprints.

## Historias de usuario

### HU-01 — Consultar catálogo
Como cliente, quiero consultar productos activos agrupados por categoría, para conocer qué ofrece la pizzería.
**Prioridad:** Debe. **SP:** 5. **Sprint:** 1. **RF:** RF-CAT-01. **Flujo:** F-01. **Dependencia:** Base de categorías/productos.
**Aceptación:**
1. Dado que Existen productos activos en la categoría, cuando consulto la categoría, entonces solo visualizo los productos y variantes activos.
2. Dado que La categoría no tiene productos activos, cuando abro la categoría, entonces veo una pantalla vacía con información comprensible.
**Evidencia:** CP-01; captura UI-01; consulta API.

### HU-02 — Ver ingredientes, tamaños y precios
Como cliente, quiero ver el detalle de un producto y sus variantes, para elegir el tamaño correcto.
**Prioridad:** Debe. **SP:** 3. **Sprint:** 1. **RF:** RF-CAT-02. **Flujo:** F-02. **Dependencia:** HU-01.
**Aceptación:**
1. Dado que Un producto está activo, cuando abro su detalle, entonces visualizo ingredientes, tamaños activos y precios vigentes.
2. Dado que El producto no está disponible, cuando intento abrir su URL, entonces el sistema responde con aviso y no permite comprar.
**Evidencia:** CP-02; vista UI-02.

### HU-03 — Gestionar carrito
Como cliente, quiero añadir, modificar y retirar variantes del carrito, para construir un pedido antes de confirmarlo.
**Prioridad:** Debe. **SP:** 5. **Sprint:** 2. **RF:** RF-CAR-01. **Flujo:** F-03. **Dependencia:** HU-02.
**Aceptación:**
1. Dado que Una variante activa está disponible, cuando la añado al carrito, entonces veo la línea y el subtotal preliminar.
2. Dado que Una línea tiene cantidad 10, cuando intento aumentar a 11, entonces la aplicación rechaza la cantidad y explica el límite.
3. Dado que El carrito contiene una línea, cuando la retiro, entonces la línea desaparece y el total se actualiza.
**Evidencia:** CP-03; video carrito.

### HU-04 — Registrar pedido
Como cliente, quiero confirmar un carrito indicando mi nombre, para enviar la orden a la pizzería.
**Prioridad:** Debe. **SP:** 8. **Sprint:** 2. **RF:** RF-PED-01. **Flujo:** F-04. **Dependencia:** HU-03; DDL y servicio pedidos.
**Aceptación:**
1. Dado que El carrito contiene variantes activas y datos válidos, cuando confirmo el pedido, entonces se registra cabecera y detalles atómicamente con total calculado en servidor, y se entrega código.
2. Dado que Una variante cambió de precio, cuando envío un precio anteriormente visualizado, entonces recibo 409, el pedido no se registra y debo reconfirmar.
3. Dado que Hay una variante inactiva, cuando intento crear el pedido, entonces no se guarda ningún registro parcial.
**Evidencia:** CP-04; CP-05; consulta SQL.

### HU-05 — Ingresar como personal autorizado
Como empleado o administrador, quiero iniciar sesión y operar según mi rol, para acceder solo a las funciones permitidas.
**Prioridad:** Debe. **SP:** 5. **Sprint:** 2. **RF:** RF-SEG-01; RF-SEG-02. **Flujo:** F-05. **Dependencia:** Usuarios internos y hash.
**Aceptación:**
1. Dado que Las credenciales son correctas y el usuario está activo, cuando inicio sesión, entonces obtengo una sesión temporal y veo el módulo autorizado.
2. Dado que Soy EMPLEADO, cuando intento modificar productos desde la API, entonces recibo 403 y no se altera el catálogo.
3. Dado que El token es inválido o está vencido, cuando solicito un recurso privado, entonces recibo 401.
**Evidencia:** CP-06; CP-07; captura UI-05.

### HU-06 — Administrar productos y variantes
Como administrador, quiero crear, editar y desactivar productos y sus tamaños, para mantener el catálogo actualizado.
**Prioridad:** Debe. **SP:** 8. **Sprint:** 3. **RF:** RF-ADM-01. **Flujo:** F-06. **Dependencia:** HU-05; HU-02.
**Aceptación:**
1. Dado que Soy ADMIN con sesión activa, cuando creo un producto con variante de precio positivo, entonces aparece en catálogo público.
2. Dado que Soy ADMIN, cuando desactivo un producto con pedidos previos, entonces deja de ofrecerse sin borrar detalles históricos.
3. Dado que Ingreso una variante con precio cero, cuando guardo cambios, entonces obtengo validación y no se persiste el registro.
**Evidencia:** CP-17; UI-06; consulta SQL.

### HU-07 — Consultar y actualizar pedidos
Como empleado, quiero consultar órdenes y avanzar sus estados válidos, para coordinar preparación y entrega.
**Prioridad:** Debe. **SP:** 5. **Sprint:** 3. **RF:** RF-PED-02; RF-PED-03. **Flujo:** F-07; F-08. **Dependencia:** HU-04; HU-05.
**Aceptación:**
1. Dado que Existe un pedido PENDIENTE, cuando lo cambio a EN_PREPARACION, entonces se actualiza su estado y fecha.
2. Dado que Un pedido está EN_PREPARACION, cuando intento saltarlo a ENTREGADO, entonces se devuelve 409 sin modificar su estado.
3. Dado que Existen pedidos de distintos estados, cuando aplico un filtro, entonces veo solo las coincidencias y su detalle.
**Evidencia:** CP-08; UI-07.

### HU-08 — Dialogar para definir preferencias
Como cliente, quiero responder preguntas sobre gustos, presupuesto y personas, para obtener orientación relevante.
**Prioridad:** Debe. **SP:** 3. **Sprint:** 3. **RF:** RF-REC-01. **Flujo:** F-09. **Dependencia:** Catálogo y diseño de chat.
**Aceptación:**
1. Dado que No sé qué pedir, cuando abro el asistente, entonces me pregunta por ingredientes, presupuesto y cantidad de personas.
2. Dado que Ingreso un presupuesto negativo, cuando envío la consulta, entonces el asistente solicita corregirlo sin consultar productos.
**Evidencia:** CP-09; UI-04.

### HU-09 — Obtener recomendaciones verificadas
Como cliente, quiero recibir hasta tres pizzas disponibles según gustos y ventas, para decidir sin revisar todo el catálogo.
**Prioridad:** Debe. **SP:** 8. **Sprint:** 3. **RF:** RF-REC-02; RF-REC-03. **Flujo:** F-10; F-11. **Dependencia:** HU-08; HU-07; productos/ventas semilla.
**Aceptación:**
1. Dado que Hay opciones activas dentro de mi presupuesto, cuando solicito una sugerencia, entonces recibo como máximo tres variantes elegibles con precios reales y motivo.
2. Dado que Ninguna pizza cumple criterios, cuando solicito una sugerencia, entonces veo respuesta sin coincidencias y sugerencia de ajustar filtros.
3. Dado que Hay pedidos entregados y pendientes, cuando pregunto por las más vendidas, entonces el ranking solo considera unidades ENTREGADO.
4. Dado que No hay ventas entregadas, cuando pregunto por las más populares, entonces se ofrecen destacados sin afirmar popularidad.
**Evidencia:** CP-09; CP-10; CP-11.

### HU-10 — Consultar top de productos
Como administrador, quiero visualizar las pizzas más vendidas, para reconocer preferencias de compradores.
**Prioridad:** Debería. **SP:** 3. **Sprint:** 4. **RF:** RF-REP-01. **Flujo:** F-11. **Dependencia:** HU-07; HU-09.
**Aceptación:**
1. Dado que Existen entregas, cuando abro estadísticas, entonces veo top cinco por cantidad entregada, con nombre y unidades.
2. Dado que No hay entregas, cuando abro estadísticas, entonces veo un estado vacío sin métricas inventadas.
**Evidencia:** CP-18; UI-08.

### HU-11 — Recibir respuesta asistida por LLM
Como cliente, quiero recibir explicaciones conversacionales de candidatos ya validados, para comprender mejor la recomendación.
**Prioridad:** Debería. **SP:** 5. **Sprint:** 4. **RF:** RF-REC-04. **Flujo:** F-10; F-12. **Dependencia:** HU-09; PEND-02.
**Aceptación:**
1. Dado que Hay servicio generativo configurado, cuando pregunto por qué elegir una pizza, entonces recibo explicación únicamente sobre candidatos validados por backend.
2. Dado que La IA externa falla, inventa precio o tarda demasiado, cuando solicito recomendación, entonces el backend entrega modo REGLAS sin modificar precios ni bloquear la compra.
**Evidencia:** CP-12; CP-13; evidencia fallback.

## Tareas técnicas y de diseño

### Sprint 1
| Tarea | HU | Tarea | Responsable | Horas | Día | Dependencia | Entregable | Condición |
|---|---|---|---|---:|---:|---|---|---|
| T1-01 | HU-01 | Diseñar flujo de navegación de catálogo y categorías | D01 (UX) | 4 | 1 | RF-CAT-01 | Mapa de navegación | Debe |
| T1-02 | HU-02 | Producir wireframe de detalle, estados vacío/error | D01 (UX) | 4 | 2 | T1-01 | Wireframes UI-01/02 | Debe |
| T1-03 | HU-01 | Definir paleta, componentes y estilos responsivos | D02 (UX) | 4 | 1 | T1-01 | Mini design system | Debe |
| T1-04 | HU-02 | Wireframe login/admin para integración siguiente | D02 (UX) | 4 | 4 | UI base | Wireframes UI-05/06 | Debe |
| T1-05 | HU-01 | Configurar React, rutas y tarjetas de catálogo | D03 (Frontend) | 4 | 2 | T1-03 | Pantalla UI-01 | Debe |
| T1-06 | HU-01 | Consumir API categorías y aplicar filtro activos | D03 (Frontend) | 5 | 4 | T1-10 | Categorías conectadas | Debe |
| T1-07 | HU-02 | Construir página detalle con ingredientes y variantes | D04 (Frontend) | 5 | 3 | T1-11 | Pantalla UI-02 | Debe |
| T1-08 | HU-02 | Cubrir loading, vacío, error y layout móvil | D04 (Frontend) | 4 | 5 | T1-07 | Estados UI-02 | Debe |
| T1-09 | HU-01 | Crear DDL de las tablas del modelo (8 originales; hoy 10 + auditoria), PK/FK, índices iniciales | D05 (BD) | 5 | 1 | ADR-02 | Script esquema | Debe |
| T1-10 | HU-01 | Crear endpoints públicos de categorías/productos | D05 (Backend) | 5 | 3 | T1-09 | GET categorías/productos | Debe |
| T1-11 | HU-02 | Crear endpoint detalle con variantes/ingredientes | D06 (Backend) | 4 | 3 | T1-09 | GET /productos/:id | Debe |
| T1-12 | HU-01 | Configurar FastAPI, middleware errores y validación | D06 (Backend) | 4 | 1 | Repositorio | Estructura API v1 | Debe |
| T1-13 | HU-01 | Crear seed de categorías, productos e ingredientes | D07 (BD) | 3 | 2 | T1-09 | datos_demo.sql | Debe |
| T1-14 | HU-02 | Ejecutar CP-01/02 y corregir contrato catálogo | D07 (QA/Integración) | 5 | 5 | T1-06/T1-07 | Pruebas catálogo | Debe |
**Carga de tareas estimadas:** 60 h, dentro de 70 h/sprint, con opcionales incluidas.

### Sprint 2
| Tarea | HU | Tarea | Responsable | Horas | Día | Dependencia | Entregable | Condición |
|---|---|---|---|---:|---:|---|---|---|
| T2-01 | HU-03 | Diseñar flujo carrito, cambios y confirmación | D01 (UX) | 5 | 1 | HU-02 | Wireframe UI-03 | Debe |
| T2-02 | HU-03 | Revisar estados responsivos carrito | D01 (UX) | 3 | 3 | T2-01 | Estados UI-03 | Debe |
| T2-03 | HU-05 | Diseñar login y mensajes autorización | D02 (UX) | 5 | 1 | HU-02 | Prototipo UI-05 | Debe |
| T2-04 | HU-04 | Diseñar confirmación y estado error de precio | D02 (UX) | 3 | 3 | T2-01 | Pantalla reconfirmación | Debe |
| T2-05 | HU-03 | Implementar carrito en memoria con límites | D03 (Frontend) | 5 | 2 | T2-01 | Carrito funcional | Debe |
| T2-06 | HU-04 | Crear checkout, formulario y POST pedido | D03 (Frontend) | 5 | 4 | T2-11 | Checkout conectado | Debe |
| T2-07 | HU-05 | Conectar login y ocultar rutas no autorizadas | D04 (Frontend) | 4 | 3 | T2-13 | UI login integrada | Debe |
| T2-08 | HU-04 | Mostrar ticket de pedido y gestionar 409 | D04 (Frontend) | 5 | 5 | T2-06 | Ticket y error precio | Debe |
| T2-09 | HU-04 | Crear consultas transaccionales y snapshots | D05 (BD) | 5 | 2 | T1-09 | Repositorio pedidos | Debe |
| T2-10 | HU-04 | Probar sumas, FK y cancelación transacción | D05 (QA/BD) | 4 | 4 | T2-09 | CP-04/05 SQL | Debe |
| T2-11 | HU-04 | Programar POST pedidos y revalidación servidor | D06 (Backend) | 6 | 3 | T2-09 | POST /pedidos | Debe |
| T2-12 | HU-05 | Hash de contraseñas y login seguro | D06 (Backend) | 4 | 2 | T1-12 | POST /auth/login | Debe |
| T2-13 | HU-05 | Configurar autenticación por rol y token | D07 (Backend) | 5 | 3 | T2-12 | Middlewares auth | Debe |
| T2-14 | HU-04 | Prueba integrada carrito→pedido y roles | D07 (QA/Integración) | 5 | 5 | T2-06/T2-11 | CP-04/05/06/07 | Debe |
**Carga de tareas estimadas:** 64 h, dentro de 70 h/sprint, con opcionales incluidas.

### Sprint 3
| Tarea | HU | Tarea | Responsable | Horas | Día | Dependencia | Entregable | Condición |
|---|---|---|---|---:|---:|---|---|---|
| T3-01 | HU-08 | Definir diálogo guiado y estados de chat | D01 (UX) | 4 | 1 | HU-09 | Flujo F-09 validado | Debe |
| T3-02 | HU-09 | Diseñar tarjetas recomendadas y sin coincidencias | D01 (UX) | 4 | 3 | T3-01 | UI-04 visual | Debe |
| T3-03 | HU-06 | Ajustar prototipos del editor administrativo | D02 (UX) | 4 | 1 | HU-05 | Wireframe UI-06 | Debe |
| T3-04 | HU-07 | Diseñar tablero y cambios de estado | D02 (UX) | 4 | 2 | HU-04 | Wireframe UI-07 | Debe |
| T3-05 | HU-06 | Construir formularios admin y listas | D03 (Frontend) | 6 | 3 | T3-09 | UI-06 funcionando | Debe |
| T3-06 | HU-06 | Probar validaciones y desactivación en UI | D03 (QA/Frontend) | 3 | 5 | T3-05 | CP-17 frontend | Debe |
| T3-07 | HU-07 | Implementar tablero pedidos y estados | D04 (Frontend) | 5 | 3 | T3-11 | UI-07 conectada | Debe |
| T3-08 | HU-08 | Construir diálogo guiado y resultados en chat | D04 (Frontend) | 5 | 5 | T3-13 | UI-04 integrada | Debe |
| T3-09 | HU-06 | Crear POST/PUT/PATCH de catálogo | D05 (Backend) | 5 | 2 | HU-05 | API administración | Debe |
| T3-10 | HU-06 | Sincronizar variantes e ingredientes | D05 (BD) | 4 | 3 | T3-09 | Transacciones catálogo | Debe |
| T3-11 | HU-07 | Implementar GET pedidos y PATCH estado | D06 (Backend) | 8 | 3 | HU-04/HU-05 | API pedidos internos | Debe |
| T3-12 | HU-07 | Bloquear transiciones y probar concurrencia | D06 (QA/Backend) | 2 | 5 | T3-11 | CP-08 y 409 | Debe |
| T3-13 | HU-09 | Implementar motor filtros/presupuesto/porciones | D07 (Backend/IA) | 6 | 3 | T1-10 | POST recomendar modo REGLAS | Debe |
| T3-14 | HU-09 | Agregar popularidad ENTREGADO y fallback | D07 (Backend/IA) | 4 | 4 | T3-13 | CP-09/10/11 | Debe |
**Carga de tareas estimadas:** 64 h, dentro de 70 h/sprint, con opcionales incluidas.

### Sprint 4
| Tarea | HU | Tarea | Responsable | Horas | Día | Dependencia | Entregable | Condición |
|---|---|---|---|---:|---:|---|---|---|
| T4-01 | HU-09 | Corregir experiencia chat y mensajes accesibles | D01 (UX/QA) | 4 | 1 | S3 Review | Lista mejoras UX | Debe |
| T4-02 | HABILITADOR | Documentar recorrido cliente con capturas | D01 (Documentación) | 3 | 4 | Demo | Guía cliente | Debe |
| T4-03 | HU-06 | Ejecutar prueba uso del panel administrativo | D02 (UX/QA) | 4 | 2 | S3 Review | Informe usabilidad | Debe |
| T4-04 | HABILITADOR | Completar sistema visual/documentación de pantallas | D02 (Documentación) | 3 | 4 | S3 Review | Prototipos definitivos | Debe |
| T4-05 | HU-03 | Corregir incidencias FE catálogo/carrito | D03 (Frontend) | 5 | 2 | CP-01/03 | Build integrado | Debe |
| T4-06 | HABILITADOR | Pruebas finales de responsive e integración | D03 (Frontend/QA) | 3 | 4 | T4-05 | CP-15 | Debe |
| T4-07 | HU-09 | Corregir UI asistente y manejo red | D04 (Frontend) | 4 | 2 | S3 Review | F-12 funcional | Debe |
| T4-08 | HU-10 | Incluir panel top 5, solo si aprueban prioridad | D04 (Frontend) | 4 | 4 | T4-10 | UI-08 opcional | Opcional |
| T4-09 | HU-04 | Verificar integridad de pedidos y consultas SQL | D05 (BD/QA) | 5 | 2 | Esquema estable | CP-04/05/11 | Debe |
| T4-10 | HU-10 | Crear consulta API top 5, condicionado a capacidad | D05 (Backend) | 4 | 3 | T3-14 | GET top opcional | Opcional |
| T4-11 | HU-05 | Pruebas autorización, validación y hardening básico | D06 (Backend/QA) | 5 | 2 | HU-05/07 | CP-06/07/14 | Debe |
| T4-12 | HABILITADOR | E2E carrito pedido entrega y prueba instalación | D06 (QA/DevOps) | 4 | 4 | T4-11 | CP-16; evidencia demo | Debe |
| T4-13 | HU-09 | Probar recomendaciones y fallback sin proveedor | D07 (Backend/QA) | 6 | 2 | HU-09 | CP-09/10/11/12 | Debe |
| T4-14 | HU-11 | Probar adaptador IA externo si hay clave y permiso | D07 (Backend/IA) | 4 | 4 | PEND-02; T4-13 | CP-12/13 opcionales | Opcional |
**Carga de tareas estimadas:** 58 h, dentro de 70 h/sprint, con opcionales incluidas.
