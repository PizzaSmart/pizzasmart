"""Forma de las peticiones y respuestas de la administración de cupones (T4-34)."""
import re
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator

CODIGO = re.compile(r"^[A-Z0-9_-]{3,30}$")


class Cupon(BaseModel):
    id: int
    codigo: str
    porcentaje: int
    activo: bool
    veces_usado: int


class CuponAplicable(BaseModel):
    """Lo único que el cliente necesita saber de un cupón (T4-42)."""
    codigo: str
    porcentaje: int


class CuponNuevo(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    codigo: str
    porcentaje: Annotated[int, Field(ge=1, le=100)]
    activo: bool = True

    @field_validator("codigo")
    @classmethod
    def _codigo(cls, v: str) -> str:
        v = v.upper()  # se guarda en MAYÚSCULAS
        if not CODIGO.match(v):
            raise ValueError("El código tiene de 3 a 30 caracteres: letras, números, guion o guion bajo.")
        return v


class CuponCambios(BaseModel):
    """PATCH: solo porcentaje y estado. El código no se cambia (los pedidos viejos lo guardan)."""

    model_config = ConfigDict(extra="forbid")

    porcentaje: Annotated[int, Field(ge=1, le=100)] | None = None
    activo: bool | None = None

    @field_validator("porcentaje", "activo")
    @classmethod
    def _sin_nulos(cls, v):
        if v is None:
            raise ValueError("No puede ser nulo; no lo envíes si no quieres cambiarlo.")
        return v
