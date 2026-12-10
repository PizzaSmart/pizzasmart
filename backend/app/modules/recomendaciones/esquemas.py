"""Forma de las peticiones y respuestas del asistente de recomendaciones (HU-09)."""
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.modules.recomendaciones.motor import limpiar_terminos


class PreferenciasPeticion(BaseModel):
    """Respuestas del cliente en el chat (P1 a P4 del diseño T3-01)."""

    gustos: list[str] = Field(default_factory=list, max_length=10,
                              description="«Sí quiero»: ingredientes o grupos (queso, vegetales, picante, carne)")
    evitar: list[str] = Field(default_factory=list, max_length=10, description="«No quiero»")
    presupuesto: float = Field(gt=0, le=10_000_000, description="Total en COP, sin domicilio. Mayor que cero.")
    personas: int = Field(ge=1, le=10_000, description="1 a 50; más de 50 se atiende por teléfono")

    @field_validator("gustos", "evitar")
    @classmethod
    def _textos_cortos(cls, valores: list[str]) -> list[str]:
        if any(len(v) > 60 for v in valores):
            raise ValueError("Cada ingrediente debe tener como máximo 60 caracteres.")
        return valores

    def repetidos(self) -> list[str]:
        """Ingredientes que aparecen a la vez en «sí quiero» y «no quiero»."""
        evitar = set(limpiar_terminos(self.evitar))
        return [g for g in limpiar_terminos(self.gustos) if g in evitar]


class LineaPlan(BaseModel):
    variante_id: int
    nombre: str
    cantidad: int
    precio_unitario: float
    subtotal: float


class Tarjeta(BaseModel):
    """Tarjeta de recomendación (diseño T3-02)."""

    producto_id: int
    nombre: str
    imagen_url: str | None
    categoria: str | None
    titulo: str  # «Margarita · Mediana»
    etiqueta: str  # Más entregada | Disponible | Destacado de la casa
    unidades_entregadas: int
    lineas: list[LineaPlan]  # tamaños y cantidades para agregar al carrito
    total: float
    motivo: str


class RespuestaRecomendacion(BaseModel):
    tipo: Literal["RECOMENDACIONES", "SIN_COINCIDENCIAS", "PRESUPUESTO_INSUFICIENTE", "GRUPO_GRANDE"]
    mensaje: str
    aviso: str | None
    gustos: list[str]
    evitar: list[str]
    presupuesto: float
    personas: int
    no_reconocidos: list[str]
    recomendaciones: list[Tarjeta]
    alternativas: list[Tarjeta]


class ItemRanking(BaseModel):
    puesto: int | None  # null en destacados: no es un ranking de popularidad
    producto_id: int
    nombre: str
    imagen_url: str | None
    categoria: str | None
    etiqueta: str
    unidades_entregadas: int | None
    precio_desde: float
    variante_id: int
    variante: str


class RespuestaMasVendidas(BaseModel):
    tipo: Literal["MAS_VENDIDAS", "DESTACADAS"]
    mensaje: str
    aviso: str | None
    items: list[ItemRanking]
