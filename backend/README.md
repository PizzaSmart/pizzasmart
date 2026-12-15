# backend

API REST de PizzaSmart con **FastAPI** (Python 3.11+). Todas las rutas cuelgan de `/api/v1`.

## Instalar y arrancar

Desde la carpeta `backend`:

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux / macOS
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env        # en Windows: copy .env.example .env
# Edita .env: pon DATABASE_URL y un JWT_SECRET de 32+ caracteres
python -m scripts.inicializar_bd          # esquema + cuentas demo (cliente/empleado/admin) + datos del mockup V4
uvicorn app.main:app --reload
```

- API: http://localhost:8000/api/v1/salud
- Documentación interactiva: http://localhost:8000/docs
- Instalación completa (base de datos, API y frontend): [docs/INSTALACION.md](../docs/INSTALACION.md)

## Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/v1/salud` | Comprueba que la API está arriba |
| GET | `/api/v1/categorias` | Categorías activas (T1-10) |
| GET | `/api/v1/categorias/{id}/productos` | Productos activos de una categoría; `[]` si no tiene; 404 si la categoría no existe o está inactiva (T1-10) |
| GET | `/api/v1/productos` | Todos los productos activos de categorías activas (T1-10) |
| POST | `/api/v1/auth/login` | Correo y contraseña → token JWT (T2-12/13) |
| POST | `/api/v1/auth/registro` | Crea cuenta de CLIENTE y abre sesión |
| GET | `/api/v1/auth/me` | Sesión actual (requiere token) |
| POST | `/api/v1/pedidos/cotizacion` | Calcula subtotal, descuento, envío y total en el servidor |
| POST | `/api/v1/pedidos` | Confirma el pedido (solo CLIENTE); guardado atómico (T2-11) |
| GET | `/api/v1/pedidos/mis` · `/pedidos/{id}` | Pedidos y comprobante |
| GET | `/api/v1/pedidos` | Tablero del personal (EMPLEADO/ADMIN): filtros `estado`, `desde`, `hasta`, `limite` (T3-11) |
| PATCH | `/api/v1/pedidos/{id}/estado` | Avanza PENDIENTE → EN_PREPARACION → ENTREGADO; 409 si salta o retrocede (T3-11, T3-12). Contrato: [api_sprint3.md](../docs/contratos/api_sprint3.md) |
| POST | `/api/v1/recomendaciones` | Asistente (público): hasta 3 pizzas según `gustos`, `evitar`, `presupuesto` y `personas`, con precio real y motivo; `tipo` RECOMENDACIONES, SIN_COINCIDENCIAS (con `alternativas`), PRESUPUESTO_INSUFICIENTE o GRUPO_GRANDE. Sin IA externa (T3-13, T3-14). Contrato: [api_recomendaciones.md](../docs/contratos/api_recomendaciones.md) |
| GET | `/api/v1/recomendaciones/mas-vendidas` | Ranking por unidades de pedidos ENTREGADO (empate: menor precio); sin ventas entregadas responde DESTACADAS sin afirmar popularidad. `limite` 1–10 (T3-14) |
| GET | `/api/v1/productos/{id}` | Detalle de un producto activo con categoría, variantes (`precio_total` = base + adicional) e ingredientes. 404 si no existe, está inactivo o su categoría está inactiva |
| GET | `/api/v1/admin/productos` | **ADMIN** · Todos los productos (también inactivos) con variantes, ingredientes y `tiene_pedidos`; filtros `categoria_id`, `activo` (T3-09) |
| GET | `/api/v1/admin/productos/{id}` | **ADMIN** · Un producto con todas sus variantes (T3-09) |
| POST | `/api/v1/admin/productos` | **ADMIN** · Crea producto + variantes (mín. 1) + ingredientes en una transacción; precio final de cada variante > 0 (T3-09) |
| PATCH | `/api/v1/admin/productos/{id}` | **ADMIN** · Cambia solo los campos enviados: precio, nombre, categoría, imagen, `activo`, `disponible`, `ingredientes` (T3-09) |
| PUT | `/api/v1/admin/productos/{id}` | **ADMIN** · «Guardar cambios» del formulario: producto + lista final de variantes (con `id` se actualiza, sin `id` se crea, la que falte se borra) + lista final de ingredientes, todo en UNA transacción; si algo falla no cambia nada (T3-10) |
| DELETE | `/api/v1/admin/productos/{id}` | **ADMIN** · 204 si nunca se pidió; 409 si tiene pedidos (se desactiva con `{"activo": false}`) (T3-09) |
| POST | `/api/v1/admin/productos/{id}/variantes` | **ADMIN** · Añade una variante (tamaño, diámetro, `precio_adicional`) (T3-09) |
| PATCH | `/api/v1/admin/productos/{id}/variantes/{variante_id}` | **ADMIN** · Cambia precio, nombre, diámetro o `activo` de la variante (T3-09) |
| DELETE | `/api/v1/admin/productos/{id}/variantes/{variante_id}` | **ADMIN** · Borra la variante; 409 si tiene pedidos o es la única del producto (T3-09) |
| GET | `/api/v1/admin/ingredientes` | **ADMIN** · Ingredientes (por id) para el formulario de producto (T3-09). En POST/PATCH/PUT de productos un ingrediente puede enviarse por id (`2`) o nuevo (`{"nombre": "Pesto", "es_vegetariano": true}`): se crea en la misma transacción o se reutiliza el que ya tenga ese nombre (T3-10) |

