"""POST /asistente/mensaje: respuesta de la IA generativa a un mensaje libre del chat (T4-14).

Público, como el resto del asistente. Si la IA no está configurada o falla, responde 503
SERVICIO_NO_DISPONIBLE y el chat contesta con sus reglas: el cliente nunca se queda sin respuesta.
"""
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.errores import ServicioNoDisponible
from app.modules.asistente_ia import servicio
from app.modules.asistente_ia.esquemas import MensajePeticion, MensajeRespuesta
from app.modules.asistente_ia.repositorio import RepositorioAsistente, get_repositorio_asistente

router = APIRouter(prefix="/asistente", tags=["asistente"])
log = logging.getLogger(__name__)
MSG_NO_DISPONIBLE = "El asistente con IA no está disponible en este momento."


def get_transporte_ia():
    """Punto de enganche para las pruebas (transporte HTTP simulado). En producción, el real."""
    return None


@router.post("/mensaje", response_model=MensajeRespuesta)
def responder(
    datos: MensajePeticion,
    settings: Settings = Depends(get_settings),
    transporte=Depends(get_transporte_ia),
    repo: RepositorioAsistente = Depends(get_repositorio_asistente),
):
    pizzas = repo.pizzas()
    # El ranking de más vendidas es un dato exacto: se contesta con el conteo real, sin pasar por la IA.
    fija = servicio.respuesta_mas_vendidas(datos.mensaje, pizzas)
    if fija:
        return MensajeRespuesta(texto=fija)
    if not settings.ia_configurada:
        raise ServicioNoDisponible(MSG_NO_DISPONIBLE)
    sistema = servicio.instrucciones(pizzas, repo.zonas_envio(), datetime.now(timezone.utc), datos.paso,
                                  getattr(repo, "local", lambda: None)())
    try:
        texto = servicio.preguntar(settings, sistema, datos.mensaje.strip(), transporte, datos.paso)
    except servicio.IaNoDisponible as e:
        log.warning("IA del chat no disponible: %s", e)
        raise ServicioNoDisponible(MSG_NO_DISPONIBLE) from e
    return MensajeRespuesta(texto=texto)
