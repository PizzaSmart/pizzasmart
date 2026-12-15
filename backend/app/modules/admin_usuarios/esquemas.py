"""Forma de las peticiones y respuestas de la gestión de usuarios (T4-36). Nunca incluye el hash."""
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Rol = Literal["CLIENTE", "EMPLEADO", "ADMIN"]


def _email_valido(v: str) -> str:
    v = v.strip().lower()
    local, _, dominio = v.partition("@")
    if not local or "." not in dominio or dominio.startswith(".") or dominio.endswith(".") or " " in v or v.count("@") != 1:
        raise ValueError("Escribe un correo válido.")
    return v


class UsuarioAdmin(BaseModel):
    id: int
    nombre: str
    email: str
    rol: Rol
    activo: bool
    creado_en: datetime


class UsuarioNuevo(BaseModel):
    """Alta de personal: solo EMPLEADO o ADMIN (los clientes se registran solos)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nombre: Annotated[str, Field(min_length=1, max_length=100)]
    email: Annotated[str, Field(max_length=150)]
    password: Annotated[str, Field(min_length=8, max_length=128, description="Contraseña temporal")]
    rol: Literal["EMPLEADO", "ADMIN"]

    _correo = field_validator("email")(_email_valido)


class UsuarioCambios(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    nombre: Annotated[str, Field(min_length=1, max_length=100)] | None = None
    rol: Rol | None = None
    activo: bool | None = None

    @model_validator(mode="before")
    @classmethod
    def _sin_nulos(cls, datos):
        if isinstance(datos, dict):
            for campo, valor in datos.items():
                if valor is None:
                    raise ValueError(f"{campo} no puede ser nulo; no lo envíes si no quieres cambiarlo.")
        return datos
