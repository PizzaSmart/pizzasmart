"""Petición y respuesta de POST /asistente/mensaje (T4-14)."""
from typing import Literal

from pydantic import BaseModel, Field


class MensajePeticion(BaseModel):
    mensaje: str = Field(min_length=1, max_length=500, description="Lo que escribió el cliente, tal cual.")
    # Pregunta del chat guiado en la que va el cliente (0 sí quiero · 1 no quiero · 2 presupuesto · 3 personas).
    paso: int | None = Field(default=None, ge=0, le=3)


class MensajeRespuesta(BaseModel):
    texto: str
    fuente: Literal["ia"] = "ia"
