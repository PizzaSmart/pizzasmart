# PRD — PizzaSmart: catálogo, pedidos y recomendaciones inteligentes

**Identificador:** PRD-PS-001 · **Versión:** 1.0 · **Fecha:** 27/10/2026 · **Estado:** propuesta académica, pendiente de aprobación de los Product Owners  
**Proyecto:** Arquitecturas Empresariales, cuarto semestre de Ingeniería de Sistemas  
**Duración y equipo:** 4 semanas, 4 sprints semanales, 10 estudiantes (2 PO, 1 SM y 7 desarrolladores)  
**Referente de requisitos:** estructura orientada a ISO/IEC/IEEE 29148:2018, ajustada a prototipo académico.

## 1. Propósito y contexto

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

## 2. Alcance y diagnóstico de viabilidad

**Incluido (Debe):** catálogo por categorías, detalle e ingredientes, variantes y precios, carrito local, confirmación de pedido sin pago, inicio de sesión de personal, listado/estados de pedidos, alta/edición/desactivación de productos, chatbot guiado con criterios de recomendación, consulta de popularidad, base de datos relacional y pruebas básicas. Las categorías e ingredientes se precargan; no se exige una pantalla para administrarlos.

**Debería:** panel visual de los más vendidos, explicación conversacional generada con API externa si existen credenciales y cuota, mejoras avanzadas de accesibilidad.

**Podría:** filtros combinados, promociones simples configuradas manualmente, historial de conversaciones durante la sesión.

**No en esta versión:** pagos, facturación fiscal, inventario, domicilios/geolocalización, notificaciones por WhatsApp/correo, cuentas de clientes, puntos de fidelidad, recomendaciones entrenadas desde cero, panel multinacional, analítica predictiva y gestión compleja de descuentos.

**Actualización de alcance (Sprint 4):** durante la construcción se implementaron, como **funciones adicionales documentadas**, cuentas de cliente (rol CLIENTE), mis pedidos/seguimiento, domicilio con zonas y tarifa, métodos de pago informativos (sin pasarela), cupones, chat con IA generativa y estadísticas de administración. No modifican los criterios de aceptación originales; el detalle está en `09_Anexos/09_Funciones_Adicionales.md` (Anexo A).

**Dictamen preliminar:** **viable con ajustes**, condicionado a disponibilidad semanal y a la simplificación de IA. Se propone 15 horas semanales por cada uno de los 7 desarrolladores y un máximo de 10 horas efectivas por persona para tareas planificadas, reservando el resto para reuniones, integración, documentación y contingencias. El equipo puede probar recomendaciones deterministas incluso si el proveedor externo de IA falla. Si la evaluación exige obligatoriamente una API generativa, su disponibilidad y costo deberán resolverse antes del Sprint 3.

## 3. Actores y escenarios de uso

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

## 4. Requisitos funcionales y criterios de aceptación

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

## 5. Requisitos no funcionales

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

## 6. Reglas de negocio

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

## 7. Pantallas y prototipos de diseño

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

## 8. Supuestos, dependencias y decisiones pendientes

| ID | Decisión por confirmar | Responsable / plazo máximo | Consecuencia |
|---|---|---|---|
| PEND-01 | 15 h semanales disponibles por estudiante desarrollador | PO titular + SM / día 1 Sprint 1 | Reestimar y recortar backlog si hay menos disponibilidad |
| PEND-02 | Clave, cuota y autorización docente para servicio generativo | PO apoyo + D07 / cierre Sprint 2 | Ejecutar asistente determinista si no se consigue |
| PEND-03 | Stack permitido e infraestructura de demostración | D05 + SM / día 2 Sprint 1 | Usar ejecución local si no existe hosting |
| PEND-04 | Identidad visual y 5–8 productos de prueba | PO apoyo / día 2 Sprint 1 | Utilizar productos ficticios sin marcas registradas |
| PEND-05 | Política de datos de contacto del pedido | PO titular / Sprint 1 | Mantener contacto opcional y datos sintéticos |
| PEND-06 | Si el docente exige IA generativa funcional para aprobar | PO titular / cierre Sprint 1 | Convertir RF-REC-04 en Debe y retirar RF-REP-01 u otro alcance equivalente |

**Aprobaciones propuestas (aún no otorgadas):** PO titular: alcance / prioridades; PO de apoyo: criterios funcionales; Scrum Master: viabilidad del sprint; docente: pertinencia académica.
