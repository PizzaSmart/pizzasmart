# PizzaSmart — Diagramas y flujos integrales del MVP

**Versión:** 1.0 · **Cobertura:** procesos de negocio, contexto, componentes, casos de uso funcionales, secuencias, estados, base de datos y despliegue.  
Los bloques `mermaid` son **editables** y pueden previsualizarse en GitHub compatible, Mermaid Live o editores con soporte Mermaid. Las imágenes PNG se incluyen como visualización adicional del diseño principal.

## D-01. Diagrama de contexto de negocio

```mermaid
flowchart LR
    C["Cliente"] -->|"consulta y compra"| P["PizzaSmart"]
    A["Administrador"] -->|"gestiona productos y revisa ventas"| P
    E["Empleado"] -->|"atiende pedidos"| P
    P -->|"sugerencias"| C
    P -->|"órdenes"| E
    P -->|"estadísticas"| A
    P -.->|"texto sin datos personales - opcional"| L["Proveedor LLM"]
    L -.->|"redacción controlada"| P
```

## D-02. Flujo de negocio extremo a extremo (notación simplificada, no BPMN 2.0 formal)

```mermaid
flowchart TD
    A(["Inicio: cliente entra a la pizzería web"]) --> B["Consultar catálogo"]
    B --> C{"¿Tiene una elección?"}
    C -- "No" --> D["Solicitar ayuda al asistente"]
    D --> E["Preguntar preferencias y presupuesto"]
    E --> F["Recomendar opciones activas"]
    F --> G["Elegir producto/tamaño"]
    C -- "Sí" --> G
    G --> H["Agregar al carrito"]
    H --> I{"¿Confirmar pedido?"}
    I -- "No" --> B
    I -- "Sí" --> J["Validar carrito y precio servidor"]
    J --> K{"¿Datos vigentes?"}
    K -- "No" --> L["Actualizar precio y pedir nueva confirmación"]
    L --> H
    K -- "Sí" --> M["Registrar pedido pendiente"]
    M --> N["Empleado prepara pedido"]
    N --> O["Marcar LISTO"]
    O --> Q["Marcar ENTREGADO"]
    Q --> R["Actualizar ranking de ventas"]
    R --> S(["Fin"])
```

## D-03. Diagrama de componentes

```mermaid
flowchart TB
    subgraph CLIENTES["Navegador web"]
      UI["React: catálogo, carrito, chat, panel"]
    end
    subgraph SERVIDOR["API Python / FastAPI"]
      ROUTES["Rutas + autenticación + validadores"]
      PRODUCTOS["Servicio catálogo"]
      PEDIDOS["Servicio pedidos + transacciones"]
      RECOM["Motor recomendaciones + ranking"]
      ADMIN["Servicio gestión interna"]
    end
    DB[("PostgreSQL")]
    LLM["Servicio LLM (opcional)"]
    UI -->|"HTTP JSON"| ROUTES
    ROUTES --> PRODUCTOS
    ROUTES --> PEDIDOS
    ROUTES --> RECOM
    ROUTES --> ADMIN
    PRODUCTOS --> DB
    PEDIDOS --> DB
    RECOM --> DB
    ADMIN --> DB
    RECOM -.->|"contexto validado sin PII"| LLM
```

## F-01. Consultar catálogo (cliente)

**Precondición:** hay categorías y productos semilla. **Postcondición:** solo productos y variantes activos, sin escrituras de BD.

```mermaid
flowchart TD
    A(["Abrir catálogo"]) --> B["GET /categorias + GET /productos"]
    B --> C{"¿Respuesta 200?"}
    C -- No --> D["Mostrar error y opción de reintentar"]
    C -- Sí --> E{"¿Hay productos activos?"}
    E -- No --> F["Mostrar estado vacío"]
    E -- Sí --> G["Mostrar tarjetas de producto"]
    G --> H["Cliente selecciona categoría"]
    H --> I["Filtrar y mostrar activos"]
```

## F-02. Consultar detalle y variante

**Precondición:** producto visible o id de enlace. **Postcondición:** precio, ingredientes y tamaños obtenidos de BD.

```mermaid
flowchart TD
    A["Seleccionar producto"] --> B["GET /productos/{id}"]
    B --> C{"¿Existe y está activo?"}
    C -- No --> D["Avisar que no está disponible"]
    C -- Sí --> E["Mostrar ingredientes y variantes activas"]
    E --> F{"¿Tiene variante activa?"}
    F -- No --> G["Deshabilitar comprar"]
    F -- Sí --> H["Seleccionar tamaño y precio"]
```

