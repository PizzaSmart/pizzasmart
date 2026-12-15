# PizzaSmart — Organización Scrum, historias y sprint backlog

**Código:** SCRUM-PS-001 · **Versión:** 1.0 · **Fecha:** 27/10/2026 · **Estado:** plan propuesto (pendiente de disponibilidad real)
**Marco:** 4 sprints de exactamente una semana y 10 estudiantes.** No se asumen recursos adicionales ni un quinto sprint.

## 18. Organización del equipo de diez estudiantes

Scrum mantiene **una sola persona responsable de ordenar y aceptar** el Product Backlog: PO1. PO2 es Product Owner de apoyo/delegado y no constituye una segunda autoridad paralela en caso de desacuerdo. SM facilita el proceso, no es el jefe del equipo. Los siete desarrolladores son un único equipo Scrum con especialidades, no departamentos aislados.

| ID | Rol Scrum y especialidad | Responsabilidades principales | Disponibilidad asumida/sem |
|---|---|---|---|
| PO1 | Product Owner titular | Priorización de backlog, decisiones de alcance y aceptación final | 7 h |
| PO2 | Product Owner de apoyo | Requisitos, historias, pruebas de aceptación y revisión de UX | 7 h |
| SM | Scrum Master | Facilitación, bloqueos, integración y entrega | 7 h |
| D01 | Desarrollo 1: Diseño UX/UI cliente | Journey, wireframes, chatbot, accesibilidad visual | 15 h |
| D02 | Desarrollo 2: Diseño UX/UI administrativo | Sistema visual, prototipos internos, pruebas de uso | 15 h |
| D03 | Desarrollo 3: Frontend catálogo y carrito | React catálogo, detalle, carrito y editor | 15 h |
| D04 | Desarrollo 4: Frontend pedidos y asistente | Checkout, panel interno y chat | 15 h |
| D05 | Desarrollo 5: Backend + base de datos | DDL, consultas, repositorios, catálogo y productos | 15 h |
| D06 | Desarrollo 6: Backend pedidos y seguridad | Transacciones, usuarios, roles y estados | 15 h |
| D07 | Desarrollo 7: Backend recomendaciones y pruebas | Reglas, ranking, adaptador LLM opcional, integración | 15 h |

**Asignación transversal:** D01 y D02 diseñan y participan en pruebas UX; D03 y D04 implementan frontend; D05 administra esquema/consultas y servicios de catálogo; D06 pedidos y autenticación; D07 recomendaciones, pruebas e integración IA opcional. Todas las funcionalidades se integran y prueban colectivamente. PO1 decide prioridad; las decisiones técnicas se acuerdan entre D05/D06/D07 con FE y SM; bloqueos se hacen visibles diariamente.

## 19. Product Backlog completo

| HU | Épica / historia | MoSCoW | Sprint propuesto | Story points | Dependencias |
|---|---|---|---:|---:|---|
| HU-01 | Catálogo: Consultar catálogo | Debe | 1 | 5 | Base de categorías/productos |
| HU-02 | Catálogo: Ver ingredientes, tamaños y precios | Debe | 1 | 3 | HU-01 |
| HU-03 | Compra: Gestionar carrito | Debe | 2 | 5 | HU-02 |
| HU-04 | Compra: Registrar pedido | Debe | 2 | 8 | HU-03; DDL y servicio pedidos |
| HU-05 | Seguridad: Ingresar como personal autorizado | Debe | 2 | 5 | Usuarios internos y hash |
| HU-06 | Administración: Administrar productos y variantes | Debe | 3 | 8 | HU-05; HU-02 |
| HU-07 | Operación: Consultar y actualizar pedidos | Debe | 3 | 5 | HU-04; HU-05 |
| HU-08 | Asistente: Dialogar para definir preferencias | Debe | 3 | 3 | Catálogo y diseño de chat |
| HU-09 | Asistente: Obtener recomendaciones verificadas | Debe | 3 | 8 | HU-08; HU-07; productos/ventas semilla |
| HU-10 | Analítica: Consultar top de productos | Debería | 4 | 3 | HU-07; HU-09 |
| HU-11 | Asistente: Recibir respuesta asistida por LLM | Debería | 4 | 5 | HU-09; PEND-02 |

Las estimaciones story points son relativas y **no se convierten automáticamente a horas**. Las horas del Sprint Backlog verifican capacidad inicial y se recalibran con la velocidad real al cierre de cada semana.

### HU-01 — Consultar catálogo

**Historia:** Como cliente, quiero consultar productos activos agrupados por categoría, para conocer qué ofrece la pizzería.
**Valor:** conocer qué ofrece la pizzería. **Épica:** Catálogo. **Prioridad:** Debe. **Estimación:** 5 SP. **Sprint:** 1.
**Trazabilidad:** RF-CAT-01; flujo(s) F-01. **Dependencias:** Base de categorías/productos.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Existen productos activos en la categoría, **cuando** consulto la categoría, **entonces** solo visualizo los productos y variantes activos.
2. **Dado** que La categoría no tiene productos activos, **cuando** abro la categoría, **entonces** veo una pantalla vacía con información comprensible.

