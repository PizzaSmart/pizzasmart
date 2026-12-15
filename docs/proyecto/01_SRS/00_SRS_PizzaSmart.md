# SRS-PS-001 — PizzaSmart

## Especificación de requisitos, arquitectura empresarial y plan Scrum

**Proyecto:** PizzaSmart — Sistema web de catálogo, pedidos y recomendaciones inteligentes para una pizzería.  
**Identificador:** SRS-PS-001. **Versión:** 1.0. **Fecha:** 27 de octubre de 2026. **Estado:** propuesta académica por aprobar.  
**Curso:** Arquitecturas Empresariales, 4.º semestre de Ingeniería de Sistemas.  
**Equipo:** 10 estudiantes; 2 Product Owners (uno titular), 1 Scrum Master y 7 desarrolladores.  
**Calendario:** 4 sprints consecutivos de 1 semana.  
**Referencia de calidad:** estructura inspirada en ISO/IEC/IEEE 29148:2018, adaptada al alcance del MVP.  
**Clasificación:** uso académico; producto prototipo; no apto para operación comercial sin ajustes adicionales.  
**Repositorio previsto:** por definir con el equipo docente durante el Sprint 1.

### Control documental

| Versión | Fecha | Cambio | Responsable | Estado |
|---|---|---|---|---|
| 1.0 | 27/10/2026 | Primera especificación integral, diagramas, DDL y Scrum de 10 estudiantes | Equipo propuesto | Pendiente aprobación |

### Revisión y aprobaciones

| Rol | Revisa o aprueba | Estado |
|---|---|---|
| PO1 titular | Alcance y prioridad de producto | Pendiente |
| PO2 de apoyo | Requisitos, historias y diseño | Pendiente |
| Scrum Master | Capacidad, sprints y riesgos | Pendiente |
| Docente | Valor pedagógico y entregables | Pendiente |

### Índice de capítulos

1. Introducción · 2. Descripción general · 3. PRD visión y objetivos · 4. Usuarios y escenarios · 5. Requisitos funcionales · 6. Requisitos no funcionales · 7. Arquitectura · 8. Flujos · 9. Interfaces · 10. API · 11. Datos · 12. Seguridad · 13. Infraestructura · 14. Estándares · 15. Validación · 16. Pendientes · 17. Glosario · 18. Equipo · 19. Backlog · 20. Sprints · 21. Tareas · 22. Capacidad · 23. Ceremonias · 24. DoD · 25. Riesgos · 26. Seguimiento · 27. Entregables · 28. Auditoría · 29. Viabilidad.

**Convención de trazabilidad:** RF (requisito funcional), RNF (no funcional), RN (regla de negocio), HU (historia), F (flujo), PB (proceso), CP (caso de prueba) y ADR (decisión de arquitectura). Los archivos fuente completos y editables del presente SRS están organizados por carpeta en el ZIP.

## 1. Introducción: propósito, audiencia y convenciones

El PRD define qué problema resuelve PizzaSmart, para quién, qué se entregará y cómo se aceptará. El producto será un **prototipo web para una única pizzería**, no una plataforma comercial para múltiples restaurantes. Permitirá consultar un catálogo, elegir variantes de pizza, construir un carrito, registrar pedidos sin pago y recibir recomendaciones mediante un asistente que aplica preferencias y datos de ventas. El contexto de arquitectura empresarial comprende procesos, aplicaciones, datos y tecnología.

**Problema:** clientes indecisos revisan un catálogo sin orientación; los datos de pedidos no se aprovechan para recomendar productos. La pizzería requiere administrar su oferta y visualizar los pedidos. **Visión:** ayudar al cliente a decidir qué comprar de forma informada y permitir que la pizzería atienda pedidos desde una aplicación sencilla.

### 1.1 Audiencia, terminología y convenciones

- **Cliente:** visitante sin cuenta que explora y registra una orden.
- **Administrador:** usuario interno que administra productos, variantes y consulta pedidos.
- **Empleado:** usuario interno que atiende pedidos y cambia sus estados.
- **Variante:** combinación comercial de un producto con tamaño, precio y porciones sugeridas (ejemplo: pizza mediana).
- **Asistente:** interfaz conversacional guiada y motor de recomendaciones, con integración opcional de un proveedor de IA generativa.
- **IA generativa:** servicio externo preentrenado que ayuda a interpretar lenguaje natural; **no determina precios ni disponibilidad**.
- **MVP:** producto mínimo viable, demostrable al finalizar Sprint 4.
- **Debe / Debería / Puede:** prioridad Debe / Debería / Podría de MoSCoW.
- Códigos: `RF-MOD-XX` (funcional), `RNF-XX` (no funcional), `RN-XX` (regla), `HU-XX` (historia), `F-XX` (flujo), `CP-XX` (prueba), `PEND-XX` (pendiente).

### 1.2 Objetivos y métricas verificables

| Código | Objetivo | Indicador y meta del prototipo | Medición |
|---|---|---|---|
| OBJ-01 | Mostrar productos disponibles | El catálogo devuelve 100 % de variantes activas de los datos demo; excluye inactivos | CP-01 y CP-02 |
| OBJ-02 | Permitir pedidos | Un pedido válido se almacena con detalle, total calculado por servidor y estado pendiente | CP-04 |
| OBJ-03 | Asesorar la elección | Con 3 escenarios de gustos y presupuesto, las recomendaciones pertenecen al catálogo y respetan el presupuesto | CP-09 y CP-10 |
| OBJ-04 | Reutilizar las ventas | El ranking contabiliza unidades de pedidos entregados, no pendientes ni cancelados | CP-11 |
| OBJ-05 | Documentar arquitectura | Vistas de negocio, aplicación, datos y despliegue trazables al MVP | Revisión docente |
| OBJ-06 | Entregar incremento semanal | En cada Sprint Review existe evidencia operativa y versión integrada | Actas 1–4 |

## 2. Descripción general y alcance viable

**Incluido (Debe):** catálogo por categorías, detalle e ingredientes, variantes y precios, carrito local, confirmación de pedido sin pago, inicio de sesión de personal, listado/estados de pedidos, alta/edición/desactivación de productos, chatbot guiado con criterios de recomendación, consulta de popularidad, base de datos relacional y pruebas básicas. Las categorías e ingredientes se precargan; no se exige una pantalla para administrarlos.

**Debería:** panel visual de los más vendidos, explicación conversacional generada con API externa si existen credenciales y cuota, mejoras avanzadas de accesibilidad.

**Podría:** filtros combinados, promociones simples configuradas manualmente, historial de conversaciones durante la sesión.