## F-03. Carrito temporal

**Precondición:** variante activa y seleccionada. **Postcondición:** contenido en memoria/local del navegador, no en BD.

```mermaid
flowchart TD
    A["Añadir variante"] --> B{"¿Cantidad entre 1 y 10?"}
    B -- No --> C["Mostrar validación"]
    B -- Sí --> D["Insertar o sumar ítem"]
    D --> E["Recalcular total preliminar"]
    E --> F{"¿Cliente modifica?"}
    F -- "Cambiar cantidad" --> B
    F -- "Quitar" --> G["Quitar línea y recalcular"]
    F -- "Confirmar" --> H["Ir a F-04"]
```

## F-04. Registrar pedido — diagrama de secuencia

**Precondición:** carrito con líneas y nombre cliente. **Postcondición:** INSERT atómico de pedido y sus detalles; los importes son snapshots.

```mermaid
sequenceDiagram
    actor C as Cliente
    participant W as Frontend
    participant API as API pedidos
    participant DB as PostgreSQL
    C->>W: Confirmar carrito y nombre
    W->>API: POST /pedidos (ids, cantidades, precio_visto por línea)
    API->>API: Validar cantidades y nombre
    API->>DB: BEGIN + consultar variantes y productos activos
    DB-->>API: Precios vigentes
    alt Variante no válida o precio modificado
      API->>DB: ROLLBACK
      API-->>W: 409 cambio o 422 validación
      W-->>C: Corregir y reconfirmar
    else Carrito válido
      API->>API: Recalcular subtotales y total
      API->>DB: INSERT pedidos + detalles
      DB-->>API: IDs persistidos
      API->>DB: COMMIT
      API-->>W: 201 código, total, PENDIENTE
      W-->>C: Mostrar confirmación
    end
```

## F-05. Iniciar sesión y autorizar

**Precondición:** usuario interno activo creado por bootstrap. **Postcondición:** token temporal en navegador, sin persistir contraseñas.

```mermaid
flowchart TD
    A["Ingresar correo y clave"] --> B["POST /auth/login"]
    B --> C{"¿Credenciales correctas y usuario activo?"}
    C -- No --> D["401; no iniciar sesión"]
    C -- Sí --> E["Emitir token corto con rol"]
    E --> F["Abrir panel interno"]
    F --> G{"¿Acción permitida para rol?"}
    G -- No --> H["403; rechazar en backend"]
    G -- Sí --> I["Procesar operación"]
```

## F-06. Administrar catálogo

**Precondición:** ADMIN autenticado. **Postcondición:** producto, variantes e ingredientes asociados actualizados; histórico conservado.

```mermaid
flowchart TD
    A["ADMIN abre editor"] --> B{"¿Crear, editar o desactivar?"}
    B -- Crear --> C["Capturar producto, categoría y variantes"]
    B -- Editar --> D["Cargar y editar datos"]
    B -- Desactivar --> E["PATCH activo=false"]
    C --> F["Validar nombre, categoría, precio > 0"]
    D --> F
    F --> G{"¿Datos válidos y rol ADMIN?"}
    G -- No --> H["400/403; mostrar errores"]
    G -- Sí --> I["Guardar transacción producto/variantes"]
    E --> J["Desactivar sin borrar ventas históricas"]
    I --> K["Refrescar catálogo"]
    J --> K
```

## F-07. Consultar pedidos

**Precondición:** ADMIN o EMPLEADO autenticado. **Postcondición:** solo lectura; pedidos filtrados por estado.

```mermaid
flowchart TD
    A["Abrir tablero"] --> B["GET /admin/pedidos"]
    B --> C{"¿Autorizado?"}
    C -- No --> D["401/403"]
    C -- Sí --> E["Mostrar lista y detalles"]
    E --> F["Filtrar por estado"]
    F --> G["Refrescar resultados"]
```

## F-08. Cambiar estado de pedido

**Precondición:** pedido existe y usuario autorizado. **Postcondición:** cambio permitido o rechazo sin modificación.

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE
    PENDIENTE --> EN_PREPARACION: Preparar
    PENDIENTE --> CANCELADO: Cancelar
    EN_PREPARACION --> LISTO: Terminar
    LISTO --> ENTREGADO: Entregar
    ENTREGADO --> [*]
    CANCELADO --> [*]