**Evidencia requerida:** CP-01; captura UI-01; consulta API.

### HU-02 — Ver ingredientes, tamaños y precios

**Historia:** Como cliente, quiero ver el detalle de un producto y sus variantes, para elegir el tamaño correcto.
**Valor:** elegir el tamaño correcto. **Épica:** Catálogo. **Prioridad:** Debe. **Estimación:** 3 SP. **Sprint:** 1.
**Trazabilidad:** RF-CAT-02; flujo(s) F-02. **Dependencias:** HU-01.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Un producto está activo, **cuando** abro su detalle, **entonces** visualizo ingredientes, tamaños activos y precios vigentes.
2. **Dado** que El producto no está disponible, **cuando** intento abrir su URL, **entonces** el sistema responde con aviso y no permite comprar.

**Evidencia requerida:** CP-02; vista UI-02.

### HU-03 — Gestionar carrito

**Historia:** Como cliente, quiero añadir, modificar y retirar variantes del carrito, para construir un pedido antes de confirmarlo.
**Valor:** construir un pedido antes de confirmarlo. **Épica:** Compra. **Prioridad:** Debe. **Estimación:** 5 SP. **Sprint:** 2.
**Trazabilidad:** RF-CAR-01; flujo(s) F-03. **Dependencias:** HU-02.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Una variante activa está disponible, **cuando** la añado al carrito, **entonces** veo la línea y el subtotal preliminar.
2. **Dado** que Una línea tiene cantidad 10, **cuando** intento aumentar a 11, **entonces** la aplicación rechaza la cantidad y explica el límite.
3. **Dado** que El carrito contiene una línea, **cuando** la retiro, **entonces** la línea desaparece y el total se actualiza.

**Evidencia requerida:** CP-03; video carrito.

### HU-04 — Registrar pedido

**Historia:** Como cliente, quiero confirmar un carrito indicando mi nombre, para enviar la orden a la pizzería.
**Valor:** enviar la orden a la pizzería. **Épica:** Compra. **Prioridad:** Debe. **Estimación:** 8 SP. **Sprint:** 2.
**Trazabilidad:** RF-PED-01; flujo(s) F-04. **Dependencias:** HU-03; DDL y servicio pedidos.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que El carrito contiene variantes activas y datos válidos, **cuando** confirmo el pedido, **entonces** se registra cabecera y detalles atómicamente con total calculado en servidor, y se entrega código.
2. **Dado** que Una variante cambió de precio, **cuando** envío un precio anteriormente visualizado, **entonces** recibo 409, el pedido no se registra y debo reconfirmar.
3. **Dado** que Hay una variante inactiva, **cuando** intento crear el pedido, **entonces** no se guarda ningún registro parcial.

**Evidencia requerida:** CP-04; CP-05; consulta SQL.

### HU-05 — Ingresar como personal autorizado

**Historia:** Como empleado o administrador, quiero iniciar sesión y operar según mi rol, para acceder solo a las funciones permitidas.
**Valor:** acceder solo a las funciones permitidas. **Épica:** Seguridad. **Prioridad:** Debe. **Estimación:** 5 SP. **Sprint:** 2.
**Trazabilidad:** RF-SEG-01; RF-SEG-02; flujo(s) F-05. **Dependencias:** Usuarios internos y hash.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Las credenciales son correctas y el usuario está activo, **cuando** inicio sesión, **entonces** obtengo una sesión temporal y veo el módulo autorizado.
2. **Dado** que Soy EMPLEADO, **cuando** intento modificar productos desde la API, **entonces** recibo 403 y no se altera el catálogo.
3. **Dado** que El token es inválido o está vencido, **cuando** solicito un recurso privado, **entonces** recibo 401.

**Evidencia requerida:** CP-06; CP-07; captura UI-05.

### HU-06 — Administrar productos y variantes

**Historia:** Como administrador, quiero crear, editar y desactivar productos y sus tamaños, para mantener el catálogo actualizado.
**Valor:** mantener el catálogo actualizado. **Épica:** Administración. **Prioridad:** Debe. **Estimación:** 8 SP. **Sprint:** 3.
**Trazabilidad:** RF-ADM-01; flujo(s) F-06. **Dependencias:** HU-05; HU-02.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Soy ADMIN con sesión activa, **cuando** creo un producto con variante de precio positivo, **entonces** aparece en catálogo público.
2. **Dado** que Soy ADMIN, **cuando** desactivo un producto con pedidos previos, **entonces** deja de ofrecerse sin borrar detalles históricos.
3. **Dado** que Ingreso una variante con precio cero, **cuando** guardo cambios, **entonces** obtengo validación y no se persiste el registro.

**Evidencia requerida:** CP-17; UI-06; consulta SQL.

### HU-07 — Consultar y actualizar pedidos