## Pruebas

```bash
pytest
```

Las pruebas de `test_detalle_producto_bd.py` usan un PostgreSQL real y se saltan si no defines
`TEST_DATABASE_URL`. Crean un esquema temporal y lo borran al terminar:

```bash
# Windows PowerShell
$env:TEST_DATABASE_URL="postgresql://usuario:clave@localhost:5432/pizzasmart"
pytest
```

### Guardado transaccional de variantes e ingredientes (T3-10)

* Cada escritura de `/admin/productos` corre en **una transacción** que bloquea el producto
  (`SELECT ... FOR UPDATE`) y valida las reglas con los datos leídos después del bloqueo: dos
  administradores que editan el mismo producto a la vez no lo dejan sin variantes ni con precios en 0.
* `PUT /admin/productos/{id}` guarda el formulario completo. Cada variante lleva `precio` (lo que paga
  el cliente) **o** `precio_adicional`. Una variante con pedidos no se puede quitar (409): se envía con
  `"activo": false`. Los campos del producto que no se envían (`precio_base`, `activo`, ...) se conservan.
* La BD también lo garantiza (`database/esquema.sql`): índices únicos sin distinguir mayúsculas
  (`ux_productos_nombre`, `ux_ingredientes_nombre`, `ux_variantes_nombre`) y un trigger diferido que
  exige precio final > 0 al confirmar (`tg_variantes_precio_final`, `tg_productos_precio_final`).
  `python -m scripts.inicializar_bd` los aplica también sobre una BD existente.
* Pruebas: `tests/test_admin_guardado.py` (sin BD) y `tests/test_admin_guardado_bd.py` (PostgreSQL:
  todo o nada, triggers, índices y concurrencia real con dos conexiones).
* Prueba manual con la API levantada: `python -m scripts.probar_api_t310` (no deja datos de prueba).

## Estructura

```
backend/
├── app/
│   ├── main.py              # crea la app, CORS, errores y monta /api/v1
│   ├── core/
│   │   ├── config.py        # variables de entorno (.env)
│   │   ├── database.py      # conexión a PostgreSQL (psycopg 3)
│   │   └── errores.py       # formato único de errores
│   └── modules/
│       ├── salud.py         # GET /api/v1/salud
│       └── catalogo/        # HU-01 / HU-02 (T1-10, T1-11)
│           ├── router.py      # endpoints
│           ├── repositorio.py # consultas SQL
│           └── esquemas.py    # forma de las respuestas
└── tests/
```

Para un módulo nuevo: crea `app/modules/<nombre>/router.py` con un `APIRouter` y agrégalo en `main.py` con `api.include_router(...)`.

## Formato de errores

Todos los errores responden igual, para que el frontend los muestre sin casos especiales:

```json
{"error": {"codigo": "NO_ENCONTRADO", "mensaje": "La categoría no existe.", "detalles": []}}
```

| HTTP | codigo | Cuándo |
|------|--------|--------|
| 404 | `NO_ENCONTRADO` | `raise NoEncontrado("...")` o ruta inexistente |
| 409 | `CONFLICTO` | `raise Conflicto("...")` |
| 422 | `DATOS_INVALIDOS` | Parámetros o cuerpo no válidos; `detalles` lista `campo` y `mensaje` |
| 503 | `SERVICIO_NO_DISPONIBLE` | Falta `DATABASE_URL` o PostgreSQL no responde |
| 500 | `ERROR_INTERNO` | Error inesperado (el detalle solo va al log, nunca al cliente) |

Las validaciones se declaran con tipos de Pydantic y `Query`/`Path`, por ejemplo `limite: int = Query(gt=0)`.

## Sprint 2: seguridad y pedidos

* Contraseñas con **scrypt** (sal por contraseña); nunca se guardan en claro. JWT HS256 firmado con `JWT_SECRET`.
* Protege rutas con `Depends(requiere_roles("EMPLEADO", "ADMIN"))` (401 sin sesión, 403 sin permiso). El rol se lee de la BD en cada petición.
* El precio **siempre** se calcula en el servidor; `precio_unitario_esperado` solo sirve para avisar cambios (409 `PRECIO_CAMBIADO`).
* Primer administrador: `ADMIN_PASSWORD=... python -m scripts.crear_usuarios --admin-email ...`.
* Contrato completo para el frontend: `docs/contratos/api_sprint2.md`. Despliegue: `docs/despliegue.md`.
* Base ya creada en el Sprint 1: `python -m scripts.inicializar_bd --migrar` y luego `python -m scripts.inicializar_bd`.

## IA generativa del chat (T4-14, opcional)
`POST /api/v1/asistente/mensaje` contesta con IA las dudas libres del chat, siempre dentro de la pizzería.
Sin `IA_API_KEY` responde `503` y el chat usa sus reglas. Variables: `IA_API_KEY`, `IA_URL`, `IA_MODELO`,
`IA_TIMEOUT_S` (ver `.env.example`). Detalles: `docs/evidencias/sprint4/T4-14_informe.md`.
