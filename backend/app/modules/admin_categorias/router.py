"""Administración de categorías (T4-32). Solo ADMIN.

GET    /admin/categorias        → todas (también inactivas) con `total_productos`
POST   /admin/categorias        → crea (201)
PUT    /admin/categorias/{id}   → reemplaza nombre, descripción, orden y estado
DELETE /admin/categorias/{id}   → 204; si tiene productos → 409 (desactívala en su lugar)

Errores: 401 sin sesión · 403 si no es ADMIN · 404 inexistente · 409 nombre repetido o categoría con
productos · 422 datos inválidos (nombre vacío o de más de 100 caracteres, orden fuera de 0–999).
"""
from fastapi import APIRouter, Depends, Path, Response

from app.core.errores import Conflicto, NoEncontrado
from app.modules.admin_categorias.esquemas import Categoria, CategoriaEntrada
from app.modules.admin_categorias.repositorio import RepositorioCategorias, get_repositorio_categorias
from app.modules.auth.dependencias import requiere_roles

router = APIRouter(prefix="/admin/categorias", tags=["admin-categorias"],
                   dependencies=[Depends(requiere_roles("ADMIN"))])
repo_dep = Depends(get_repositorio_categorias)


def _o_404(repo: RepositorioCategorias, categoria_id: int) -> dict:
    fila = repo.obtener(categoria_id)
    if fila is None:
        raise NoEncontrado("La categoría no existe.")
    return fila


@router.get("", response_model=list[Categoria])
def listar(repo: RepositorioCategorias = repo_dep):
    return repo.listar()


@router.post("", response_model=Categoria, status_code=201)
def crear(datos: CategoriaEntrada, repo: RepositorioCategorias = repo_dep):
    return repo.obtener(repo.guardar(None, datos.model_dump()))


@router.put("/{categoria_id}", response_model=Categoria)
def reemplazar(datos: CategoriaEntrada, categoria_id: int = Path(gt=0), repo: RepositorioCategorias = repo_dep):
    _o_404(repo, categoria_id)
    repo.guardar(categoria_id, datos.model_dump())
    return repo.obtener(categoria_id)


@router.delete("/{categoria_id}", status_code=204)
def eliminar(categoria_id: int = Path(gt=0), repo: RepositorioCategorias = repo_dep):
    categoria = _o_404(repo, categoria_id)
    if categoria["total_productos"]:
        raise Conflicto(f'No se puede eliminar "{categoria["nombre"]}": tiene {categoria["total_productos"]} '
                        "producto(s). Muévelos a otra categoría o desactívala.")
    repo.eliminar(categoria_id)
    return Response(status_code=204)