**Historia:** Como empleado, quiero consultar órdenes y avanzar sus estados válidos, para coordinar preparación y entrega.
**Valor:** coordinar preparación y entrega. **Épica:** Operación. **Prioridad:** Debe. **Estimación:** 5 SP. **Sprint:** 3.
**Trazabilidad:** RF-PED-02; RF-PED-03; flujo(s) F-07; F-08. **Dependencias:** HU-04; HU-05.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Existe un pedido PENDIENTE, **cuando** lo cambio a EN_PREPARACION, **entonces** se actualiza su estado y fecha.
2. **Dado** que Un pedido está EN_PREPARACION, **cuando** intento saltarlo a ENTREGADO, **entonces** se devuelve 409 sin modificar su estado.
3. **Dado** que Existen pedidos de distintos estados, **cuando** aplico un filtro, **entonces** veo solo las coincidencias y su detalle.

**Evidencia requerida:** CP-08; UI-07.

### HU-08 — Dialogar para definir preferencias

**Historia:** Como cliente, quiero responder preguntas sobre gustos, presupuesto y personas, para obtener orientación relevante.
**Valor:** obtener orientación relevante. **Épica:** Asistente. **Prioridad:** Debe. **Estimación:** 3 SP. **Sprint:** 3.
**Trazabilidad:** RF-REC-01; flujo(s) F-09. **Dependencias:** Catálogo y diseño de chat.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que No sé qué pedir, **cuando** abro el asistente, **entonces** me pregunta por ingredientes, presupuesto y cantidad de personas.
2. **Dado** que Ingreso un presupuesto negativo, **cuando** envío la consulta, **entonces** el asistente solicita corregirlo sin consultar productos.

**Evidencia requerida:** CP-09; UI-04.

### HU-09 — Obtener recomendaciones verificadas

**Historia:** Como cliente, quiero recibir hasta tres pizzas disponibles según gustos y ventas, para decidir sin revisar todo el catálogo.
**Valor:** decidir sin revisar todo el catálogo. **Épica:** Asistente. **Prioridad:** Debe. **Estimación:** 8 SP. **Sprint:** 3.
**Trazabilidad:** RF-REC-02; RF-REC-03; flujo(s) F-10; F-11. **Dependencias:** HU-08; HU-07; productos/ventas semilla.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Hay opciones activas dentro de mi presupuesto, **cuando** solicito una sugerencia, **entonces** recibo como máximo tres variantes elegibles con precios reales y motivo.
2. **Dado** que Ninguna pizza cumple criterios, **cuando** solicito una sugerencia, **entonces** veo respuesta sin coincidencias y sugerencia de ajustar filtros.
3. **Dado** que Hay pedidos entregados y pendientes, **cuando** pregunto por las más vendidas, **entonces** el ranking solo considera unidades ENTREGADO.
4. **Dado** que No hay ventas entregadas, **cuando** pregunto por las más populares, **entonces** se ofrecen destacados sin afirmar popularidad.

**Evidencia requerida:** CP-09; CP-10; CP-11.

### HU-10 — Consultar top de productos

**Historia:** Como administrador, quiero visualizar las pizzas más vendidas, para reconocer preferencias de compradores.
**Valor:** reconocer preferencias de compradores. **Épica:** Analítica. **Prioridad:** Debería. **Estimación:** 3 SP. **Sprint:** 4.
**Trazabilidad:** RF-REP-01; flujo(s) F-11. **Dependencias:** HU-07; HU-09.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Existen entregas, **cuando** abro estadísticas, **entonces** veo top cinco por cantidad entregada, con nombre y unidades.
2. **Dado** que No hay entregas, **cuando** abro estadísticas, **entonces** veo un estado vacío sin métricas inventadas.

**Evidencia requerida:** CP-18; UI-08.

### HU-11 — Recibir respuesta asistida por LLM

**Historia:** Como cliente, quiero recibir explicaciones conversacionales de candidatos ya validados, para comprender mejor la recomendación.
**Valor:** comprender mejor la recomendación. **Épica:** Asistente. **Prioridad:** Debería. **Estimación:** 5 SP. **Sprint:** 4.
**Trazabilidad:** RF-REC-04; flujo(s) F-10; F-12. **Dependencias:** HU-09; PEND-02.
**Criterios de aceptación (Dado/Cuando/Entonces):**

1. **Dado** que Hay servicio generativo configurado, **cuando** pregunto por qué elegir una pizza, **entonces** recibo explicación únicamente sobre candidatos validados por backend.
2. **Dado** que La IA externa falla, inventa precio o tarda demasiado, **cuando** solicito recomendación, **entonces** el backend entrega modo REGLAS sin modificar precios ni bloquear la compra.

**Evidencia requerida:** CP-12; CP-13; evidencia fallback.

## 20. Cuatro sprints semanales y objetivos

### Sprint 1 — Semana 1: Base técnica y catálogo navegable

**Sprint Goal:** UI-01/02 consume datos reales desde API y PostgreSQL; CP-01/02 y seed demuestran incremento funcional completo.

**Historias objetivo:** HU-01, HU-02.
**Revisión:** demostración funcional al final del quinto día; PO1 acepta historias que cumplen DoD, SM documenta impedimentos y acuerdos.

### Sprint 2 — Semana 2: Pedido registrado de extremo a extremo y acceso seguro

