"""Ciudad donde se entrega (Pamplona, Norte de Santander): caja geográfica y revisión de lo que devuelve el buscador.

Se usa para que NO se acepten direcciones de otras ciudades (T4-28 y pantalla «Local»).
Configurable (nada secreto): ENVIO_CIUDAD, ENVIO_DEPARTAMENTO y ENVIO_CAJA="lat_min,lat_max,lon_min,lon_max".
"""
import os
import unicodedata

CIUDAD = os.getenv("ENVIO_CIUDAD", "Pamplona")
DEPARTAMENTO = os.getenv("ENVIO_DEPARTAMENTO", "Norte de Santander")
# Rectángulo que contiene el municipio de Pamplona y su zona de entrega (unos 28 km de alto por 33 km de ancho).
_CAJA_POR_DEFECTO = (7.25, 7.50, -72.80, -72.50)
# Lo que el buscador llama «tipo» cuando solo encontró un lugar muy general (la ciudad entera, el departamento...).
TIPOS_GENERALES = {"country", "state", "region", "province", "state_district", "county", "municipality",
                   "city", "town", "village", "administrative"}


def normalizar(texto: str) -> str:
    sin_tildes = "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")
    return " ".join(sin_tildes.lower().replace("#", " ").replace("-", " ").replace(",", " ").split())


def caja() -> tuple[float, float, float, float]:
    crudo = os.getenv("ENVIO_CAJA")
    if crudo:
        try:
            a, b, c, d = (float(x) for x in crudo.split(","))
            return a, b, c, d
        except ValueError:
            pass
    return _CAJA_POR_DEFECTO


def dentro_de_ciudad(latitud: float, longitud: float) -> bool:
    lat_min, lat_max, lon_min, lon_max = caja()
    return lat_min <= latitud <= lat_max and lon_min <= longitud <= lon_max


def centro() -> tuple[float, float]:
    lat_min, lat_max, lon_min, lon_max = caja()
    return (lat_min + lat_max) / 2, (lon_min + lon_max) / 2


def es_la_ciudad(municipio: str | None, departamento: str | None) -> bool:
    """True si lo que dijo el buscador es Pamplona (o no dijo nada: entonces decide la caja geográfica)."""
    if municipio:
        m = normalizar(municipio)
        if m not in (normalizar(CIUDAD), f"municipio de {normalizar(CIUDAD)}"):
            return False
    if departamento and normalizar(DEPARTAMENTO) not in normalizar(departamento):
        return False
    return True


def consulta_completa(direccion: str) -> str:
    """Siempre se busca dentro de la ciudad: «Calle 6 # 5-23» → «Calle 6 # 5-23, Pamplona, Norte de Santander, Colombia»."""
    if normalizar(CIUDAD) in normalizar(direccion):
        return direccion
    return f"{direccion}, {CIUDAD}, {DEPARTAMENTO}, Colombia"