**No en esta versión:** pagos, facturación fiscal, inventario, domicilios/geolocalización, notificaciones por WhatsApp/correo, cuentas de clientes, puntos de fidelidad, recomendaciones entrenadas desde cero, panel multinacional, analítica predictiva y gestión compleja de descuentos.

**Actualización de alcance (Sprint 4):** durante la construcción se implementaron, como **funciones adicionales documentadas**, cuentas de cliente (rol CLIENTE), mis pedidos/seguimiento, domicilio con zonas y tarifa, métodos de pago informativos (sin pasarela), cupones, chat con IA generativa y estadísticas de administración. No modifican los criterios de aceptación originales; el detalle está en `09_Anexos/09_Funciones_Adicionales.md` (Anexo A).

**Dictamen preliminar:** **viable con ajustes**, condicionado a disponibilidad semanal y a la simplificación de IA. Se propone 15 horas semanales por cada uno de los 7 desarrolladores y un máximo de 10 horas efectivas por persona para tareas planificadas, reservando el resto para reuniones, integración, documentación y contingencias. El equipo puede probar recomendaciones deterministas incluso si el proveedor externo de IA falla. Si la evaluación exige obligatoriamente una API generativa, su disponibilidad y costo deberán resolverse antes del Sprint 3.

## 3. PRD — visión del producto

El PRD define qué problema resuelve PizzaSmart, para quién, qué se entregará y cómo se aceptará. El producto será un **prototipo web para una única pizzería**, no una plataforma comercial para múltiples restaurantes. Permitirá consultar un catálogo, elegir variantes de pizza, construir un carrito, registrar pedidos sin pago y recibir recomendaciones mediante un asistente que aplica preferencias y datos de ventas. El contexto de arquitectura empresarial comprende procesos, aplicaciones, datos y tecnología.

**Problema:** clientes indecisos revisan un catálogo sin orientación; los datos de pedidos no se aprovechan para recomendar productos. La pizzería requiere administrar su oferta y visualizar los pedidos. **Visión:** ayudar al cliente a decidir qué comprar de forma informada y permitir que la pizzería atienda pedidos desde una aplicación sencilla.

## 4. PRD — perfiles y escenarios

| Escenario | Actor | Contexto y acción | Resultado | Alternativa/error |
|---|---|---|---|---|
| E-01 | Cliente | Entra y consulta pizzas por categoría | Lista con nombre, imagen, precio y estado | Catálogo vacío o conexión fallida |
| E-02 | Cliente | Examina una pizza, tamaño e ingredientes | Ve variantes disponibles y precios reales | Producto inactivo: se informa indisponibilidad |
| E-03 | Cliente | Añade al carrito y modifica cantidades | Total preliminar actualizado | Cantidad fuera de rango: rechazo visible |
| E-04 | Cliente | Envía nombre y carrito para pedir | Orden persistida y código de confirmación | Precio cambió: informar y solicitar nueva confirmación |
| E-05 | Cliente | Dice gustos, presupuesto y comensales al asistente | Máximo 3 recomendaciones justificadas | Sin coincidencias: sugerencia de ajustar criterios |
| E-06 | Cliente | Pregunta por las más vendidas | Ranking de ventas entregadas; o destacados demo | Sin ventas: no inventar popularidad |
| E-07 | Administrador | Accede y administra producto/variante | Catálogo público refleja cambios | Falta permiso: 403; error de validación: 400 |
| E-08 | Empleado | Visualiza pedidos y avanza estado | Estado válido guardado | Transición no permitida: 409 |
| E-09 | Administrador | Consulta reporte de más vendidas | Tabla de unidades vendidas | Sin ventas: indicador vacío |

## 5. PRD — requisitos funcionales y reglas

| ID | Prioridad | Actor / HU | Requisito y criterio de aceptación verificable | Dependencias |
|---|---|---|---|---|
| RF-CAT-01 | Debe | Cliente / HU-01 | Mostrar productos activos de la categoría seleccionada; nunca listar inactivos | Categoría y producto |
| RF-CAT-02 | Debe | Cliente / HU-02 | Mostrar descripción, ingredientes, tamaños activos y precios actuales; si no hay variantes activas no ofrecer compra | RF-CAT-01 |
| RF-CAR-01 | Debe | Cliente / HU-03 | Añadir, modificar 1–10 unidades y quitar variantes; recalcular subtotal visible sin persistir carrito en BD | RF-CAT-02 |
| RF-PED-01 | Debe | Cliente / HU-04 | Guardar orden con ≥1 línea; precio y subtotal calculados por servidor; exigir precio_visto por línea para detectar cambios; usar transacción y devolver código de confirmación | RF-CAR-01 |
| RF-SEG-01 | Debe | Personal / HU-05 | Autenticar usuarios internos por correo/contraseña con hash; credenciales inválidas generan 401 | Tabla usuario |
| RF-SEG-02 | Debe | Personal / HU-05 | Administrador puede mantener catálogo; empleado solo consulta/cambia pedidos; acciones no autorizadas generan 403 | RF-SEG-01 |
| RF-ADM-01 | Debe | Administrador / HU-06 | Crear/editar/desactivar producto y sus variantes; no permitir precios ≤0; desactivar no elimina pedidos históricos | RF-SEG-02 |
| RF-PED-02 | Debe | Personal / HU-07 | Listar pedidos con identificador, detalle, total, fecha y estado | RF-PED-01, RF-SEG-01 |
| RF-PED-03 | Debe | Personal / HU-07 | Permitir únicamente cambios de estado definidos por RN-07; actualizar fecha | RF-PED-02 |
| RF-REC-01 | Debe | Cliente / HU-08 | Solicitar gustos, presupuesto y personas de forma guiada; campos inválidos generan corrección | RF-CAT-02 |
| RF-REC-02 | Debe | Cliente / HU-09 | Recomendar hasta 3 variantes activas, ordenadas por coincidencia; precios siempre calculados desde BD y dentro del presupuesto informado | RF-REC-01 |
| RF-REC-03 | Debe | Cliente / HU-09 | Consultar popularidad con pedidos entregados; si no hay ventas, mostrar destacados sin afirmar que son más vendidos | RF-PED-03 |
| RF-REC-04 | Debería | Cliente / HU-11 | Si hay proveedor de IA, interpretar texto y explicar resultados validados; si falla, volver al motor determinista | RF-REC-02; PEND-02 |
| RF-REP-01 | Debería | Administrador / HU-10 | Mostrar top 5 productos por unidades entregadas con periodo total | RF-REC-03 |
| RF-UX-01 | Debe | Todos / transversal | Pantallas utilizables en móvil y escritorio; mensajes de carga, vacío y error visibles | Módulos UI |