**Sprint Goal:** El cliente confirma carrito y obtiene orden persistida; personal inicia sesión y restricciones de rol operan; CP-03/04/05/06/07.

**Historias objetivo:** HU-03, HU-04, HU-05.
**Revisión:** demostración funcional al final del quinto día; PO1 acepta historias que cumplen DoD, SM documenta impedimentos y acuerdos.

### Sprint 3 — Semana 3: Operación administrativa y recomendador determinista integrado

**Sprint Goal:** ADMIN administra catálogo; EMPLEADO mueve pedidos; chat recomienda desde BD según presupuesto y popularidad; CP-08/09/10/11/17.

**Historias objetivo:** HU-06, HU-07, HU-08, HU-09.
**Revisión:** demostración funcional al final del quinto día; PO1 acepta historias que cumplen DoD, SM documenta impedimentos y acuerdos.

### Sprint 4 — Semana 4: MVP estabilizado, reproducible, probado y presentado

**Sprint Goal:** Sin bloqueos en flujos Debe; reporte top 5 y LLM solo si capacidad y credenciales lo permiten; README y evidencias CP-01 a CP-17.

**Historias objetivo:** HU-10, HU-11.
**Revisión:** demostración funcional al final del quinto día; PO1 acepta historias que cumplen DoD, SM documenta impedimentos y acuerdos.

## 21. Sprint Backlog — tareas semanales verificables

### Sprint 1: tareas, responsables, dependencias y evidencias

| ID | HU | Tarea concreta | Área / responsable (apoyo) | H | Día | Depende de | Evidencia | Clase |
|---|---|---|---|---:|---:|---|---|---|
| T1-01 | HU-01 | Diseñar flujo de navegación de catálogo y categorías | UX: D01 (PO2) | 4 | 1 | RF-CAT-01 | Mapa de navegación | Compromiso |
| T1-02 | HU-02 | Producir wireframe de detalle, estados vacío/error | UX: D01 (D04) | 4 | 2 | T1-01 | Wireframes UI-01/02 | Compromiso |
| T1-03 | HU-01 | Definir paleta, componentes y estilos responsivos | UX: D02 (D03) | 4 | 1 | T1-01 | Mini design system | Compromiso |
| T1-04 | HU-02 | Wireframe login/admin para integración siguiente | UX: D02 (PO2) | 4 | 4 | UI base | Wireframes UI-05/06 | Compromiso |
| T1-05 | HU-01 | Configurar React, rutas y tarjetas de catálogo | Frontend: D03 (D02) | 4 | 2 | T1-03 | Pantalla UI-01 | Compromiso |
| T1-06 | HU-01 | Consumir API categorías y aplicar filtro activos | Frontend: D03 (D05) | 5 | 4 | T1-10 | Categorías conectadas | Compromiso |
| T1-07 | HU-02 | Construir página detalle con ingredientes y variantes | Frontend: D04 (D01) | 5 | 3 | T1-11 | Pantalla UI-02 | Compromiso |
| T1-08 | HU-02 | Cubrir loading, vacío, error y layout móvil | Frontend: D04 (D02) | 4 | 5 | T1-07 | Estados UI-02 | Compromiso |
| T1-09 | HU-01 | Crear DDL de las tablas del modelo (8 originales; hoy 10 + auditoria), PK/FK, índices iniciales | BD: D05 (D06) | 5 | 1 | ADR-02 | Script esquema | Compromiso |
| T1-10 | HU-01 | Crear endpoints públicos de categorías/productos | Backend: D05 (D03) | 5 | 3 | T1-09 | GET categorías/productos | Compromiso |
| T1-11 | HU-02 | Crear endpoint detalle con variantes/ingredientes | Backend: D06 (D04) | 4 | 3 | T1-09 | GET /productos/:id | Compromiso |
| T1-12 | HU-01 | Configurar FastAPI, middleware errores y validación | Backend: D06 (D05) | 4 | 1 | Repositorio | Estructura API v1 | Compromiso |
| T1-13 | HU-01 | Crear seed de categorías, productos e ingredientes | BD: D07 (D05) | 3 | 2 | T1-09 | datos_demo.sql | Compromiso |
| T1-14 | HU-02 | Ejecutar CP-01/02 y corregir contrato catálogo | QA/Integración: D07 (D06) | 5 | 5 | T1-06/T1-07 | Pruebas catálogo | Compromiso |

**Cargas planificadas:** D01 8 h, D02 8 h, D03 9 h, D04 9 h, D05 10 h, D06 8 h, D07 8 h. **Total incluidas condicionales:** 60/70 h.
**Capacidad obligatoria planeada:** 60/70 h; saldo para ajustes y reservas 10 h. Se declara como pendiente toda tarea con clase «Condicional».
**Estado inicial:** todas las tareas están PENDIENTES hasta inicio del sprint; día se refiere al día laborable 1–5, no a una fecha del calendario.

### Sprint 2: tareas, responsables, dependencias y evidencias

