"""Administración de cupones de descuento. Solo rol ADMIN.

GET    /admin/cupones        → todos, con `usos` (pedidos que lo usaron)
POST   /admin/cupones        → crea un cupón (201)
PATCH  /admin/cupones/{id}   → cambia `porcentaje` y/o `activo`
DELETE /admin/cupones/{id}   → borra si nunca se usó (204); si tiene pedidos → 409

Errores: 401 sin sesión · 403 si no es ADMIN · 404 cupón inexistente · 409 código repetido o cupón
usado · 422 datos inválidos. El carrito lo aplica de inmediato: pedidos valida contra esta tabla.
"""
from fastapi import APIRouter, Depends, Path, Response

from app.core.errores import Conflicto, DatosInvalidos, NoEncontrado
from app.modules.admin_cupones.esquemas import CuponAdmin, CuponCambios, CuponNuevo
from app.modules.admin_cupones.repositorio import RepositorioCupones, get_repositorio_cupones
from app.modules.auth.dependencias import requiere_roles

router = APIRouter(prefix="/admin/cupones", tags=["admin-cupones"], dependencies=[Depends(requiere_roles("ADMIN"))])

Repo = RepositorioCupones
repo_dep = Depends(get_repositorio_cupones)


def _obtener_o_404(repo: Repo, cupon_id: int) -> dict:
    cupon = repo.obtener(cupon_id)
    if cupon is None:
        raise NoEncontrado("El cupón no existe.")
    return cupon


@router.get("", response_model=list[CuponAdmin])
def listar(repo: Repo = repo_dep):
    return repo.listar()


@router.post("", response_model=CuponAdmin, status_code=201)
def crear(datos: CuponNuevo, repo: Repo = repo_dep):
    return _obtener_o_404(repo, repo.crear(datos.codigo, datos.porcentaje, datos.activo))


@router.patch("/{cupon_id}", response_model=CuponAdmin)
def actualizar(datos: CuponCambios, cupon_id: int = Path(gt=0), repo: Repo = repo_dep):
    """Los pedidos ya hechos no cambian: guardan el porcentaje que se les aplicó."""
    if datos.porcentaje is None and datos.activo is None:
        raise DatosInvalidos("Envía al menos un campo para actualizar.")
    _obtener_o_404(repo, cupon_id)
    repo.actualizar(cupon_id, datos.porcentaje, datos.activo)
    return _obtener_o_404(repo, cupon_id)


@router.delete("/{cupon_id}", status_code=204, response_class=Response)
def eliminar(cupon_id: int = Path(gt=0), repo: Repo = repo_dep):
    cupon = _obtener_o_404(repo, cupon_id)
    if cupon["usos"]:
        raise Conflicto(f"El cupón {cupon['codigo']} ya se usó en pedidos: desactívalo en vez de eliminarlo.")
    repo.eliminar(cupon_id)
    return Response(status_code=204)