**Criterios Gherkin completos por historia:** sección de Product Backlog en `03_Plan_Scrum_Backlog.md`.


### Reglas de negocio


| Regla | Declaración |
|---|---|
| RN-01 | Solo productos y variantes activos pueden recomendarse, agregarse al carrito y venderse. |
| RN-02 | Cada variante tiene precio mayor que cero y pertenece a un producto. |
| RN-03 | El cliente compra como invitado; el carrito se mantiene temporalmente en el navegador. |
| RN-04 | El backend ignora totales del cliente y los calcula con precios vigentes; el cliente transmite `precio_visto` solo para detectar cambios y reconfirmar. |
| RN-05 | Cada línea tiene una cantidad entera entre 1 y 10; máximo 20 unidades totales por pedido demo. No se admiten variantes duplicadas en el mismo pedido. |
| RN-06 | Una orden necesita al menos una línea; si falla un detalle, se revierte toda la transacción. |
| RN-07 | Estados válidos: PENDIENTE → EN_PREPARACION → LISTO → ENTREGADO; únicamente PENDIENTE → CANCELADO. Estados ENTREGADO y CANCELADO son finales. |
| RN-08 | El listado de ventas populares cuenta únicamente cantidades de pedidos ENTREGADO. |
| RN-09 | La popularidad se presenta solamente si hay registros entregados; de lo contrario se habla de productos destacados. |
| RN-10 | Al recomendar se respetan presupuesto, disponibilidad y preferencias expresadas; no se afirma existencia de ingredientes no registrados. |
| RN-11 | Máximo tres recomendaciones por respuesta; si no existe coincidencia se informa claramente. |
| RN-12 | Solo ADMIN administra catálogo; ADMIN y EMPLEADO gestionan pedidos. |
| RN-13 | Desactivar producto/variante no elimina pedidos; cada detalle mantiene nombre/precio de venta congelados. |
| RN-14 | No se registra pago, domicilio, inventario ni historial persistente de chat. |
| RN-15 | IA generativa, si existe, explica opciones ya validadas por servidor; no puede inventar precios ni crear pedidos. |
| RN-16 | El nombre del cliente es obligatorio para registrar pedido; el contacto es opcional y nunca se remite al proveedor de IA. |
| RN-17 | Las categorías y el inventario inicial de ingredientes se precargan; su CRUD no pertenece al MVP. |
| RN-18 | Una variante tiene un rango opcional de porciones orientativas; si no está informado, el asistente no promete servir una cantidad determinada. |

## 6. PRD — requisitos no funcionales

Los siguientes objetivos son metas de prueba de aula, no compromisos de operación comercial.

| ID | Prioridad | Criterio verificable | Meta y verificación |
|---|---|---|---|
| RNF-01 | Debe | Catálogo responde sin IA externa | Bajo datos de prueba y 10 sesiones secuenciales, respuestas normales ≤2 s en entorno demo; medición manual/instrumentada |
| RNF-02 | Debe | Integridad de pedidos | No existen pedidos con subtotal inconsistente tras pruebas de precio/cantidad; prueba integración |
| RNF-03 | Debe | Control de acceso | Empleado recibe 403 al intentar modificar catálogo; prueba API |
| RNF-04 | Debe | Seguridad básica | Claves con hash, validación de entrada y consultas parametrizadas; revisión de código/pruebas negativas |
| RNF-05 | Debe | Respuesta ante indisponibilidad de IA | Recomendar por reglas en ≤10 s cuando proveedor falla o agota tiempo; prueba simulada |
| RNF-06 | Debe | Adaptación visual | Sin desplazamiento horizontal crítico en 360 px y 1280 px; revisión navegadores |
| RNF-07 | Debe | Calidad | Casos críticos de pedido, roles, estados y ranking reproducibles; evidencias CP |
| RNF-08 | Debe | Protección de datos | No mandar nombre/contacto del pedido al servicio de IA; inspección de solicitudes |
| RNF-09 | Debería | Accesibilidad | Navegación con teclado y etiquetas en formularios principales; lista de verificación |
| RNF-10 | Debe | Portabilidad | Inicio local reproducible siguiendo README; demostración en equipo distinto al desarrollador |

## 7. TRD — arquitectura empresarial y técnica

### 9.1 Vistas de arquitectura empresarial

| Dominio | Actores / activos | Proceso o responsabilidad | Evidencia de diseño |
|---|---|---|---|
| Negocio | Cliente, administrador, empleado | Selección, recomendación, venta, preparación, mantenimiento de oferta | Flujos F-01 a F-12; matriz de procesos |
| Aplicaciones | Web de clientes, panel interno, API, motor de recomendación | Catálogo, pedidos, seguridad, estado y sugerencias | Diagrama de componentes y rutas API |
| Datos | Ocho tablas relacionales | Productos, variantes, ingredientes, usuarios, pedidos y detalle | ER conceptual y lógico, esquema SQL |
| Tecnología | Navegador, servidor Python (FastAPI), PostgreSQL, proveedor LLM opcional | Ejecución, persistencia y comunicación HTTP/HTTPS | Diagrama de despliegue |

**Cadena de valor simplificada:** mantener oferta → atraer cliente → orientar elección → registrar orden → preparar/entregar → consultar ventas → ajustar oferta. La IA **asiste al proceso de venta**, no reemplaza validación de negocio.

**Procesos de negocio:** PB-01 mantener catálogo (administrador); PB-02 descubrir oferta (cliente); PB-03 orientar decisión (cliente + asistente); PB-04 capturar pedido (cliente); PB-05 preparar/entregar pedido (empleado); PB-06 analizar popularidad (administrador). Cada proceso tiene entrada, salida y trazabilidad a F-XX.

### 9.2 Diseño de componentes

1. **Frontend web:** React + Vite propuesto; una interfaz cliente y secciones internas protegidas por rol.
2. **Backend:** Python + FastAPI (implementado; la propuesta original era Node.js + Express); API REST versionada `/api/v1`, controladores, servicios, validadores y repositorios SQL.
3. **PostgreSQL:** ocho tablas normalizadas en el diseño original (implementado: 10 tablas de negocio, incluidas `zonas_envio` y `cupones`, más la tabla `auditoria`), restricciones de integridad, transacciones y consulta agrupada de ventas.
4. **Motor de recomendaciones:** servicio backend determinista que evalúa texto/preferencias estructuradas, presupuesto, porciones y popularidad. Es obligatorio en el MVP.
5. **Adaptador de IA externa:** cuando exista clave, interpreta texto y redacta respuesta utilizando exclusivamente opciones previamente seleccionadas por backend; **no puede inventar datos de catálogo ni precios**. Con timeout/error se usa respuesta por reglas.