```

```mermaid
sequenceDiagram
    actor E as Empleado
    participant UI as Tablero
    participant API as API
    participant DB as PostgreSQL
    E->>UI: Cambiar estado
    UI->>API: PATCH /admin/pedidos/{id}/estado
    API->>DB: Consultar estado actual
    alt Transición permitida
      API->>DB: UPDATE condicional por estado anterior
      API-->>UI: 200 estado nuevo
    else Prohibida o estado cambiado por otro usuario
      API-->>UI: 409 TRANSICION_INVALIDA
    end
    UI-->>E: Mostrar estado o error
```

## F-09. Capturar preferencias en asistente

**Precondición:** cliente en UI-04. **Postcondición:** criterios validados, no se guarda conversación en BD.

```mermaid
flowchart TD
    A["Cliente solicita recomendación"] --> B["Preguntar gustos/ingredientes"]
    B --> C["Preguntar presupuesto máximo"]
    C --> D["Preguntar número de personas"]
    D --> E{"¿Datos válidos?"}
    E -- No --> F["Solicitar corrección"]
    F --> B
    E -- Sí --> G["POST /asistente/recomendar"]
```

## F-10. Recomendar pizzas con validación y fallback

**Precondición:** criterios recibidos por backend. **Postcondición:** máximo tres variantes activas y verificadas, o respuesta sin coincidencias. No crea pedidos.

```mermaid
flowchart TD
    A["API recibe gustos, presupuesto y personas"] --> B["Validar y consultar catálogo activo"]
    B --> C["Filtrar por precio e ingredientes"]
    C --> D{"¿Hay coincidencias?"}
    D -- No --> E["Respuesta sin coincidencias, ajustar filtros"]
    D -- Sí --> F["Ordenar por coincidencia, porciones y ventas entregadas"]
    F --> G["Seleccionar hasta 3 variantes válidas"]
    G --> H{"¿LLM configurado?"}
    H -- No --> I["Explicación determinista REGLAS"]
    H -- Sí --> J["LLM redacta usando solo candidatos"]
    J --> K{"¿Salida verificable y dentro de tiempo?"}
    K -- No --> I
    K -- Sí --> L["Explicación LLM_ASISTIDO"]
    I --> M["Enviar opciones y precios desde BD"]
    L --> M
```

## F-11. Calcular populares y reporte

**Precondición:** datos de pedidos existentes. **Postcondición:** lista por suma de cantidades entregadas; sin materializar nueva tabla.

```mermaid
flowchart TD
    A["Solicitar top ventas"] --> B["JOIN pedidos + detalles + variantes + productos"]
    B --> C["Filtrar pedidos.estado = ENTREGADO"]
    C --> D["Agrupar producto y SUM(cantidad)"]
    D --> E{"¿Hay ventas entregadas?"}
    E -- No --> F["Para asistente: destacados; para reporte: sin datos"]
    E -- Sí --> G["Ordenar por unidades DESC"]
    G --> H["Mostrar ranking de productos"]
```

## F-12. Salida y recuperación de fallos

**Precondición:** sesión activa u operación en curso. **Postcondición:** cliente no se bloquea ante IA caída y personal puede cerrar sesión.

```mermaid
flowchart TD
    A{"¿Qué evento ocurre?"}
    A -- "Cerrar sesión" --> B["Eliminar token de memoria"]
    B --> C["Redirigir a acceso"]
    A -- "IA agotó tiempo" --> D["Activar respuesta motor REGLAS"]
    D --> E["Mostrar recomendaciones validadas"]
    A -- "Red interrumpida" --> F["Mostrar error y permitir reintento manual"]
    F --> G["No duplicar pedido automáticamente"]
