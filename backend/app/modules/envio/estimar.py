"""POST /envio/estimar (T4-28): dirección → distancia al local → zona y costo de envío. Público.

Flujo: normaliza la dirección → busca en la caché → geocodifica (Nominatim/OpenStreetMap por defecto, sin clave)
→ distancia en línea recta al local (`configuracion_local`, T4-25) × factor de ruta → zona activa que la cubre.

Errores: 422 DIRECCION_NO_ENCONTRADA · 422 FUERA_DE_COBERTURA (con la cobertura máxima) ·
503 SERVICIO_NO_DISPONIBLE si el geocodificador falla, tarda de más o el local no está configurado
(el frontend ofrece entonces la lista manual de zonas).
Configuración opcional por variables de entorno (ninguna es secreta): GEOCODER_URL, GEOCODER_USER_AGENT,
GEOCODER_TIMEOUT (segundos, 4 por defecto), ENVIO_FACTOR_RUTA (1.3), ENVIO_CACHE_SEGUNDOS (86400).
"""
import logging
import math
import os
import time
from decimal import ROUND_HALF_UP, Decimal
from typing import Protocol

import httpx
from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field, model_validator
from psycopg import errors as pg

from app.core.errores import DatosInvalidos, ServicioNoDisponible
from app.modules.envio import ciudad
from app.modules.envio.repositorio import RepositorioEnvio, get_repositorio_envio
from app.modules.pedidos.calculos import zona_para

log = logging.getLogger("pizzasmart")
router = APIRouter(tags=["envio"])

CODIGO_NO_ENCONTRADA = "DIRECCION_NO_ENCONTRADA"
CODIGO_FUERA = "FUERA_DE_COBERTURA"
CODIGO_OTRA_CIUDAD = "FUERA_DE_CIUDAD"


class DireccionNoEncontrada(DatosInvalidos):
    codigo = CODIGO_NO_ENCONTRADA


class FueraDeCobertura(DatosInvalidos):
    codigo = CODIGO_FUERA


class FueraDeCiudad(DatosInvalidos):
    codigo = CODIGO_OTRA_CIUDAD


class FalloGeocodificador(Exception):
    """El proveedor externo no respondió bien (red, tiempo agotado, estado distinto de 200)."""


class Punto(BaseModel):
    latitud: float
    longitud: float
    texto: str
    municipio: str | None = None     # lo que dijo el buscador (si lo dijo): se exige que sea Pamplona
    departamento: str | None = None
    tipo: str | None = None          # «road», «suburb», «building»... o «city» si solo encontró la ciudad entera


class Geocodificador(Protocol):
    def buscar(self, direccion: str, cerca_de: tuple[float, float]) -> Punto | None: ...


class GeocodificadorNominatim:
    """Consulta HTTP con httpx. `transporte` permite simularlo en las pruebas (httpx.MockTransport)."""

    def __init__(self, transporte: httpx.BaseTransport | None = None):
        self.url = os.getenv("GEOCODER_URL", "https://nominatim.openstreetmap.org/search")
        self.agente = os.getenv("GEOCODER_USER_AGENT", "PizzaSmart-proyecto-universitario/1.0")
        self.timeout = float(os.getenv("GEOCODER_TIMEOUT", "4"))
        self.transporte = transporte

    def buscar(self, direccion: str, cerca_de: tuple[float, float]) -> Punto | None:
        lat_min, lat_max, lon_min, lon_max = ciudad.caja()
        # bounded=1: el buscador SOLO devuelve sitios dentro de la caja de Pamplona (no es una simple preferencia).
        parametros = {"q": direccion, "format": "jsonv2", "limit": 1, "countrycodes": "co", "addressdetails": 1,
                      "bounded": 1, "viewbox": f"{lon_min},{lat_max},{lon_max},{lat_min}"}
        try:
            with httpx.Client(timeout=self.timeout, transport=self.transporte,
                              headers={"User-Agent": self.agente}) as cliente:
                r = cliente.get(self.url, params=parametros)
            if r.status_code != 200:
                raise FalloGeocodificador(f"estado {r.status_code}")
            datos = r.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise FalloGeocodificador(str(exc)) from exc
        if not datos:
            return None
        try:
            dir_ = datos[0].get("address") or {}
            municipio = next((dir_[k] for k in ("city", "town", "village", "municipality") if dir_.get(k)), None)
            return Punto(latitud=float(datos[0]["lat"]), longitud=float(datos[0]["lon"]),
                         texto=str(datos[0].get("display_name") or direccion), municipio=municipio,
                         departamento=dir_.get("state"), tipo=datos[0].get("addresstype") or datos[0].get("type"))
        except (KeyError, TypeError, ValueError) as exc:
            raise FalloGeocodificador("respuesta inesperada") from exc


_cache: dict[str, tuple[float, Punto | None]] = {}
_geocodificador = GeocodificadorNominatim()


def get_geocodificador() -> Geocodificador:
    return _geocodificador


def limpiar_cache() -> None:
    _cache.clear()