**Decisiones arquitectónicas ADR:**

| ADR | Decisión | Razón | Alternativa descartada |
|---|---|---|---|
| ADR-01 | Monolito modular con una API REST | Facilidad de integración y despliegue en 4 semanas | Microservicios |
| ADR-02 | PostgreSQL relacional | Integridad de pedidos y consultas de agregación | NoSQL como fuente principal |
| ADR-03 | Carrito local y clientes invitados | Evita inscripción de cliente y nuevas tablas | Identidad del comprador obligatoria |
| ADR-04 | Precios confirmados en backend y snapshots en detalle | Conservar exactitud histórica | Confiar en total del navegador |
| ADR-05 | Reglas verificables antes de LLM | Recomendación demostrable y resistente a fallos | Respuesta libre de IA con acceso irrestricto |
| ADR-06 | Roles ADMIN / EMPLEADO con token en memoria | Minimiza alcance de sesiones para aula | Sistema de identidades corporativo |

### 9.3 Estructura del repositorio

```text
pizzasmart/
  frontend/
    src/pages/  src/components/  src/services/  src/styles/
  backend/
    src/routes/  src/controllers/  src/services/  src/repositories/
    src/middlewares/  src/validators/  tests/
  database/
    esquema.sql  datos_demo.sql
  docs/
    PRD.md  TRD.md  backlog.md  diagramas.md
  README.md  .env.example  .gitignore
```

El repositorio puede ser único para reducir pasos de integración. Las versiones específicas de Python, Node (solo para compilar el frontend), React y PostgreSQL se fijarán durante Sprint 1 según infraestructura disponible; no se presupone un proveedor de hosting gratuito con cuota suficiente.

## 8. TRD — flujos operativos y manejo de errores

La especificación principal de los **12 flujos F-01 a F-12** y los diagramas Mermaid de contexto, negocio, secuencia, estados y ER están en `../diagramas/00_Diagramas_Mermaid.md`. El resumen operativo es:

| Flujo | Actores, componentes y pasos clave | Validaciones / errores | Efecto BD |
|---|---|---|---|
| F-01 Catálogo | Cliente → frontend → GET categorías y productos → renderizar | Solo activo; vacío / error | SELECT categorías/productos/variantes |
| F-02 Detalle | Cliente → GET producto → elegir variante | No existe/inactivo, sin variantes | SELECT ingredientes/variantes |
| F-03 Carrito | Elegir variante → sumar línea → actualizar total visual | Cantidad 1–10, sin pago | Ninguno |
| F-04 Pedido | Confirmar → POST → revalidar precio → transacción → confirmar | Línea activa, cantidad, nombre, cambio precio | INSERT pedidos + detalles, COMMIT/ROLLBACK |
| F-05 Login y roles | Personal → POST login → token → rutas protegidas | 401/403/expiración | SELECT usuarios |
| F-06 Catálogo admin | ADMIN → formulario → POST/PUT/PATCH → reflejar | Precio, FK, permisos | INSERT/UPDATE productos/variantes/relación |
| F-07 Consulta pedidos | Personal → GET pedidos y filtro | Permisos, estados, paginación | SELECT pedidos/detalles |
| F-08 Transición pedidos | Personal → PATCH estado → revisar transición | RN-07 y concurrencia | UPDATE pedidos |
| F-09 Preferencias | Cliente → preguntas → formulario chat | Presupuesto ≥0, personas 1–20 | Ninguno |
| F-10 Recomendación | Preferencias → API → consulta variantes activas → ranking → respuesta | Sin coincidencia, sin ventas, fallo externo | SELECT catálogo/pedidos |
| F-11 Ranking | Personal → GET top → agrupar líneas entregadas | Estado entregado y límite | SELECT + SUM detalles |
| F-12 Cierre y fallos | Logout, pérdida red o LLM timeout → mensaje/recuperar | Revocación local token / fallback | Ninguno |

### 12.1 Transacción de pedido — algoritmo normativo

1. Validar `cliente_nombre` y lista de 1–N variantes, cantidades 1–10 y total de unidades ≤20.
2. Iniciar transacción PostgreSQL.
3. Consultar las variantes y productos **activos** implicados, con bloqueo de lectura adecuado durante la transacción; rechazar ids inexistentes/inactivos.
4. Obtener cada precio desde la BD; calcular `subtotal = precio × cantidad` y sumar total en el servidor.
5. Para cada línea el frontend debe enviar `precio_visto` (NUMERIC), únicamente para comprobar cambio de precio, no para calcular total. Si difiere del precio vigente, devolver `409` y exigir una nueva confirmación.
6. Generar código aleatorio no predecible; INSERT cabecera y detalles con snapshots; controlar colisiones UNIQUE con reintento limitado.
7. COMMIT y devolver 201. Cualquier error provoca ROLLBACK sin pedido parcial.

**Nota:** el frontend enviará obligatoriamente `precio_visto` por cada variante al confirmar; el servidor no confía en dicho valor para calcular el total, únicamente para detectar cambios. No se permiten ids de variante duplicados dentro del mismo pedido. La API nunca cobra automáticamente.

### 12.2 Recomendación — algoritmo normativo

1. Validar presupuesto máximo si existe, personas opcional y preferencia (`ingredientes`/palabras clave) recibida desde el frontend.
2. Consultar variantes y productos activos; filtrar `precio <= presupuesto_maximo` si se indicó; cuando haya porciones registradas, priorizar rangos compatibles.
3. Computar coincidencias de ingredientes/nombre y, como desempate, sumar ventas ENTREGADO. No penalizar por no tener historial de ventas.
4. Seleccionar máximo 3 alternativas válidas y preparar una explicación basada en campos reales.
5. **Si hay API LLM:** pasar solo criterios no personales y la lista de candidatos validados, con salida estructurada; verificar que ids/precios devueltos coincidan con BD. El modelo no ejecuta SQL.
6. Si LLM falla, responde fuera de formato, inventa id/precio o agota tiempo: devolver la respuesta determinista `modo=REGLAS`.
7. Si no hay candidatos, responder sin coincidencias y sugerir ampliar presupuesto/filtros, sin inventar productos.


