"""Forma de las peticiones y respuestas de las zonas de envío (T4-26)."""
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

Km = Annotated[Decimal, Field(ge=0, le=999, max_digits=5, decimal_places=1)]
Precio = Annotated[Decimal, Field(ge=0, le=99_999_999, max_digits=10, decimal_places=2)]


class ZonaPublica(BaseModel):
    id: int
    nombre: str
    km_min: Decimal
    km_max: Decimal
    precio: Decimal


class ZonaAdmin(ZonaPublica):
    activo: bool
    tiene_pedidos: bool


class ZonaEntrada(BaseModel):
    """Cuerpo de POST y PUT: la zona completa (el PUT reemplaza todos los campos)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nombre: Annotated[str, Field(min_length=1, max_length=60)]
    km_min: Km
    km_max: Km
    precio: Precio
    activo: bool = True