| ID | HU | Tarea concreta | Área / responsable (apoyo) | H | Día | Depende de | Evidencia | Clase |
|---|---|---|---|---:|---:|---|---|---|
| T2-01 | HU-03 | Diseñar flujo carrito, cambios y confirmación | UX: D01 (D03) | 5 | 1 | HU-02 | Wireframe UI-03 | Compromiso |
| T2-02 | HU-03 | Revisar estados responsivos carrito | UX: D01 (D04) | 3 | 3 | T2-01 | Estados UI-03 | Compromiso |
| T2-03 | HU-05 | Diseñar login y mensajes autorización | UX: D02 (D04) | 5 | 1 | HU-02 | Prototipo UI-05 | Compromiso |
| T2-04 | HU-04 | Diseñar confirmación y estado error de precio | UX: D02 (D01) | 3 | 3 | T2-01 | Pantalla reconfirmación | Compromiso |
| T2-05 | HU-03 | Implementar carrito en memoria con límites | Frontend: D03 (D01) | 5 | 2 | T2-01 | Carrito funcional | Compromiso |
| T2-06 | HU-04 | Crear checkout, formulario y POST pedido | Frontend: D03 (D06) | 5 | 4 | T2-11 | Checkout conectado | Compromiso |
| T2-07 | HU-05 | Conectar login y ocultar rutas no autorizadas | Frontend: D04 (D07) | 4 | 3 | T2-13 | UI login integrada | Compromiso |
| T2-08 | HU-04 | Mostrar ticket de pedido y gestionar 409 | Frontend: D04 (D03) | 5 | 5 | T2-06 | Ticket y error precio | Compromiso |
| T2-09 | HU-04 | Crear consultas transaccionales y snapshots | BD: D05 (D06) | 5 | 2 | T1-09 | Repositorio pedidos | Compromiso |
| T2-10 | HU-04 | Probar sumas, FK y cancelación transacción | QA/BD: D05 (D07) | 4 | 4 | T2-09 | CP-04/05 SQL | Compromiso |
| T2-11 | HU-04 | Programar POST pedidos y revalidación servidor | Backend: D06 (D05) | 6 | 3 | T2-09 | POST /pedidos | Compromiso |
| T2-12 | HU-05 | Hash de contraseñas y login seguro | Backend: D06 (D07) | 4 | 2 | T1-12 | POST /auth/login | Compromiso |
| T2-13 | HU-05 | Configurar autenticación por rol y token | Backend: D07 (D06) | 5 | 3 | T2-12 | Middlewares auth | Compromiso |
| T2-14 | HU-04 | Prueba integrada carrito→pedido y roles | QA/Integración: D07 (D03/D04) | 5 | 5 | T2-06/T2-11 | CP-04/05/06/07 | Compromiso |

**Cargas planificadas:** D01 8 h, D02 8 h, D03 10 h, D04 9 h, D05 9 h, D06 10 h, D07 10 h. **Total incluidas condicionales:** 64/70 h.
**Capacidad obligatoria planeada:** 64/70 h; saldo para ajustes y reservas 6 h. Se declara como pendiente toda tarea con clase «Condicional».
**Estado inicial:** todas las tareas están PENDIENTES hasta inicio del sprint; día se refiere al día laborable 1–5, no a una fecha del calendario.

### Sprint 3: tareas, responsables, dependencias y evidencias

| ID | HU | Tarea concreta | Área / responsable (apoyo) | H | Día | Depende de | Evidencia | Clase |
|---|---|---|---|---:|---:|---|---|---|
| T3-01 | HU-08 | Definir diálogo guiado y estados de chat | UX: D01 (PO2) | 4 | 1 | Contrato de F-09 | Flujo F-09 validado | Compromiso |
| T3-02 | HU-09 | Diseñar tarjetas recomendadas y sin coincidencias | UX: D01 (D04) | 4 | 3 | T3-01 | UI-04 visual | Compromiso |
| T3-03 | HU-06 | Ajustar prototipos del editor administrativo | UX: D02 (D03) | 4 | 1 | HU-05 | Wireframe UI-06 | Compromiso |
| T3-04 | HU-07 | Diseñar tablero y cambios de estado | UX: D02 (D04) | 4 | 2 | HU-04 | Wireframe UI-07 | Compromiso |
| T3-05 | HU-06 | Construir formularios admin y listas | Frontend: D03 (D02) | 6 | 3 | T3-09 | UI-06 funcionando | Compromiso |
| T3-06 | HU-06 | Probar validaciones y desactivación en UI | QA/Frontend: D03 (D05) | 3 | 5 | T3-05 | CP-17 frontend | Compromiso |
| T3-07 | HU-07 | Implementar tablero pedidos y estados | Frontend: D04 (D06) | 5 | 3 | T3-11 | UI-07 conectada | Compromiso |
| T3-08 | HU-08 | Construir diálogo guiado y resultados en chat | Frontend: D04 (D07) | 5 | 5 | T3-13 | UI-04 integrada | Compromiso |
| T3-09 | HU-06 | Crear POST/PUT/PATCH de catálogo | Backend: D05 (D03) | 5 | 2 | HU-05 | API administración | Compromiso |
| T3-10 | HU-06 | Sincronizar variantes e ingredientes | BD: D05 (D06) | 4 | 3 | T3-09 | Transacciones catálogo | Compromiso |
| T3-11 | HU-07 | Implementar GET pedidos y PATCH estado | Backend: D06 (D04) | 8 | 3 | HU-04/HU-05 | API pedidos internos | Compromiso |
| T3-12 | HU-07 | Bloquear transiciones y probar concurrencia | QA/Backend: D06 (D07) | 2 | 5 | T3-11 | CP-08 y 409 | Compromiso |
| T3-13 | HU-09 | Implementar motor filtros/presupuesto/porciones | Backend/IA: D07 (D05) | 6 | 3 | T1-10 | POST recomendar modo REGLAS | Compromiso |
| T3-14 | HU-09 | Agregar popularidad ENTREGADO y fallback | Backend/IA: D07 (D05) | 4 | 4 | T3-13 | CP-09/10/11 | Compromiso |