**Diagramas editables F-01 a F-12:** `../diagramas/00_Diagramas_Mermaid.md`; imágenes de los flujos más críticos disponibles como PNG y SVG.

**Proceso de negocio BPMN 2.0:** `../diagramas/PB-04_Compra_Atencion.bpmn`.

## 9. TRD — interfaces de usuario y comunicación

| ID | Pantalla | Actor | Componentes principales | Estados especiales |
|---|---|---|---|---|
| UI-01 | Inicio / catálogo | Cliente | Categorías, tarjetas, filtro | Carga / sin productos / error |
| UI-02 | Detalle de producto | Cliente | Ingredientes, variantes, precio, botón añadir | Variante desactivada |
| UI-03 | Carrito y confirmación | Cliente | Líneas, cantidades, cliente, total, confirmar | Carrito vacío / precio cambiado / error |
| UI-04 | Asistente PizzaSmart | Cliente | Mensajes, preguntas guiadas, resultados, atajos | Sin coincidencias / IA indisponible |
| UI-05 | Acceso personal | Interno | Usuario, clave, mensaje de error | 401 / sesión expirada |
| UI-06 | Administración de catálogo | Administrador | Tabla productos, editor de variantes, activar/desactivar | 403 / errores de validación |
| UI-07 | Tablero de pedidos | Personal | Pedidos, filtro estado, controles de transición | Sin pedidos / 409 |
| UI-08 | Indicadores | Administrador | Top 5, unidades entregadas | Sin ventas; **Debería** |

Se exigen wireframes de UI-01 a UI-07 y un prototipo navegable básico de sus estados; UI-08 es negociable.




### 10.1 Inventario

Pantallas: UI-01 catálogo, UI-02 detalle, UI-03 carrito/confirmación, UI-04 asistente, UI-05 inicio de sesión, UI-06 catálogo administrativo, UI-07 tablero de pedidos; UI-08 ranking opcional. No se requiere hardware especializado.

**Comunicación:** JSON sobre HTTP local y HTTPS cuando esté expuesto; API con rutas `/api/v1`; errores estandarizados `{ "codigo": "...", "mensaje": "..." }`. Los recursos protegidos usan encabezado `Authorization: Bearer <token>`, expedido con expiración corta y almacenado en memoria del navegador (no localStorage). Las credenciales y la clave del proveedor de IA existen exclusivamente en el backend.

## 10. TRD — especificación de API REST

### 10.2 Catálogo de endpoints

| Método y ruta | Actor | Entrada → salida | Códigos | RF |
|---|---|---|---|---|
| GET `/categorias` | Público | Lista de categorías activas | 200, 500 | RF-CAT-01 |
| GET `/productos?categoria_id=1` | Público | Productos activos, variantes activas, paginación simple | 200, 400 | RF-CAT-01 |
| GET `/productos/{id}` | Público | Producto, ingredientes, variantes | 200, 404 | RF-CAT-02 |
| POST `/pedidos` | Público | Cliente y líneas → código, total, estado | 201, 400, 409, 422 | RF-PED-01 |
| POST `/auth/login` | Interno | Correo/clave → token y rol | 200, 401, 429 | RF-SEG-01 |
| GET `/admin/pedidos?estado=PENDIENTE` | ADMIN/EMPLEADO | Pedidos con detalles | 200, 401, 403 | RF-PED-02 |
| PATCH `/admin/pedidos/{id}/estado` | ADMIN/EMPLEADO | Estado nuevo → pedido actualizado | 200, 400, 403, 404, 409 | RF-PED-03 |
| POST `/admin/productos` | ADMIN | Producto y variantes → identificador | 201, 400, 403 | RF-ADM-01 |
| PUT `/admin/productos/{id}` | ADMIN | Datos, ingredientes y variantes → producto | 200, 400, 403, 404 | RF-ADM-01 |
| PATCH `/admin/productos/{id}/estado` | ADMIN | `{activo:boolean}` → estado | 200, 403, 404 | RF-ADM-01 |
| POST `/asistente/recomendar` | Público | Presupuesto, preferencias, personas, texto → hasta 3 variantes | 200, 400, 429, 503* | RF-REC-01–04 |
| GET `/admin/estadisticas/top?limite=5` | ADMIN | Top por unidades entregadas | 200, 401, 403 | RF-REP-01 |

`*` El 503 solo corresponde a fallo interno total: la caída de IA externa por sí sola **no** debe devolver 503 si el motor determinista está disponible. Para catálogo se propone paginar con parámetros `pagina` y `limite` (por defecto 1 y 20, máximo 50). Los endpoints administrativos prefijan `/api/v1` como los públicos.

### 10.3 Ejemplos de contrato JSON

**Pedido, solicitud (`precio_visto` detecta cambios; nunca determina el importe que cobra el servidor):**

```json
{
  "cliente_nombre": "Cliente de prueba",
  "cliente_contacto": null,
  "items": [
    {"variante_id": 2, "cantidad": 1, "precio_visto": 48000.00},
    {"variante_id": 7, "cantidad": 2, "precio_visto": 9000.00}
  ]
}
```

**Pedido, respuesta `201` (valores ilustrativos, dependen del seed):**

```json
{
  "pedido_id": 101,
  "codigo": "PS-A1B2C3D4",
  "estado": "PENDIENTE",
  "total": 66000.00,
  "items": [
    {"variante_id": 2, "cantidad": 1, "precio_unitario": 48000.00, "subtotal": 48000.00},
    {"variante_id": 7, "cantidad": 2, "precio_unitario": 9000.00, "subtotal": 18000.00}
  ]
}
```

**Asistente, solicitud y respuesta:**

```json
{
  "mensaje": "Nos gusta la carne, somos tres y tenemos 60000",
  "preferencias": ["carne"],
  "presupuesto_maximo": 60000,
  "personas": 3
}
```

```json
{
  "respuesta": "Estas opciones activas se ajustan a tu búsqueda.",
  "modo": "REGLAS",
  "criterios": {"presupuesto_maximo": 60000, "personas": 3},
  "recomendaciones": [
    {"producto_id": 1, "variante_id": 2, "nombre": "Pizza Carnívora", "variante": "Mediana", "precio": 48000, "motivo": "Incluye carne y está dentro del presupuesto"}
  ]
}
```

`modo` admite `REGLAS` o `LLM_ASISTIDO`. Los valores anteriores son ficticios y requieren coherencia con el seed antes de ejecutarse.

**Cambio de estado:** `PATCH /api/v1/admin/pedidos/101/estado` con `{ "estado": "EN_PREPARACION" }`. La transición incorrecta devuelve HTTP `409` y código `TRANSICION_INVALIDA`.