def distancia_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Haversine, en kilómetros."""
    (la1, lo1), (la2, lo2) = a, b
    p1, p2 = math.radians(la1), math.radians(la2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lo2 - lo1) / 2) ** 2
    return 2 * 6371.0088 * math.asin(math.sqrt(h))


class Peticion(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    direccion: str = Field(min_length=5, max_length=200)
    ciudad: str | None = Field(default=None, max_length=80)
    # Punto marcado en el mapa por el cliente (opcional, siempre los dos juntos): no se busca la dirección.
    latitud: float | None = Field(default=None, ge=-90, le=90)
    longitud: float | None = Field(default=None, ge=-180, le=180)

    @model_validator(mode="after")
    def _par_de_coordenadas(self):
        if (self.latitud is None) != (self.longitud is None):
            raise ValueError("latitud y longitud se envían juntas")
        return self


class ZonaEstimada(BaseModel):
    id: int
    nombre: str
    precio: Decimal


class Estimacion(BaseModel):
    direccion_encontrada: str
    distancia_km: Decimal
    zona: ZonaEstimada
    costo_envio: Decimal
    latitud: float  # punto usado: el cliente lo ve en el mapa y puede moverlo
    longitud: float
    origen: str  # «direccion» (la encontró el buscador) o «mapa» (la marcó el cliente)


def _local(repo: RepositorioEnvio) -> tuple[float, float]:
    try:
        fila = repo.conn.execute("SELECT latitud, longitud FROM configuracion_local WHERE id = 1").fetchone()
    except pg.UndefinedTable as exc:
        repo.conn.rollback()
        raise ServicioNoDisponible("La ubicación del local no está configurada (falta la migración T4-25).") from exc
    if fila is None:
        raise ServicioNoDisponible("La ubicación del local no está configurada.")
    return float(fila["latitud"]), float(fila["longitud"])


MENSAJE_OTRA_CIUDAD = f"Esa dirección no está en {ciudad.CIUDAD}. Solo entregamos en {ciudad.CIUDAD}."


def localizar(direccion: str, geo: Geocodificador, cerca_de: tuple[float, float]) -> Punto:
    """Busca la dirección DENTRO de la ciudad y comprueba lo que devuelve el buscador.

    422 DIRECCION_NO_ENCONTRADA (no existe o es demasiado general) · 422 FUERA_DE_CIUDAD (no es de Pamplona) ·
    503 si el proveedor falla. Sirve para el cliente (estimar) y para el administrador (ubicación del local).
    """
    consulta = ciudad.consulta_completa(direccion)
    clave = ciudad.normalizar(consulta)
    vigencia = float(os.getenv("ENVIO_CACHE_SEGUNDOS", "86400"))
    guardado = _cache.get(clave)
    if guardado and time.monotonic() - guardado[0] < vigencia:
        punto = guardado[1]
    else:
        try:
            punto = geo.buscar(consulta, cerca_de)
        except FalloGeocodificador as exc:
            log.warning("Geocodificador no disponible: %s", exc)
            raise ServicioNoDisponible(
                "No pudimos buscar la dirección ahora. Márcala en el mapa.",
                [{"campo": "direccion", "mensaje": "usar_mapa"}]) from exc
        _cache[clave] = (time.monotonic(), punto)  # también se recuerda «no encontrada» para no repetir la consulta
    if punto is None:
        raise DireccionNoEncontrada("No encontramos esa dirección. Revisa la calle, el número o el barrio.")
    if (punto.tipo or "") in ciudad.TIPOS_GENERALES:
        raise DireccionNoEncontrada(f"Esa dirección es muy general. Escribe la calle y el número, o el barrio de {ciudad.CIUDAD}.")
    if not ciudad.dentro_de_ciudad(punto.latitud, punto.longitud) or not ciudad.es_la_ciudad(punto.municipio, punto.departamento):
        raise FueraDeCiudad(MENSAJE_OTRA_CIUDAD, [{"campo": "direccion", "mensaje": "fuera_de_ciudad"}])
    return punto


@router.post("/envio/estimar", response_model=Estimacion)
def estimar(datos: Peticion, repo: RepositorioEnvio = Depends(get_repositorio_envio),
            geo: Geocodificador = Depends(get_geocodificador)):
    if datos.ciudad and ciudad.normalizar(datos.ciudad) != ciudad.normalizar(ciudad.CIUDAD):
        raise FueraDeCiudad(MENSAJE_OTRA_CIUDAD, [{"campo": "direccion", "mensaje": "fuera_de_ciudad"}])
    local = _local(repo)
    if datos.latitud is not None:
        if not ciudad.dentro_de_ciudad(datos.latitud, datos.longitud):
            raise FueraDeCiudad(MENSAJE_OTRA_CIUDAD, [{"campo": "latitud", "mensaje": "fuera_de_ciudad"}])
        punto, origen = Punto(latitud=datos.latitud, longitud=datos.longitud, texto=datos.direccion), "mapa"
    else:
        punto, origen = localizar(datos.direccion, geo, local), "direccion"

    factor = float(os.getenv("ENVIO_FACTOR_RUTA", "1.3"))
    km = Decimal(str(distancia_km(local, (punto.latitud, punto.longitud)) * factor)).quantize(
        Decimal("0.1"), rounding=ROUND_HALF_UP)
    zonas = repo.listar_activas()
    zona = zona_para(km, zonas)
    if zona is None:
        maximo = max((Decimal(z["km_max"]) for z in zonas), default=Decimal(0))
        raise FueraDeCobertura(f"Tu dirección está a {km:f} km: fuera de nuestra zona de cobertura "
                               f"(máximo {maximo.normalize():f} km).",
                               [{"campo": "direccion", "mensaje": f"maximo_km={maximo.normalize():f}"}])
    return {"direccion_encontrada": punto.texto, "distancia_km": km,
            "zona": {"id": zona["id"], "nombre": zona["nombre"], "precio": zona["precio"]},
            "costo_envio": zona["precio"], "latitud": punto.latitud, "longitud": punto.longitud, "origen": origen}
