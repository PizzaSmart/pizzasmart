# PizzaSmart — Documentación de Diseño

## 1. Descripción

Esta carpeta centraliza los entregables de diseño de interfaz y experiencia de usuario (UI/UX) de PizzaSmart. Incluye fundamentos visuales, flujos del cliente, diseños de operación del empleado, documentación administrativa y referencias de mockups.

Los documentos se organizan por área funcional y conservan el código de la tarea del proyecto para facilitar su trazabilidad con el tablero.

## 2. Estructura

```text
diseno/
├── 01_Fundamentos_y_sistema_visual/
│   └── T1-03_Tipografia_colores_y_componentes.pdf
├── 02_Experiencia_cliente/
│   ├── T1-01_Flujo_catalogo_y_categorias.pdf
│   ├── T1-02_Detalle_de_pizza.pdf
│   ├── T2-01_Flujo_del_carrito.pdf
│   ├── T2-02_Estados_responsivos_y_validaciones.pdf
│   ├── T2-03_Acceso_y_recuperacion_de_contrasena.pdf
│   ├── T2-04_Confirmacion_y_pago.pdf
│   ├── T3-01_Flujo_conversacional_chatbot.pdf
│   ├── T3-02_Tarjetas_de_recomendacion.pdf
│   ├── T4-01_Chatbot_y_accesibilidad.pdf
│   └── T4-02_Guia_visual_cliente.pdf
├── 03_Operacion_empleado/
│   └── T3-04_Tablero_y_detalle_de_pedidos.pdf
├── 04_Administracion/
│   ├── T1-04_Login_y_panel_administrativo.pdf
│   ├── T3-03_Gestion_de_productos_y_variantes.pdf
│   ├── T4-03_Evaluacion_del_panel_administrativo.pdf
│   └── T4-04_Componentes_y_documentacion_de_pantallas.pdf
├── 05_Mockups_Figma/
│   ├── mockup_version-1.md
│   ├── mockup_version_2.md
│   ├── mockup_version_3.md
│   └── mockup_version_4.md
└── README.md
```

## 3. Contenido de las carpetas

### `01_Fundamentos_y_sistema_visual`

Contiene las definiciones de tipografía, colores y componentes visuales que sirven como base de consistencia para las interfaces de PizzaSmart.

### `02_Experiencia_cliente`

Agrupa los flujos y diseños que describen la interacción del cliente con el catálogo, el detalle de las pizzas, el carrito, el acceso, la confirmación del pedido y el asistente de recomendaciones. También incluye la guía visual de uso del cliente.

### `03_Operacion_empleado`

Contiene la documentación de las interfaces destinadas al personal que consulta y gestiona pedidos, incluido el tablero y el detalle de pedidos.

### `04_Administracion`

Reúne los diseños de acceso al panel administrativo, gestión de productos y variantes, evaluación de usabilidad y documentación de componentes y pantallas administrativas.

### `05_Mockups_Figma`

Conserva los archivos Markdown de referencia de las distintas versiones del mockup utilizadas durante el diseño del proyecto. Estos archivos permiten identificar la evolución de las propuestas visuales.

## 4. Nomenclatura de los entregables

Los documentos mantienen el código de la tarea y un nombre descriptivo. Por ejemplo:

`T2-01_Flujo_del_carrito.pdf`

- `T2`: identifica el sprint.
- `01`: identifica el número de tarea dentro de la planificación.
- `Flujo_del_carrito`: describe el contenido del entregable.

Se deben conservar los códigos y nombres acordados para facilitar la búsqueda y la relación con el tablero del proyecto.

## 5. Actualización y control de versiones

El repositorio utiliza `develop` como rama de integración del equipo y `main` como rama principal.

- Los cambios de documentación se preparan en ramas de trabajo basadas en `develop`.
- Cada entrega se publica mediante un Pull Request dirigido a `develop`.
- Los documentos corregidos sustituyen a las versiones anteriores cuando la revisión confirma que son los entregables vigentes.
- Antes de eliminar o mover un archivo, se debe comprobar que no se pierda información.
- La integración de `develop` en `main` se realiza posteriormente mediante el flujo de revisión del proyecto.

## 6. Responsabilidad y trazabilidad

Los responsables de cada entregable se consultan en las tareas correspondientes del tablero de PizzaSmart. Los códigos de tarea incluidos en los nombres de los archivos permiten relacionar la documentación con esas actividades.

Las actualizaciones de esta carpeta deben quedar registradas en el historial de GitHub.

## 7. Criterios para mantener la carpeta

- Guardar cada documento en la categoría funcional correspondiente.
- Mantener los nombres y códigos de tarea.
- Comprobar que los PDF se abran correctamente.
- Actualizar este README cuando cambie la estructura de carpetas o el inventario de documentos.

---

**Proyecto:** PizzaSmart  
**Área:** Diseño UI/UX  
**Repositorio:** `PizzaSmart/pizzasmart`  
**Ruta:** `diseno/`
