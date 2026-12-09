"""Administración de productos y variantes (T3-09, T3-10, HU-06). Solo rol ADMIN.

GET    /admin/productos                                   → todos (también inactivos); filtros categoria_id, activo
GET    /admin/productos/{id}                              → producto con todas sus variantes e ingredientes
POST   /admin/productos                                   → crea producto + variantes + ingredientes (201)
PATCH  /admin/productos/{id}                              → cambia los campos enviados (activar/desactivar, disponible...)
PUT    /admin/productos/{id}                              → guarda el formulario completo: producto + variantes +
                                                             ingredientes en UNA transacción (T3-10)
DELETE /admin/productos/{id}                              → borra si NUNCA se pidió (204); si tiene pedidos → 409
POST   /admin/productos/{id}/variantes                    → añade una variante (201)
PATCH  /admin/productos/{id}/variantes/{variante_id}      → cambia la variante (precio, nombre, activa...)
DELETE /admin/productos/{id}/variantes/{variante_id}      → borra si no tiene pedidos y no es la única
GET    /admin/ingredientes                                → ingredientes para el formulario

Errores: 401 sin sesión · 403 si no es ADMIN · 404 producto/variante inexistente ·
422 datos inválidos (precio final <= 0, categoría o ingrediente inexistente, variante repetida) ·
409 nombre de producto/variante ya usado, o borrar algo con pedidos o la única variante.
Los cambios se ven de inmediato en el catálogo público y en la validación del carrito.

T3-10: cada escritura bloquea el producto (FOR UPDATE), valida con los datos leídos después del
bloqueo y confirma todo junto; si algo falla no queda nada a medias. Los ingredientes pueden
enviarse por id (2) o como nuevos ({"nombre": "Pesto", "es_vegetariano": true}): se crean en la
misma transacción o se reutiliza el que ya tenga ese nombre.
"""
from fastapi import APIRouter, Depends, Path, Query, Response

from app.core.errores import Conflicto, DatosInvalidos
from app.modules.admin_catalogo import servicio
from app.modules.admin_catalogo.esquemas import (
    ProductoAdmin,
    ProductoCambios,
    ProductoGuardado,
    ProductoNuevo,
    VarianteCambios,
    VarianteNueva,
)
from app.modules.admin_catalogo.repositorio import RepositorioAdminCatalogo, get_repositorio_admin_catalogo
from app.modules.auth.dependencias import requiere_roles
from app.modules.catalogo.esquemas import Ingrediente

# La sesión se valida ANTES que cualquier otra dependencia (401/403 sin tocar la BD).
router = APIRouter(prefix="/admin", tags=["admin-catalogo"], dependencies=[Depends(requiere_roles("ADMIN"))])

Repo = RepositorioAdminCatalogo
repo_dep = Depends(get_repositorio_admin_catalogo)


def _respuesta(repo: Repo, producto_id: int) -> dict:
    return servicio.armar_producto(servicio.obtener_o_404(repo, producto_id))


# ---------------------------------------------------------------------------------- productos
@router.get("/productos", response_model=list[ProductoAdmin])
def listar(
    categoria_id: int | None = Query(None, gt=0),
    activo: bool | None = Query(None, description="true: solo activos · false: solo inactivos"),
    repo: Repo = repo_dep,
):
    """Todos los productos, también los inactivos o no disponibles (la carta pública no los muestra)."""
    return [servicio.armar_producto(f) for f in repo.listar(categoria_id, activo)]


@router.get("/productos/{producto_id}", response_model=ProductoAdmin)
def detalle(producto_id: int = Path(gt=0), repo: Repo = repo_dep):
    return _respuesta(repo, producto_id)


@router.post("/productos", response_model=ProductoAdmin, status_code=201)
def crear(datos: ProductoNuevo, repo: Repo = repo_dep):
    """Crea el producto con sus variantes e ingredientes (existentes o nuevos) en una sola transacción."""
    variantes = [servicio.variante_a_columnas(v.model_dump()) for v in datos.variantes]
    servicio.validar_variantes(datos.precio_base, variantes)
    producto = datos.model_dump(exclude={"variantes", "ingredientes"})
    referencias = datos.model_dump(include={"ingredientes"})["ingredientes"]

    def operacion():
        servicio.validar_referencias(repo, datos.categoria_id, None)
        servicio.validar_nombre_libre(repo, datos.nombre)
        ingredientes = servicio.resolver_ingredientes(repo, referencias)
        return repo.crear(producto, variantes, ingredientes)

    producto_id = repo.transaccion(operacion)
    return _respuesta(repo, producto_id)


@router.patch("/productos/{producto_id}", response_model=ProductoAdmin)
def actualizar(datos: ProductoCambios, producto_id: int = Path(gt=0), repo: Repo = repo_dep):
    """Cambia solo lo enviado. Para retirarlo de la carta: {"activo": false}; para agotarlo: {"disponible": false}."""
    cambios = datos.model_dump(exclude_unset=True)
    if not cambios:
        raise DatosInvalidos("Envía al menos un campo para actualizar.")
    referencias = cambios.pop("ingredientes", None)

    def operacion():
        actual = servicio.bloquear_o_404(repo, producto_id)
        servicio.validar_referencias(repo, cambios.get("categoria_id"), None)
        if "precio_base" in cambios:  # un precio base menor no puede dejar variantes en 0 o negativo
            servicio.validar_variantes(cambios["precio_base"], servicio.variantes_actuales(actual))
        if "nombre" in cambios:
            servicio.validar_nombre_libre(repo, cambios["nombre"], excluir_id=producto_id)
        ingredientes = None if referencias is None else servicio.resolver_ingredientes(repo, referencias)
        repo.actualizar(producto_id, cambios, ingredientes)

    repo.transaccion(operacion)
    return _respuesta(repo, producto_id)