**Cargas planificadas:** D01 8 h, D02 8 h, D03 9 h, D04 10 h, D05 9 h, D06 10 h, D07 10 h. **Total incluidas condicionales:** 64/70 h.
**Capacidad obligatoria planeada:** 64/70 h; saldo para ajustes y reservas 6 h. Se declara como pendiente toda tarea con clase «Condicional».
**Estado inicial:** todas las tareas están PENDIENTES hasta inicio del sprint; día se refiere al día laborable 1–5, no a una fecha del calendario.

### Sprint 4: tareas, responsables, dependencias y evidencias

| ID | HU | Tarea concreta | Área / responsable (apoyo) | H | Día | Depende de | Evidencia | Clase |
|---|---|---|---|---:|---:|---|---|---|
| T4-01 | HU-09 | Corregir experiencia chat y mensajes accesibles | UX/QA: D01 (D04) | 4 | 1 | S3 Review | Lista mejoras UX | Compromiso |
| T4-02 | HABILITADOR | Documentar recorrido cliente con capturas | Documentación: D01 (PO2) | 3 | 4 | Demo | Guía cliente | Compromiso |
| T4-03 | HU-06 | Ejecutar prueba uso del panel administrativo | UX/QA: D02 (D03) | 4 | 2 | S3 Review | Informe usabilidad | Compromiso |
| T4-04 | HABILITADOR | Completar sistema visual/documentación de pantallas | Documentación: D02 (PO2) | 3 | 4 | S3 Review | Prototipos definitivos | Compromiso |
| T4-05 | HU-03 | Corregir incidencias FE catálogo/carrito | Frontend: D03 (D06) | 5 | 2 | CP-01/03 | Build integrado | Compromiso |
| T4-06 | HABILITADOR | Pruebas finales de responsive e integración | Frontend/QA: D03 (D01) | 3 | 4 | T4-05 | CP-15 | Compromiso |
| T4-07 | HU-09 | Corregir UI asistente y manejo red | Frontend: D04 (D07) | 4 | 2 | S3 Review | F-12 funcional | Compromiso |
| T4-08 | HU-10 | Incluir panel top 5, solo si aprueban prioridad | Frontend: D04 (D05) | 4 | 4 | T4-10 | UI-08 opcional | Condicional |
| T4-09 | HU-04 | Verificar integridad de pedidos y consultas SQL | BD/QA: D05 (D06) | 5 | 2 | Esquema estable | CP-04/05/11 | Compromiso |
| T4-10 | HU-10 | Crear consulta API top 5, condicionado a capacidad | Backend: D05 (D04) | 4 | 3 | T3-14 | GET top opcional | Condicional |
| T4-11 | HU-05 | Pruebas autorización, validación y hardening básico | Backend/QA: D06 (D07) | 5 | 2 | HU-05/07 | CP-06/07/14 | Compromiso |
| T4-12 | HABILITADOR | E2E carrito pedido entrega y prueba instalación | QA/DevOps: D06 (SM) | 4 | 4 | T4-11 | CP-16; evidencia demo | Compromiso |
| T4-13 | HU-09 | Probar recomendaciones y fallback sin proveedor | Backend/QA: D07 (PO2) | 6 | 2 | HU-09 | CP-09/10/11/12 | Compromiso |
| T4-14 | HU-11 | Probar adaptador IA externo si hay clave y permiso | Backend/IA: D07 (D06) | 4 | 4 | PEND-02; T4-13 | CP-12/13 opcionales | Condicional |

**Cargas planificadas:** D01 7 h, D02 7 h, D03 8 h, D04 8 h, D05 9 h, D06 9 h, D07 10 h. **Total incluidas condicionales:** 58/70 h.
**Capacidad obligatoria planeada:** 46/70 h; saldo para ajustes y reservas 24 h. Se declara como pendiente toda tarea con clase «Condicional».
**Estado inicial:** todas las tareas están PENDIENTES hasta inicio del sprint; día se refiere al día laborable 1–5, no a una fecha del calendario.

## 22. Capacidad y distribución de carga