```

## D-04. Diagrama entidad-relación lógico completo

```mermaid
erDiagram
    USUARIOS {
        bigint usuario_id PK
        varchar nombre
        varchar correo UK
        varchar clave_hash
        varchar rol
        boolean activo
        timestamptz creado_en
    }
    CATEGORIAS {
        bigint categoria_id PK
        varchar nombre UK
        varchar tipo
        boolean activo
    }
    PRODUCTOS {
        bigint producto_id PK
        bigint categoria_id FK
        varchar nombre
        text descripcion
        text imagen_url
        boolean activo
        boolean destacado
        timestamptz creado_en
    }
    INGREDIENTES {
        bigint ingrediente_id PK
        varchar nombre UK
    }
    PRODUCTOS_INGREDIENTES {
        bigint producto_id PK,FK
        bigint ingrediente_id PK,FK
    }
    VARIANTES_PRODUCTO {
        bigint variante_id PK
        bigint producto_id FK
        varchar nombre
        numeric precio
        smallint porciones_min
        smallint porciones_max
        boolean activo
    }
    PEDIDOS {
        bigint pedido_id PK
        varchar codigo UK
        varchar cliente_nombre
        varchar cliente_contacto
        varchar estado
        numeric total
        timestamptz creado_en
        timestamptz actualizado_en
    }
    DETALLES_PEDIDO {
        bigint detalle_id PK
        bigint pedido_id FK
        bigint variante_id FK
        varchar nombre_producto_snapshot
        varchar nombre_variante_snapshot
        numeric precio_unitario
        smallint cantidad
        numeric subtotal
    }
    CATEGORIAS ||--o{ PRODUCTOS : agrupa
    PRODUCTOS ||--o{ VARIANTES_PRODUCTO : ofrece
    PRODUCTOS ||--o{ PRODUCTOS_INGREDIENTES : contiene
    INGREDIENTES ||--o{ PRODUCTOS_INGREDIENTES : participa
    PEDIDOS ||--|{ DETALLES_PEDIDO : contiene
    VARIANTES_PRODUCTO ||--o{ DETALLES_PEDIDO : vendida_en
```

**Nota de integridad:** la relación entre USUARIOS y PEDIDOS no es obligatoria; solo el personal gestiona el tablero. La venta no se asigna al empleado por requerimiento, para no crear un registro innecesario. Las variantes no se borran desde UI y los detalles históricos conservan snapshots.

## D-05. Diagrama conceptual abreviado de base de datos

```mermaid
flowchart LR
    C["Categoría"] -->|"1 a N"| P["Producto"]
    P -->|"1 a N"| V["Variante: tamaño + precio"]
    P <-->|"N a M"| I["Ingrediente"]
    V -->|"1 a N"| D["Detalle de pedido"]
    D -->|"N a 1"| O["Pedido"]
    U["Usuario interno"] -.->|"administra; sin FK directa"| P
```

## D-06. Despliegue propuesto

```mermaid
flowchart TB
    N["Navegador del cliente o personal"] -->|"HTTP local / HTTPS remoto"| A["Servidor backend FastAPI"]
    A -->|"Conexión BD"| B[("PostgreSQL")]
    A -.->|"HTTPS opcional"| C["API LLM"]
    A -->|"sirve API"| N
    F["Frontend React (servidor dev o hosting estático)"] --> N
```

## D-07. Mapa de trazabilidad procesos → componentes → datos

| Proceso | Flujo | Módulo backend | Tablas |
|---|---|---|---|
| PB-01 Mantener oferta | F-06 | `productosService` | productos, variantes_producto, productos_ingredientes |
| PB-02 Mostrar catálogo | F-01/F-02 | `catalogoService` | categorias, productos, variantes_producto, ingredientes |
| PB-03 Asesorar elección | F-09/F-10 | `recomendacionesService` | productos, variantes_producto, ingredientes, pedidos, detalles_pedido |
| PB-04 Capturar pedido | F-03/F-04 | `pedidosService` | pedidos, detalles_pedido, variantes_producto |
| PB-05 Atender pedido | F-07/F-08 | `pedidosService` | pedidos, detalles_pedido |
| PB-06 Analizar resultados | F-11 | `estadisticasService` | pedidos, detalles_pedido, variantes_producto, productos |
| Seguridad transversal | F-05/F-12 | `authMiddleware` | usuarios |

## Reglas visualizadas e interpretación

- Las flechas continuas significan procesamiento obligatorio del MVP; las discontinuas son integraciones opcionales o relaciones de gestión sin FK.
- El **motor determinista** siempre valida las alternativas; la IA externa nunca modifica el pedido, los precios ni la BD.
- Los estados terminales entregado y cancelado no regresan a pendiente.
- Los reportes solo computan ventas `ENTREGADO`; un pedido creado pero no entregado no aumenta el ranking.
- El diagrama de flujo de negocio D-02 representa un proceso simplificado; el equipo puede transformarlo a BPMN 2.0 formal en la entrega docente cuando se exija esa notación.