@router.put("/productos/{producto_id}", response_model=ProductoAdmin)
def guardar(datos: ProductoGuardado, producto_id: int = Path(gt=0), repo: Repo = repo_dep):
    """«Guardar cambios» del formulario: producto, variantes e ingredientes juntos o nada (T3-10).

    `variantes` es la lista final: con `id` se actualiza, sin `id` se crea y la que falte se borra
    (si tiene pedidos → 409; envíala con "activo": false). Cada variante lleva `precio` (final) o
    `precio_adicional`. `ingredientes` es la lista final: ids o ingredientes nuevos.
    """
    servicio.guardar_completo(repo, producto_id, datos.model_dump(exclude_unset=True))
    return _respuesta(repo, producto_id)


@router.delete("/productos/{producto_id}", status_code=204, response_class=Response)
def eliminar(producto_id: int = Path(gt=0), repo: Repo = repo_dep):
    """Solo se borra un producto que nunca se pidió; si tiene pedidos se debe desactivar."""
    def operacion():
        producto = servicio.bloquear_o_404(repo, producto_id)
        if producto["tiene_pedidos"]:
            raise Conflicto(f"«{producto['nombre']}» tiene pedidos registrados: no se puede eliminar. "
                            "Desactívalo para retirarlo del catálogo; el historial se conserva.")
        repo.eliminar(producto_id)

    repo.transaccion(operacion)
    return Response(status_code=204)


# ---------------------------------------------------------------------------------- variantes
@router.post("/productos/{producto_id}/variantes", response_model=ProductoAdmin, status_code=201)
def crear_variante(datos: VarianteNueva, producto_id: int = Path(gt=0), repo: Repo = repo_dep):
    """Añade una variante (tamaño) y devuelve el producto completo actualizado."""
    nueva = servicio.variante_a_columnas(datos.model_dump())

    def operacion():
        producto = servicio.bloquear_o_404(repo, producto_id)
        servicio.validar_variantes(producto["precio_base"],
                                   servicio.variantes_actuales(producto) + [{**nueva, "campo": "body"}])
        repo.crear_variante(producto_id, nueva)

    repo.transaccion(operacion)
    return _respuesta(repo, producto_id)


@router.patch("/productos/{producto_id}/variantes/{variante_id}", response_model=ProductoAdmin)
def actualizar_variante(
    datos: VarianteCambios,
    producto_id: int = Path(gt=0),
    variante_id: int = Path(gt=0),
    repo: Repo = repo_dep,
):
    """Cambia los campos enviados de la variante (p. ej. {"precio_adicional": 18000} o {"activo": false})."""
    cambios = servicio.variante_a_columnas(datos.model_dump(exclude_unset=True))
    if not cambios:
        raise DatosInvalidos("Envía al menos un campo para actualizar.")

    def operacion():
        producto = servicio.bloquear_o_404(repo, producto_id)
        servicio.variante_o_404(producto, variante_id)
        resultantes = [
            {**v, **{k: cambios[k] for k in ("nombre_variante", "precio_adicional") if k in cambios},
             "campo": "body"} if v["id"] == variante_id else v
            for v in servicio.variantes_actuales(producto)
        ]
        servicio.validar_variantes(producto["precio_base"], resultantes)
        repo.actualizar_variante(producto_id, variante_id, cambios)

    repo.transaccion(operacion)
    return _respuesta(repo, producto_id)


@router.delete("/productos/{producto_id}/variantes/{variante_id}", response_model=ProductoAdmin)
def eliminar_variante(producto_id: int = Path(gt=0), variante_id: int = Path(gt=0), repo: Repo = repo_dep):
    """Borra la variante si nunca se pidió y no es la única del producto; devuelve el producto."""
    def operacion():
        # Con el producto bloqueado, dos borrados simultáneos no pueden dejarlo sin variantes (T3-10).
        producto = servicio.bloquear_o_404(repo, producto_id)
        variante = servicio.variante_o_404(producto, variante_id)
        if variante["tiene_pedidos"]:
            raise Conflicto(f"La variante «{variante['nombre_variante']}» tiene pedidos registrados: "
                            "no se puede eliminar. Desactívala con {\"activo\": false}.")
        if len(producto["variantes"]) == 1:
            raise Conflicto("Un producto debe tener al menos una variante.")
        repo.eliminar_variante(producto_id, variante_id)

    repo.transaccion(operacion)
    return _respuesta(repo, producto_id)


# ---------------------------------------------------------------------------------- apoyo
@router.get("/ingredientes", response_model=list[Ingrediente])
def ingredientes(repo: Repo = repo_dep):
    """Ingredientes disponibles para asignar a un producto (por id)."""
    return repo.listar_ingredientes()