### 10.4 Errores estables

| Código | HTTP | Comportamiento cliente |
|---|---|---|
| VALIDACION_FALLIDA | 400 / 422 | Mostrar campo/cantidad incorrectos |
| NO_AUTENTICADO | 401 | Solicitar inicio de sesión |
| SIN_PERMISO | 403 | Ocultar acción y explicar restricción |
| RECURSO_NO_ENCONTRADO | 404 | Volver al listado |
| PRECIO_O_PRODUCTO_CAMBIO | 409 | Actualizar carrito y reconfirmar |
| TRANSICION_INVALIDA | 409 | Refrescar estado |
| DEMASIADAS_SOLICITUDES | 429 | Esperar antes de reintentar |
| ERROR_INTERNO | 500 | Permitir reintento sin duplicar acción automática |

**Contrato:** archivo OpenAPI mínimo recomendado para rutas críticas, revisado por frontend y backend al inicio de cada sprint; no hay obligación de implementar un generador automático.

## 11. TRD — base de datos y diccionario

### 11.1 Modelo conceptual y decisiones

- Una **categoría** tiene muchos **productos**; un producto pertenece a una sola categoría.
- Un producto contiene una o varias **variantes**; cada variante tiene tamaño/descripcion comercial, precio y rango de porciones opcional.
- Un producto se relaciona con varios **ingredientes** mediante `productos_ingredientes`.
- Un **pedido** tiene uno o varios **detalles** y cada detalle hace referencia a una variante; guarda *snapshots* de nombre, tamaño y precio.
- **Usuarios** son exclusivamente administradores y empleados. El cliente no necesita cuenta. *(Actualización Sprint 4: la implementación añade el rol CLIENTE como adicional opcional; ver Anexo A.)*
- El historial de conversación no se persiste. La popularidad se calcula a partir de pedidos ENTREGADO; no requiere tabla adicional.

El ERD lógico completo se entrega en `../diagramas/00_Diagramas_Mermaid.md` y su versión PNG en `../diagramas/er_pizzasmart.png`. El DDL está en `../datos/esquema_postgresql.sql`.

### 11.2 Diccionario de datos (tipo y restricción)

**usuarios** — perfiles internos.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| usuario_id | BIGINT | PK identity |
| nombre | VARCHAR(100) | NOT NULL |
| correo | VARCHAR(160) | NOT NULL, único sin distinguir mayúsculas |
| clave_hash | VARCHAR(255) | NOT NULL, hash desde aplicación |
| rol | VARCHAR(10) | NOT NULL, CHECK ADMIN/EMPLEADO |
| activo | BOOLEAN | NOT NULL, default true |
| creado_en | TIMESTAMPTZ | NOT NULL, default now() |

**categorias** — agrupación de oferta.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| categoria_id | BIGINT | PK identity |
| nombre | VARCHAR(80) | NOT NULL, único sin distinguir mayúsculas |
| tipo | VARCHAR(20) | NOT NULL, CHECK PIZZA/BEBIDA/ACOMPANAMIENTO |
| activo | BOOLEAN | NOT NULL, default true |

**productos** — pizza, bebida u otro artículo.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| producto_id | BIGINT | PK identity |
| categoria_id | BIGINT | NOT NULL, FK categorías |
| nombre | VARCHAR(120) | NOT NULL |
| descripcion | TEXT | NOT NULL, default '' |
| imagen_url | TEXT | NULL; recurso público permitido |
| activo | BOOLEAN | NOT NULL, default true |
| destacado | BOOLEAN | NOT NULL, default false |
| creado_en | TIMESTAMPTZ | NOT NULL, default now() |

**ingredientes** — diccionario de ingredientes, datos semilla.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| ingrediente_id | BIGINT | PK identity |
| nombre | VARCHAR(80) | NOT NULL, único sin distinguir mayúsculas |

**productos_ingredientes** — relación N:M.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| producto_id | BIGINT | PK parcial, FK productos, ON DELETE CASCADE (solo si es posible borrar producto sin ventas) |
| ingrediente_id | BIGINT | PK parcial, FK ingredientes |

**variantes_producto** — tamaños, precios y porciones.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| variante_id | BIGINT | PK identity |
| producto_id | BIGINT | NOT NULL, FK productos |
| nombre | VARCHAR(60) | NOT NULL, único junto con producto_id |
| precio | NUMERIC(10,2) | NOT NULL, CHECK precio > 0 |
| porciones_min | SMALLINT | NULL, CHECK >0 |
| porciones_max | SMALLINT | NULL, CHECK >= porciones_min; ambos nulos o ambos informados |
| activo | BOOLEAN | NOT NULL, default true |

**pedidos** — cabecera de órdenes.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| pedido_id | BIGINT | PK identity |
| codigo | VARCHAR(16) | NOT NULL, UNIQUE; token visual de confirmación |
| cliente_nombre | VARCHAR(100) | NOT NULL |
| cliente_contacto | VARCHAR(60) | NULL; no se usa en IA |
| estado | VARCHAR(20) | NOT NULL, CHECK estado permitido |
| total | NUMERIC(12,2) | NOT NULL, CHECK total >=0 |
| creado_en | TIMESTAMPTZ | NOT NULL, default now() |
| actualizado_en | TIMESTAMPTZ | NOT NULL, default now(); backend actualiza |

**detalles_pedido** — líneas históricas.

| Campo | Tipo | Restricción / propósito |
|---|---|---|
| detalle_id | BIGINT | PK identity |
| pedido_id | BIGINT | NOT NULL, FK pedidos |
| variante_id | BIGINT | NOT NULL, FK variantes |
| nombre_producto_snapshot | VARCHAR(120) | NOT NULL; nombre al comprar |
| nombre_variante_snapshot | VARCHAR(60) | NOT NULL; tamaño al comprar |
| precio_unitario | NUMERIC(10,2) | NOT NULL, CHECK >0 |
| cantidad | SMALLINT | NOT NULL, CHECK 1–10 |
| subtotal | NUMERIC(12,2) | NOT NULL, CHECK = precio_unitario*cantidad |

**Índices y constraints clave:** `UNIQUE(lower(usuarios.correo))`, `UNIQUE(lower(categorias.nombre))`, `UNIQUE(lower(ingredientes.nombre))`, `UNIQUE(producto_id,nombre)` en variantes, índice `productos(categoria_id,activo)`, `variantes_producto(producto_id,activo)`, `pedidos(estado,creado_en)` y `detalles_pedido(pedido_id)`; claves foráneas explícitas. No hay borrado físico de productos/variantes en la API, solamente desactivación. La integridad del total del pedido se asegura con una **transacción en backend**, ya que un CHECK simple no puede sumar los detalles.

