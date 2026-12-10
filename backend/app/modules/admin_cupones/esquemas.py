"""Forma de las peticiones y respuestas de la administración de cupones."""
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator

Porcentaje = Annotated[int, Field(ge=1, le=100, description="Descuento sobre el subtotal, de 1 a 100")]


class _Entrada(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CuponNuevo(_Entrada):
    codigo: Annotated[str, Field(min_length=3, max_length=30, pattern=r"^[A-Z0-9_-]+$")]
    porcentaje: Porcentaje
    activo: bool = True

    @field_validator("codigo", mode="before")
    @classmethod
    def _mayusculas(cls, valor):
        """El cliente puede escribirlo como quiera: se guarda y se compara en MAYÚSCULAS."""
        return valor.strip().upper() if isinstance(valor, str) else valor


class CuponCambios(_Entrada):
    """El código no se cambia: es el que ya conocen los clientes y el que quedó en los pedidos."""

    porcentaje: Porcentaje | None = None
    activo: bool | None = None


class CuponAdmin(BaseModel):
    id: int
    codigo: str
    porcentaje: int
    activo: bool
    usos: int  # pedidos guardados con este código
