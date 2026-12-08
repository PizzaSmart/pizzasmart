"""Endpoints del asistente de recomendaciones (HU-09). Públicos: no hace falta iniciar sesión.

POST /recomendaciones               → hasta 3 pizzas según gustos, presupuesto y personas  [T3-13]
GET  /recomendaciones/mas-vendidas  → ranking por unidades ENTREGADO o destacados          [T3-14]

Todo se calcula con reglas propias en Python sobre los datos de la base: no se usa ningún
servicio de IA externo (T4-13).
"""
from decimal import Decimal

from fastapi import APIRouter, Depends, Query

from app.core.errores import DatosInvalidos
from app.modules.recomendaciones import motor
from app.modules.recomendaciones.esquemas import (
    PreferenciasPeticion,
    RespuestaMasVendidas,
    RespuestaRecomendacion,
)
from app.modules.recomendaciones.repositorio import (
    RepositorioRecomendaciones,
    get_repositorio_recomendaciones,
)

router = APIRouter(prefix="/recomendaciones", tags=["recomendaciones"])

MSG_REPETIDO = "Mencionaste ese ingrediente en las dos respuestas. ¿Lo quieres o no?"


@router.post("", response_model=RespuestaRecomendacion)
def recomendar(
    datos: PreferenciasPeticion,
    repo: RepositorioRecomendaciones = Depends(get_repositorio_recomendaciones),
):
    """Sugiere como máximo tres pizzas disponibles con precio real y motivo.

    Responde 200 con `tipo` RECOMENDACIONES, SIN_COINCIDENCIAS, PRESUPUESTO_INSUFICIENTE o
    GRUPO_GRANDE. 422 si el presupuesto no es mayor que cero, las personas no son válidas o un
    ingrediente está a la vez en `gustos` y `evitar` (detalles: los ingredientes repetidos).
    """
    repetidos = datos.repetidos()
    if repetidos:
        raise DatosInvalidos(MSG_REPETIDO, [{"campo": "evitar", "ingrediente": r} for r in repetidos])
    return motor.recomendar(
        repo.candidatos(), datos.gustos, datos.evitar, Decimal(str(datos.presupuesto)), datos.personas
    )


@router.get("/mas-vendidas", response_model=RespuestaMasVendidas)
def mas_vendidas(
    limite: int = Query(3, ge=1, le=10, description="Cuántas pizzas mostrar"),
    repo: RepositorioRecomendaciones = Depends(get_repositorio_recomendaciones),
):
    """Pizzas con más unidades en pedidos ENTREGADO (empate: menor precio).

    Si todavía no hay pedidos entregados responde `tipo` DESTACADAS con un aviso: no se afirma
    popularidad.
    """
    return motor.mas_vendidas(repo.candidatos(), limite)