**Retención:** no existe plazo institucional confirmado (`PEND-05`). El MVP usará nombres ficticios en demostración, contacto opcional y una instrucción para eliminar datos de prueba tras evaluación. No declarar política legal o institucional inexistente.

## 12. TRD — arquitectura de seguridad

### 13.1 Amenazas y medidas proporcionales

| Amenaza | Control propuesto | Prueba |
|---|---|---|
| Usuario empleado altera catálogo | Middleware de rol ADMIN en backend | CP-07 |
| Contraseña expuesta | Hash bcrypt/Argon2 mediante biblioteca mantenida; nunca texto plano | Revisión + CP-06 |
| Inyección SQL | Consultas parametrizadas; validador de entrada | CP-14 |
| Alteración del total | Recalcular desde BD en una transacción | CP-04 y CP-05 |
| Prompt injection y datos inventados | Nunca otorgar a LLM acceso directo a BD; limitar candidatos y validar salida | CP-12 |
| Datos personales enviados a tercero | Prohibición de `cliente_nombre`, `cliente_contacto` y tokens en prompt | CP-13 |
| Uso excesivo de IA/API | Timeout, rate limit básico por IP/ruta y límite de respuesta | CP-12 |
| Sesión vencida | Token temporal y reautenticación; UI no conserva clave | CP-06 |

**Límites del prototipo:** sin certificación PCI ni cumplimiento operacional de restaurante comercial; no se manejan datos de tarjeta. El despliegue público exigiría revisión adicional de privacidad, abuso, copias de seguridad y monitoreo.

## 13. TRD — infraestructura y despliegue

### Entornos, entrega y flujo Git



- **Desarrollo:** `.env` local no versionado, PostgreSQL local, app y API con comandos documentados.
- **Demostración:** misma base y datos semilla, en portátil o servicio elegido con permisos y cuotas confirmadas.
- **Ramas:** `main` estable; `develop` integrada; `feature/HU-XX-descripcion`; PR pequeña y revisión de otro miembro antes de merge; la rama nunca contiene secretos.
- **Pipeline mínimo:** lint + pruebas backend + build frontend con cada PR cuando la infraestructura lo permita. Alternativa local documentada si no hay CI disponible.
- **Preparación de datos:** `esquema_postgresql.sql` luego `datos_demo.sql` en base vacía. Usuario ADMIN de demostración se crea con script/bootstrap de backend que aplica hash, jamás con contraseña en SQL público.
- **Costos:** servidor y DB locales = infraestructura de aula; proveedor LLM = costo/cuota por confirmar; no se presuponen créditos externos.

## 14. TRD — estándares de código y calidad

### Estándares de calidad



- Nombres coherentes en español para dominio/BD; rutas REST en minúsculas y guiones; funciones legibles.
- ESLint/Prettier frontend/backend o equivalente acordado el Sprint 1.
- Validaciones en middleware/backend y también feedback visual en frontend; backend conserva autoridad.
- Registros básicos de errores sin credenciales, tokens ni contactos.
- Cada PR debe incluir prueba de su cambio o evidencia manual reproducible. Toda funcionalidad **Debe** pasa revisión integral antes de Sprint 4.

## 15. TRD — verificación y validación

| CP | Flujo / requisito | Pasos y resultado esperado |
|---|---|---|
| CP-01 | F-01 / RF-CAT-01 | GET lista solo productos y variantes activos de semilla |
| CP-02 | F-02 / RF-CAT-02 | Detalle muestra ingredientes y tamaños; inactivo responde 404 |
| CP-03 | F-03 / RF-CAR-01 | Cambiar cantidad ajusta total preliminar; cero no permitido |
| CP-04 | F-04 / RF-PED-01 | Crear pedido válido; total BD = suma de detalles; estado pendiente |
| CP-05 | F-04 / RF-PED-01 | Intentar comprar variante inactiva o precio cambiado; no crea orden parcial |
| CP-06 | F-05 / RF-SEG-01 | Login correcto/incorrecto y expiración de token |
| CP-07 | F-05/F-06 / RF-SEG-02 | Empleado al POST producto recibe 403 |
| CP-08 | F-08 / RF-PED-03 | Probar secuencia válida y salto inválido; devuelve 409 |
| CP-09 | F-09/F-10 / RF-REC-01/02 | Presupuesto bajo y gustos: retorna solo opciones elegibles |
| CP-10 | F-10 / RF-REC-02 | Sin coincidencia: cero recomendaciones y mensaje explícito |
| CP-11 | F-10/F-11 / RF-REC-03 | Popularidad suma solo pedidos ENTREGADO; sin ventas usa destacados |
| CP-12 | F-10/F-12 / RF-REC-04 | Simular timeout/LLM con id inventado; se devuelve modo REGLAS |
| CP-13 | F-10 / RNF-08 | Inspeccionar payload al modelo: sin nombre/contacto/tokens |
| CP-14 | F-04/F-06 / RNF-04 | Cadenas maliciosas no se ejecutan como SQL, rechazo seguro |
| CP-15 | UI-01–07 / RNF-06 | Revisar viewport 360 px y 1280 px |
| CP-16 | Despliegue / RNF-10 | Otra persona sigue README y reproduce la demo |
| CP-17 | F-06 / RF-ADM-01 | Editar precio; carrito con precio anterior exige nueva confirmación |
| CP-18 | F-11 / RF-REP-01 | Top 5 devuelve datos ordenados o respuesta vacía, sin error |

**Definition of Done:** integrada en `develop`, revisada, sin errores bloqueantes conocidos, contrato y modelo actualizados, prueba del flujo, demostrable en Sprint Review. Los criterios de calidad y trazabilidad completa se consolidan con HU y Sprint en el plan Scrum.

## 16. Registro de pendientes y dependencias

### Decisiones de producto


