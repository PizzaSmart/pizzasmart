"""Arma la respuesta de estadísticas a partir de las filas de la BD (T4-10). Sin HTTP ni SQL."""
from decimal import ROUND_HALF_UP, Decimal

from app.core.errores import DatosInvalidos

CRITERIO = "Unidades de pedidos en estado ENTREGADO"
UN_PESO = Decimal("1")


def validar_periodo(desde, hasta) -> None:
    if desde is not None and hasta is not None and desde > hasta:
        mensaje = "La fecha «desde» no puede ser posterior a «hasta»."
        raise DatosInvalidos(mensaje, [{"campo": "desde", "mensaje": mensaje}])


def ticket_promedio(ventas, entregados: int) -> Decimal:
    """Venta promedio por pedido entregado, redondeada a pesos enteros (mitad hacia arriba, como el mockup)."""
    if not entregados:
        return Decimal(0)
    return (Decimal(ventas) / Decimal(entregados)).quantize(UN_PESO, rounding=ROUND_HALF_UP)


def armar(filas_top: list[dict], resumen: dict, limite: int, desde, hasta) -> dict:
    return {
        "criterio": CRITERIO,
        "limite": limite,
        "desde": desde,
        "hasta": hasta,
        "resumen": {
            "ventas_entregadas": resumen["ventas_entregadas"],
            "pedidos_totales": resumen["pedidos_totales"],
            "pedidos_entregados": resumen["pedidos_entregados"],
            "ticket_promedio": ticket_promedio(resumen["ventas_entregadas"], resumen["pedidos_entregados"]),
            "unidades_entregadas": resumen["unidades_entregadas"],
        },
        "productos": [
            {"posicion": i, "producto_id": f["producto_id"], "nombre": f["nombre"], "categoria": f["categoria"],
             "unidades": f["unidades"], "pedidos": f["pedidos"], "ingresos": f["ingresos"]}
            for i, f in enumerate(filas_top, start=1)
        ],
    }
