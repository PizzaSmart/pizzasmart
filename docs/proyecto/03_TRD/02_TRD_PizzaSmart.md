# TRD — Arquitectura técnica y diseño de PizzaSmart

**Identificador:** TRD-PS-001 · **Versión:** 1.0 · **Fecha:** 27/10/2026 · **Estado:** diseño propuesto  
**Alcance técnico:** prototipo web monolítico modular y base de datos PostgreSQL. Los diagramas editables se entregan en `../diagramas/`.

## 9. Arquitectura empresarial y del sistema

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

## 10. Interfaces y contratos de comunicación

### 10.1 Inventario

Pantallas: UI-01 catálogo, UI-02 detalle, UI-03 carrito/confirmación, UI-04 asistente, UI-05 inicio de sesión, UI-06 catálogo administrativo, UI-07 tablero de pedidos; UI-08 ranking opcional. No se requiere hardware especializado.

**Comunicación:** JSON sobre HTTP local y HTTPS cuando esté expuesto; API con rutas `/api/v1`; errores estandarizados `{ "codigo": "...", "mensaje": "..." }`. Los recursos protegidos usan encabezado `Authorization: Bearer <token>`, expedido con expiración corta y almacenado en memoria del navegador (no localStorage). Las credenciales y la clave del proveedor de IA existen exclusivamente en el backend.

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

## 11. Modelo de datos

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

## 12. Flujos, secuencias y manejo de errores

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

## 13. Seguridad, calidad e infraestructura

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

### 13.2 Entornos, entrega y flujo Git

- **Desarrollo:** `.env` local no versionado, PostgreSQL local, app y API con comandos documentados.
- **Demostración:** misma base y datos semilla, en portátil o servicio elegido con permisos y cuotas confirmadas.
- **Ramas:** `main` estable; `develop` integrada; `feature/HU-XX-descripcion`; PR pequeña y revisión de otro miembro antes de merge; la rama nunca contiene secretos.
- **Pipeline mínimo:** lint + pruebas backend + build frontend con cada PR cuando la infraestructura lo permita. Alternativa local documentada si no hay CI disponible.
- **Preparación de datos:** `esquema_postgresql.sql` luego `datos_demo.sql` en base vacía. Usuario ADMIN de demostración se crea con script/bootstrap de backend que aplica hash, jamás con contraseña en SQL público.
- **Costos:** servidor y DB locales = infraestructura de aula; proveedor LLM = costo/cuota por confirmar; no se presuponen créditos externos.

### 13.3 Estándares de calidad

- Nombres coherentes en español para dominio/BD; rutas REST en minúsculas y guiones; funciones legibles.
- ESLint/Prettier frontend/backend o equivalente acordado el Sprint 1.
- Validaciones en middleware/backend y también feedback visual en frontend; backend conserva autoridad.
- Registros básicos de errores sin credenciales, tokens ni contactos.
- Cada PR debe incluir prueba de su cambio o evidencia manual reproducible. Toda funcionalidad **Debe** pasa revisión integral antes de Sprint 4.

## 14. Plan de verificación y casos de prueba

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

## 15. Registro de decisiones técnicas pendientes

| ID | Cuestión | Dueño | Límite | Acción predeterminada |
|---|---|---|---|---|
| TD-01 | Versiones exactas de stack | D05 + D06 | S1, día 2 | Versiones compatibles del laboratorio |
| TD-02 | JWT y hashing librerías aprobadas | D06 | S2, día 1 | Elegir bibliotecas mantenidas de ecosistema Python |
| TD-03 | Proveedor de IA, acceso y costo | D07 + PO | Fin S2 | Modo REGLAS por defecto |
| TD-04 | Hosting o demo local | SM + D07 | S3, día 3 | Demo local reproducible |
| TD-05 | Reglas de porciones | PO apoyo | S1, día 3 | Campo nulo y no prometer porciones |

**Referencia técnica:** se complementa con `datos/esquema_postgresql.sql`, `datos/datos_demo.sql`, `diagramas/00_Diagramas_Mermaid.md` y `planificacion/03_Plan_Scrum_Backlog.md`.
