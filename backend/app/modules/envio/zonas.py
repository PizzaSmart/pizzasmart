"""Zonas de envío (T4-26).

GET /envio/zonas              → público: zonas activas ordenadas por km (el checkout las usa)
GET /admin/envio/zonas        → ADMIN: todas, también inactivas, con `tiene_pedidos`
POST /admin/envio/zonas       → ADMIN: crea una zona (201)
PUT /admin/envio/zonas/{id}   → ADMIN: reemplaza nombre, km, tarifa y estado de la zona

Errores: 401 sin sesión · 403 si no es ADMIN · 404 zona inexistente ·
422 km negativos, km_max <= km_min, tarifa negativa o zona activa que se cruza con otra ·
409 nombre repetido.
Cambiar una tarifa NO altera pedidos ya hechos (guardan su costo de envío).
"""
from fastapi import APIRouter, Depends, Path

from pydantic import BaseModel
from psycopg import errors as pg

from app.core.errores import NoEncontrado
from app.modules.auth.dependencias import requiere_roles
from app.modules.envio import servicio
from app.modules.envio.esquemas import ZonaAdmin, ZonaEntrada, ZonaPublica
from app.modules.envio.repositorio import RepositorioEnvio, get_repositorio_envio

router = APIRouter(tags=["envio"])
repo_dep = Depends(get_repositorio_envio)


@router.get("/envio/zonas", response_model=list[ZonaPublica])
def zonas_publicas(repo: RepositorioEnvio = repo_dep):
    """Tarifas vigentes: solo zonas activas."""
    return repo.listar_activas()


class LocalPublico(BaseModel):
    nombre: str
    direccion: str


@router.get("/envio/local", response_model=LocalPublico)
def local_publico(repo: RepositorioEnvio = repo_dep):
    """Nombre y dirección del local (sin coordenadas) para el pie de página y el chat. 404 si aún no hay."""
    try:
        fila = repo.conn.execute("SELECT nombre, direccion FROM configuracion_local WHERE id = 1").fetchone()
    except pg.UndefinedTable:
        repo.conn.rollback()
        fila = None
    if fila is None:
        raise NoEncontrado("El local aún no tiene dirección.")
    return fila


@router.get("/admin/envio/zonas", response_model=list[ZonaAdmin],
            dependencies=[Depends(requiere_roles("ADMIN"))])
def zonas_admin(repo: RepositorioEnvio = repo_dep):
    return repo.listar_todas()


@router.post("/admin/envio/zonas", response_model=ZonaAdmin, status_code=201,
             dependencies=[Depends(requiere_roles("ADMIN"))])
def crear_zona(datos: ZonaEntrada, repo: RepositorioEnvio = repo_dep):
    cuerpo = datos.model_dump()
    return repo.obtener(repo.guardar(None, cuerpo, servicio.validador(cuerpo)))


@router.put("/admin/envio/zonas/{zona_id}", response_model=ZonaAdmin,
            dependencies=[Depends(requiere_roles("ADMIN"))])
def reemplazar_zona(datos: ZonaEntrada, zona_id: int = Path(gt=0), repo: RepositorioEnvio = repo_dep):
    if repo.obtener(zona_id) is None:
        raise NoEncontrado("La zona de envío no existe.")
    cuerpo = datos.model_dump()
    repo.guardar(zona_id, cuerpo, servicio.validador(cuerpo))
    return repo.obtener(zona_id)
