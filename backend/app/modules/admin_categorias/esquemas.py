"""Forma de las peticiones y respuestas de la administración de categorías (T4-32)."""
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Categoria(BaseModel):
    id: int
    nombre: str
    descripcion: str | None
    orden: int
    activo: bool
    total_productos: int


class CategoriaEntrada(BaseModel):
    """Cuerpo de POST y PUT (el PUT reemplaza todos los campos)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nombre: Annotated[str, Field(min_length=1, max_length=100)]
    descripcion: Annotated[str, Field(max_length=500)] | None = None
    orden: Annotated[int, Field(ge=0, le=999)] = 0
    activo: bool = True

    @field_validator("descripcion")
    @classmethod
    def _vacia_es_nula(cls, v):
        return v or None
