"""Forma de las peticiones y respuestas de autenticación."""
from typing import Literal

from pydantic import BaseModel, Field

Rol = Literal["CLIENTE", "EMPLEADO", "ADMIN"]

ROLES = ("CLIENTE", "EMPLEADO", "ADMIN")


class LoginPeticion(BaseModel):
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=1, max_length=128)


class RegistroPeticion(BaseModel):
    """Registro de una cuenta de cliente (pestaña «Registrarse» del mockup V4)."""

    nombre: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(max_length=128)
    confirmar_password: str | None = Field(default=None, max_length=128)  # opcional: el front ya lo valida


class CambioPasswordPeticion(BaseModel):
    """Cambio de contraseña desde «Mi cuenta»: exige la contraseña actual."""

    password_actual: str = Field(min_length=1, max_length=128)
    password_nueva: str = Field(max_length=128)
    confirmar_password: str | None = Field(default=None, max_length=128)


class CambioEmailPeticion(BaseModel):
    """Cambio de correo desde «Mi cuenta»: exige la contraseña actual."""

    email_nuevo: str = Field(min_length=3, max_length=150)
    password_actual: str = Field(min_length=1, max_length=128)


class Mensaje(BaseModel):
    mensaje: str


class UsuarioPublico(BaseModel):
    """Datos del usuario que el frontend puede ver. Nunca incluye el hash."""

    id: int
    nombre: str
    email: str
    rol: Rol


class Sesion(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # segundos de vigencia del token
    usuario: UsuarioPublico
