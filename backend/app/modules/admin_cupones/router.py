"""Administración de cupones (T4-34). Solo ADMIN.

GET    /admin/cupones        → todos, con `veces_usado` (pedidos que lo usaron)
POST   /admin/cupones        → crea (201): código único en MAYÚSCULAS, porcentaje 1–100
PATCH  /admin/cupones/{id}   → cambia `porcentaje` y/o `activo`
DELETE /admin/cupones/{id}   → 204; si ya se usó en pedidos → 409 (se desactiva, no se borra)

Además (T4-42), para el carrito del cliente:
GET    /cupones/{codigo}     → CLIENTE: {codigo, porcentaje} si el cupón existe y está activo; si no, 404.
                              No guarda nada: el descuento real lo vuelve a validar POST /pedidos.

Errores: 401 · 403 · 404 · 409 código repetido o cupón usado · 422 código o porcentaje inválido.
Los pedidos ya hechos conservan el porcentaje con el que se aplicó el cupón.
"""
from fastapi import APIRouter, Depends, Path, Response

from app.core.errores import Conflicto, NoEncontrado
from app.modules.admin_cupones.esquemas import Cupon, CuponAplicable, CuponCambios, CuponNuevo
from app.modules.admin_cupones.repositorio import RepositorioCupones, get_repositorio_cupones
from app.modules.auth.dependencias import requiere_roles

router_admin = APIRouter(prefix="/admin/cupones", tags=["admin-cupones"], dependencies=[Depends(requiere_roles("ADMIN"))])
router_cliente = APIRouter(prefix="/cupones", tags=["cupones"])
repo_dep = Depends(get_repositorio_cupones)


def _o_404(repo: RepositorioCupones, cupon_id: int) -> dict:
    fila = repo.obtener(cupon_id)
    if fila is None:
        raise NoEncontrado("El cupón no existe.")
    return fila


@router_admin.get("", response_model=list[Cupon])
def listar(repo: RepositorioCupones = repo_dep):
    return repo.listar()


@router_admin.post("", response_model=Cupon, status_code=201)
def crear(datos: CuponNuevo, repo: RepositorioCupones = repo_dep):
    return repo.obtener(repo.crear(datos.model_dump()))


@router_admin.patch("/{cupon_id}", response_model=Cupon)
def cambiar(datos: CuponCambios, cupon_id: int = Path(gt=0), repo: RepositorioCupones = repo_dep):
    _o_404(repo, cupon_id)
    repo.cambiar(cupon_id, datos.model_dump(exclude_unset=True))
    return repo.obtener(cupon_id)


@router_admin.delete("/{cupon_id}", status_code=204)
def eliminar(cupon_id: int = Path(gt=0), repo: RepositorioCupones = repo_dep):
    cupon = _o_404(repo, cupon_id)
    if cupon["veces_usado"]:
        raise Conflicto(f'El cupón {cupon["codigo"]} se usó en {cupon["veces_usado"]} pedido(s) y no se puede '
                        "eliminar. Desactívalo para que deje de funcionar.")
    repo.eliminar(cupon_id)
    return Response(status_code=204)


@router_cliente.get("/{codigo}", response_model=CuponAplicable, dependencies=[Depends(requiere_roles("CLIENTE"))])
def validar(codigo: str = Path(min_length=1, max_length=40), repo: RepositorioCupones = repo_dep):
    """El carrito pregunta aquí si un código sirve y de cuánto es el descuento (T4-42)."""
    fila = repo.activo_por_codigo(codigo.strip().upper())
    if fila is None:
        raise NoEncontrado("Ese cupón no existe o ya no está activo.")
    return fila


# El cargador del catálogo monta `router`: junta las rutas del administrador y la del cliente.
router = APIRouter()
router.include_router(router_admin)
router.include_router(router_cliente)
