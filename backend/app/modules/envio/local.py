"""Ubicación del local (T4-28): la dirección y el punto desde el que se mide la distancia de los envíos.

GET  /admin/envio/local          → ADMIN: nombre, dirección y coordenadas (404 si aún no hay ninguna)
PUT  /admin/envio/local          → ADMIN: guarda la ubicación; el punto DEBE estar en Pamplona (422 si no)
POST /admin/envio/local/buscar   → ADMIN: busca una dirección de Pamplona y devuelve su punto para mostrarlo en el mapa
"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field
from psycopg import errors as pg

from app.core.errores import DatosInvalidos, NoEncontrado, ServicioNoDisponible
from app.modules.auth.dependencias import requiere_roles
from app.modules.envio import ciudad
from app.modules.envio.estimar import Geocodificador, get_geocodificador, localizar
from app.modules.envio.repositorio import RepositorioEnvio, get_repositorio_envio

router = APIRouter(tags=["envio"], dependencies=[Depends(requiere_roles("ADMIN"))])


class LocalEntrada(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    nombre: str = Field(min_length=1, max_length=80)
    direccion: str = Field(min_length=5, max_length=200)
    latitud: float = Field(ge=-90, le=90)
    longitud: float = Field(ge=-180, le=180)


class LocalSalida(BaseModel):
    nombre: str
    direccion: str
    latitud: float
    longitud: float


class BusquedaEntrada(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    direccion: str = Field(min_length=5, max_length=200)


class BusquedaSalida(BaseModel):
    texto: str
    latitud: float
    longitud: float


def _leer(repo: RepositorioEnvio):
    try:
        return repo.conn.execute("SELECT nombre, direccion, latitud, longitud FROM configuracion_local WHERE id = 1").fetchone()
    except pg.UndefinedTable as exc:
        repo.conn.rollback()
        raise ServicioNoDisponible("Falta la migración T4-25 (tabla configuracion_local).") from exc


@router.get("/admin/envio/local", response_model=LocalSalida)
def ver_local(repo: RepositorioEnvio = Depends(get_repositorio_envio)):
    fila = _leer(repo)
    if fila is None:
        raise NoEncontrado("El local aún no tiene ubicación.")
    return {**fila, "latitud": float(fila["latitud"]), "longitud": float(fila["longitud"])}


@router.put("/admin/envio/local", response_model=LocalSalida)
def guardar_local(datos: LocalEntrada, repo: RepositorioEnvio = Depends(get_repositorio_envio)):
    if not ciudad.dentro_de_ciudad(datos.latitud, datos.longitud):
        raise DatosInvalidos(f"El local debe estar en {ciudad.CIUDAD}.",
                             [{"campo": "latitud", "mensaje": f"El punto no está en {ciudad.CIUDAD}."}])
    _leer(repo)  # si falta la tabla, responde 503 con un mensaje claro
    repo.conn.execute(
        """INSERT INTO configuracion_local (id, nombre, direccion, latitud, longitud, actualizado_en)
           VALUES (1, %s, %s, %s, %s, now())
           ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, direccion = EXCLUDED.direccion,
               latitud = EXCLUDED.latitud, longitud = EXCLUDED.longitud, actualizado_en = now()""",
        (datos.nombre, datos.direccion, datos.latitud, datos.longitud))
    repo.conn.commit()
    return datos.model_dump()


@router.post("/admin/envio/local/buscar", response_model=BusquedaSalida)
def buscar_direccion(datos: BusquedaEntrada, geo: Geocodificador = Depends(get_geocodificador)):
    punto = localizar(datos.direccion, geo, ciudad.centro())
    return {"texto": punto.texto, "latitud": punto.latitud, "longitud": punto.longitud}