| ID | Decisión por confirmar | Responsable / plazo máximo | Consecuencia |
|---|---|---|---|
| PEND-01 | 15 h semanales disponibles por estudiante desarrollador | PO titular + SM / día 1 Sprint 1 | Reestimar y recortar backlog si hay menos disponibilidad |
| PEND-02 | Clave, cuota y autorización docente para servicio generativo | PO apoyo + D07 / cierre Sprint 2 | Ejecutar asistente determinista si no se consigue |
| PEND-03 | Stack permitido e infraestructura de demostración | D05 + SM / día 2 Sprint 1 | Usar ejecución local si no existe hosting |
| PEND-04 | Identidad visual y 5–8 productos de prueba | PO apoyo / día 2 Sprint 1 | Utilizar productos ficticios sin marcas registradas |
| PEND-05 | Política de datos de contacto del pedido | PO titular / Sprint 1 | Mantener contacto opcional y datos sintéticos |
| PEND-06 | Si el docente exige IA generativa funcional para aprobar | PO titular / cierre Sprint 1 | Convertir RF-REC-04 en Debe y retirar RF-REP-01 u otro alcance equivalente |

**Aprobaciones propuestas (aún no otorgadas):** PO titular: alcance / prioridades; PO de apoyo: criterios funcionales; Scrum Master: viabilidad del sprint; docente: pertinencia académica.


### Decisiones técnicas


| ID | Cuestión | Dueño | Límite | Acción predeterminada |
|---|---|---|---|---|
| TD-01 | Versiones exactas de stack | D05 + D06 | S1, día 2 | Versiones compatibles del laboratorio |
| TD-02 | JWT y hashing librerías aprobadas | D06 | S2, día 1 | Elegir bibliotecas mantenidas de ecosistema Python |
| TD-03 | Proveedor de IA, acceso y costo | D07 + PO | Fin S2 | Modo REGLAS por defecto |
| TD-04 | Hosting o demo local | SM + D07 | S3, día 3 | Demo local reproducible |
| TD-05 | Reglas de porciones | PO apoyo | S1, día 3 | Campo nulo y no prometer porciones |

**Referencia técnica:** se complementa con `datos/esquema_postgresql.sql`, `datos/datos_demo.sql`, `diagramas/00_Diagramas_Mermaid.md` y `planificacion/03_Plan_Scrum_Backlog.md`.

## 17. Glosario

| Término | Definición |
|---|---|
| MVP | Producto mínimo viable del prototipo, aceptado al finalizar Sprint 4. |
| Catálogo | Conjunto de productos y variantes activos expuestos al cliente. |
| Variante | Tamaño o presentación de un producto, con precio propio. |
| Carrito | Selección temporal de variantes; no es una compra registrada. |
| Snapshot | Copia histórica del nombre, variante y precio al registrar un detalle. |
| API REST | Interfaz HTTP/JSON entre navegador y backend. |
| IA generativa / LLM | Proveedor externo opcional para interpretar/redactar texto sobre candidatos verificados. |
| Motor REGLAS | Recomendador obligatorio sin modelos externos; filtra y puntúa datos reales. |
| Product Backlog | Lista ordenada de resultados del producto, gestionada por PO1. |
| Sprint | Iteración Scrum de una semana con incremento demostrable. |
| DoD | Definition of Done: criterios comunes para declarar terminado un incremento. |
| BPMN | Notación de modelado de procesos de negocio. |
| MER/ERD | Modelo entidad-relación de la base de datos. |
| Transacción | Conjunto de operaciones que se confirma atómicamente o se revierte. |

## 18. Organización del equipo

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

## 19. Product Backlog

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

## 20. Cuatro sprints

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

## 21. Sprint Backlog detallado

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

## 22. Capacidad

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

## 23. Eventos Scrum

| Evento | Cuándo | Duración sugerida | Participantes y resultado |
|---|---|---|---|
| Planning | Día 1 | 50 min | Todo el Scrum Team; Sprint Goal, orden y tareas |
| Daily Scrum | Días 1–5 | 10 min/día | Desarrolladores, SM facilita si hace falta; impedimentos y ajustes |
| Refinamiento | Día 3 | 25 min | PO1/PO2 y desarrolladores; requisitos del siguiente sprint preparados |
| Sprint Review | Día 5 | 40 min | Equipo, PO1/PO2 y docente invitado; demo, aceptación y feedback |
| Retrospective | Día 5 | 25 min | Scrum Team; una mejora verificable por semana |

**Trabajo colaborativo:** tableros «Pendiente → En curso → En revisión → Terminado», revisión de PR y miniintegraciones diarias. No hay tareas consideradas terminadas solo por mostrar un mockup.

## 24. Definition of Ready/Done

**Ready orientativa:** historia con actor, resultado observable, criterios Dado/Cuando/Entonces, dependencia identificada, contrato API cuando aplica y datos mínimos; no se usa como puerta formal que impida aprendizaje.

**Done obligatoria:** criterios aprobados por PO1; pruebas relacionadas pasan; código validado por otro desarrollador; integrado en develop; no hay defectos bloqueantes; documentación/contrato/DDL actualizados; demostrable en entorno común; evidencias ubicadas por código CP y HU. Los wireframes no equivalen a HU terminada.

## 25. Riesgos y dependencias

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

## 27. Entregables

| Sprint | Entregables obligatorios | Verificación / aceptación |
|---|---|---|
| S1 | Repositorio, DDL, seed, ER, arquitectura, API catálogo, UI-01/02 | CP-01/02 y demo cliente→frontend→backend→BD |
| S2 | Carrito, POST pedido transaccional, login y roles, prueba de transacción | CP-03–07, flujo completo y sin pedido parcial |
| S3 | Editor admin, tablero pedidos, motor REGLAS, ranking backend, chat UI | CP-08–11/17, demo operación/recomendación |
| S4 | MVP integrado, README, evidencia pruebas, SRS/PRD/TRD, guía y retro final | CP-01–17 aplicables y demo en otro entorno |

**Complementarios:** panel top 5 (HU-10), integración de IA generativa (HU-11), mejoras visuales adicionales, infraestructura pública. El cierre no depende de ellos si PO1 mantiene la prioridad Debería.

## 28. Auditoría de coherencia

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


## Anexos y archivos complementarios

- `01_PRD_PizzaSmart.md`: visión, RF, RNF, pantallas y reglas.
- `02_TRD_PizzaSmart.md`: arquitectura, endpoints, diccionario, seguridad y casos CP.
- `03_Plan_Scrum_Backlog.md`: 11 historias completas, 56 tareas, cargas y auditoría.
- `04_Historias_y_Tareas.md`: documento exclusivamente de historias y tareas.
- `00_Diagramas_Mermaid.md`: 12 flujos y diagramas de sistemas y BD.
- `esquema_postgresql.sql`, `datos_demo.sql`, `consultas_verificacion.sql`: modelo físico, semillas y pruebas SQL.

**Aclaración:** los plazos reales, proveedores y credenciales no están confirmados; los valores propuestos están identificados como hipótesis y no como decisiones institucionales.