- Cada desarrollador aporta **15 h brutas/semana asumidas**: 10 h máximas de tareas planificadas y 5 h reservadas para sesiones Scrum, pruebas colectivas, revisiones de PR, integración, documentación y contingencia. No son 40 h semanales.
- Capacidad bruta de 7 desarrolladores: **105 h/semana**; capacidad máxima de tareas: **70 h/semana**. Para 4 sprints, 420 h brutas y 280 h de tareas planificables. PO1, PO2 y SM suman 21 h/semana de gestión asumida, **no** se contabilizan como capacidad de desarrollo.
- La distribución debe confirmarse el día 1. Si la disponibilidad baja a 10 h brutas/desarrollador, la capacidad de tareas puede caer aproximadamente a 42–49 h/semana: en tal caso se renegocia alcance obligatorio con PO1, empezando por HU-10/11 y complejidades visuales.

| Estudiante | Área | Sprint 1 | Sprint 2 | Sprint 3 | Sprint 4 | Suma (4 sem.) |
|---|---|---:|---:|---:|---:|---:|
| D01 | Diseño | 8 | 8 | 8 | 7 | 31 |
| D02 | Diseño | 8 | 8 | 8 | 7 | 31 |
| D03 | Frontend | 9 | 10 | 9 | 8 | 36 |
| D04 | Frontend | 9 | 9 | 10 | 8 | 36 |
| D05 | Backend y BD | 10 | 9 | 9 | 9 | 37 |
| D06 | Backend | 8 | 10 | 10 | 9 | 37 |
| D07 | Backend/IA | 8 | 10 | 10 | 10 | 38 |
| **Totales** | | **60** | **64** | **64** | **58** | **246** |

**Distribución por componente:**

| Componente | S1 h | S2 h | S3 h | S4 h |
|---|---:|---:|---:|---:|
| Diseño | 16 | 16 | 16 | 14 | |
| Frontend | 18 | 19 | 19 | 16 | |
| Backend y BD | 26 | 29 | 29 | 28 | |

## 23. Eventos Scrum de una semana

| Evento | Cuándo | Duración sugerida | Participantes y resultado |
|---|---|---|---|
| Planning | Día 1 | 50 min | Todo el Scrum Team; Sprint Goal, orden y tareas |
| Daily Scrum | Días 1–5 | 10 min/día | Desarrolladores, SM facilita si hace falta; impedimentos y ajustes |
| Refinamiento | Día 3 | 25 min | PO1/PO2 y desarrolladores; requisitos del siguiente sprint preparados |
| Sprint Review | Día 5 | 40 min | Equipo, PO1/PO2 y docente invitado; demo, aceptación y feedback |
| Retrospective | Día 5 | 25 min | Scrum Team; una mejora verificable por semana |

**Trabajo colaborativo:** tableros «Pendiente → En curso → En revisión → Terminado», revisión de PR y miniintegraciones diarias. No hay tareas consideradas terminadas solo por mostrar un mockup.

## 24. Definition of Ready y Definition of Done

**Ready orientativa:** historia con actor, resultado observable, criterios Dado/Cuando/Entonces, dependencia identificada, contrato API cuando aplica y datos mínimos; no se usa como puerta formal que impida aprendizaje.

**Done obligatoria:** criterios aprobados por PO1; pruebas relacionadas pasan; código validado por otro desarrollador; integrado en develop; no hay defectos bloqueantes; documentación/contrato/DDL actualizados; demostrable en entorno común; evidencias ubicadas por código CP y HU. Los wireframes no equivalen a HU terminada.

## 25. Riesgos, responsables y contingencias

| ID | Riesgo | Prob. / Impacto | Mitigación | Dueño / sprint | Contingencia |
|---|---|---|---|---|---|
| R-01 | Disponibilidad menor que 15 h por desarrollador | Alta / Alta | Confirmar horas día 1 y reservar 5 h no asignadas | SM, S1 | Reducir HU-10/11 y diseño extra; negociar HU-06 |
| R-02 | API de IA sin créditos o proveedor falla | Media / Media | Modo REGLAS probado antes de Sprint 3 | D07/PO2, S2–4 | Entregar motor determinista; HU-11 no se compromete |
| R-03 | Frontend consume API que cambia sin acuerdo | Alta / Alta | Contrato y mocks revisados cada sprint | D03/D05, S1–3 | Congelar contrato, actualizar en PR conjunta |
| R-04 | SQL presenta errores y totales inconsistentes | Media / Alta | Transacciones y pruebas CP-04/05 | D05/D06, S2 | Deshabilitar confirmación hasta subsanar |
| R-05 | Equipo divide módulos sin integración | Alta / Alta | Integración diaria y review semanal | SM, S1–4 | Congelar trabajo nuevo y resolver bloqueos |
| R-06 | Modelo de recomendación inventa precios | Media / Alta | Preselección en backend; validación contra BD | D07, S3–4 | Forzar REGLAS y registrar incidente |
| R-07 | POs discrepan sobre aceptación | Media / Media | PO1 único responsable final; PO2 delegado | PO1, S1–4 | Resolver decisión por prioridad publicada |
| R-08 | Sin hosting para la demostración | Media / Media | README y demo local replicable | SM/D06, S3–4 | Demostración local con seed y capturas |

