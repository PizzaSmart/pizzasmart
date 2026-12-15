"""Envío por zonas (Sprint 4). Reúne los routers del módulo en uno solo: `router`.

Cada tarea aporta su propio archivo con un `router` (zonas.py = T4-26, estimar.py y local.py = T4-28...).
Los que aún no existen se omiten, así las tareas se pueden subir en cualquier orden.
Este router se monta desde `app/modules/catalogo/router.py`, que ninguna otra tarea modifica.
"""
from importlib import import_module

from fastapi import APIRouter

router = APIRouter()

for _nombre in ("zonas", "estimar", "local"):
    _ruta = f"{__name__}.{_nombre}"
    try:
        router.include_router(import_module(_ruta).router)
    except ModuleNotFoundError as exc:  # solo si falta ESE archivo; otros errores sí deben verse
        if exc.name != _ruta:
            raise
