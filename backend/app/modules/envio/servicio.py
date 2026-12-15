"""Reglas de negocio de las zonas de envío (T4-26)."""
from decimal import Decimal

from app.core.errores import Conflicto, DatosInvalidos


def _se_cruzan(a_min, a_max, b_min, b_max) -> bool:
    """Intervalos (min, max]: 0–3 y 3–6 NO se cruzan; 0–3 y 2–5 sí (igual que la BD)."""
    return Decimal(a_min) < Decimal(b_max) and Decimal(b_min) < Decimal(a_max)


def validador(datos: dict):
    """Devuelve la función que `RepositorioEnvio.guardar` llama con las demás zonas."""

    def validar(otras: list[dict]) -> None:
        errores = []
        if datos["km_max"] <= datos["km_min"]:
            errores.append({"campo": "km_max", "mensaje": "Los km finales deben ser mayores que los iniciales."})
        if errores:
            raise DatosInvalidos("Los datos de la zona no son válidos.", errores)
        if any(o["nombre"].casefold() == datos["nombre"].casefold() for o in otras):
            raise Conflicto("Ya existe una zona con ese nombre.")
        if datos["activo"]:
            for o in otras:
                if o["activo"] and _se_cruzan(datos["km_min"], datos["km_max"], o["km_min"], o["km_max"]):
                    raise DatosInvalidos(
                        f'La zona se cruza con "{o["nombre"]}" ({o["km_min"]:g}–{o["km_max"]:g} km).',
                        [{"campo": "km_min", "mensaje": f'Se cruza con la zona "{o["nombre"]}".'}],
                    )

    return validar