## 26. Seguimiento y trazabilidad

Control mínimo diario: objetivo de sprint, estado por HU/tarea, impedimentos, PR fusionadas y casos CP. Las métricas de seguimiento son historias aceptadas por semana, pruebas críticas aprobadas y defectos bloqueantes; el porcentaje de tareas por sí solo no prueba avance de producto.

| HU | RF | Flujo | API o pantalla principal | Casos de prueba | Sprint |
|---|---|---|---|---|---|
| HU-01 | RF-CAT-01 | F-01 | GET /categorias, /productos; UI-01 | CP-01 | 1 |
| HU-02 | RF-CAT-02 | F-02 | GET /productos/{id}; UI-02 | CP-02 | 1 |
| HU-03 | RF-CAR-01 | F-03 | Carrito local; UI-03 | CP-03 | 2 |
| HU-04 | RF-PED-01 | F-04 | POST /pedidos; UI-03 | CP-04/05/17 | 2 |
| HU-05 | RF-SEG-01; RF-SEG-02 | F-05 | POST /auth/login; UI-05 | CP-06/07 | 2 |
| HU-06 | RF-ADM-01 | F-06 | POST/PUT/PATCH /admin/productos; UI-06 | CP-17/14 | 3 |
| HU-07 | RF-PED-02; RF-PED-03 | F-07; F-08 | GET/PATCH /admin/pedidos; UI-07 | CP-08 | 3 |
| HU-08 | RF-REC-01 | F-09 | POST /asistente/recomendar; UI-04 | CP-09 | 3 |
| HU-09 | RF-REC-02; RF-REC-03 | F-10; F-11 | POST /asistente/recomendar; UI-04 | CP-09/10/11 | 3 |
| HU-10 | RF-REP-01 | F-11 | GET /admin/estadisticas/top; UI-08 | CP-18 | 4 |
| HU-11 | RF-REC-04 | F-10; F-12 | Adaptador LLM con fallback; UI-04 | CP-12/13 | 4 |

## 27. Entregables por sprint y cierre

| Sprint | Entregables obligatorios | Verificación / aceptación |
|---|---|---|
| S1 | Repositorio, DDL, seed, ER, arquitectura, API catálogo, UI-01/02 | CP-01/02 y demo cliente→frontend→backend→BD |
| S2 | Carrito, POST pedido transaccional, login y roles, prueba de transacción | CP-03–07, flujo completo y sin pedido parcial |
| S3 | Editor admin, tablero pedidos, motor REGLAS, ranking backend, chat UI | CP-08–11/17, demo operación/recomendación |
| S4 | MVP integrado, README, evidencia pruebas, SRS/PRD/TRD, guía y retro final | CP-01–17 aplicables y demo en otro entorno |

**Complementarios:** panel top 5 (HU-10), integración de IA generativa (HU-11), mejoras visuales adicionales, infraestructura pública. El cierre no depende de ellos si PO1 mantiene la prioridad Debería.

## 28. Auditoría de consistencia previa

- **Equipo:** 10/10 estudiantes = PO1 + PO2 + SM + D01..D07. Dos POs por designación académica, con una autoridad Scrum clara.
- **Sprints:** exactamente 4, con incremento funcional desde Sprint 1; integración de pedido en S2 y recomendador en S3.
- **Trazabilidad:** 11 historias, RF vinculados, 12 flujos, API y CP por historia; RF-UX-01 se comprueba de forma transversal por CP-15.
- **Base de datos:** ocho tablas en el diseño original (hoy 10 + `auditoria`; ver Anexo A), relaciones, restricciones, consultas y seed ficticio. El chat no persiste datos ni tiene FK que no use.
- **Dependencias:** productos antes de carrito; carrito antes de pedido; login antes de admin; pedido/ventas antes de popularidad; algoritmo determinista antes de LLM.
- **Capacidad:** ninguna carga por desarrollador supera 10 h planificadas/semana, incluso incluyendo las tareas condicionales de S4.
- **Pendientes no resueltos:** horario real, credenciales IA, versión del stack, hosting y política de datos; gestionar PEND-01 a PEND-06 del PRD.

## 29. Resultado de viabilidad

**VIABLE CON AJUSTES.** El desarrollo de un prototipo académico monolítico modular es razonable con 7 desarrolladores y 4 semanas solo si la disponibilidad supuesta se confirma, se entrega un motor de recomendación por reglas como núcleo y se excluyen comercio electrónico real, inventarios, domicilios y entrenamiento de modelos. Riesgo principal: Sprint 3 concentra CRUD administrativo, tablero y recomendaciones; D05–D07 deben preparar consultas y contratos desde S1/S2 y priorizar integrar antes de iniciar mejoras opcionales. Si la velocidad real de S1/S2 queda por debajo del compromiso, PO1 revisa alcance antes del Sprint 3, no durante S4.

**Autoridad y control de cambios:** PO1 aprueba por escrito cualquier cambio que elimine funciones Debe; si HU-11 se vuelve obligatoria por requisito docente, sustituir funcionalidad equivalente y registrar nueva capacidad y riesgos.
