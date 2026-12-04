"""Reglas de cálculo del pedido. Funciones puras (sin base de datos ni FastAPI).

Todo el dinero se maneja con Decimal, nunca con float. El precio SIEMPRE se calcula aquí, en el
servidor (regla del SRS): lo que el navegador mande como precio solo sirve para detectar que
el precio cambió, jamás para cobrar.
"""
from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal
from typing import Iterable

from app.core.errores import DatosInvalidos

MAX_UNIDADES_POR_VARIANTE = 10
MENSAJE_LIMITE = (
    "Límite alcanzado: puedes pedir hasta 10 unidades de cada variante por pedido "
    "para que la cocina pueda prepararlo a tiempo."
)
CERO = Decimal("0")
_ENTERO = Decimal("1")


def a_decimal(valor) -> Decimal:
    """Convierte a Decimal sin pasar por float (str primero)."""
    return valor if isinstance(valor, Decimal) else Decimal(str(valor))


def precio_unitario(precio_base, precio_adicional) -> Decimal:
    """Precio de una variante = precio base del producto + adicional (puede ser negativo)."""
    return a_decimal(precio_base) + a_decimal(precio_adicional or 0)


def consolidar_lineas(items: Iterable[tuple[int, int, int]]) -> dict[tuple[int, int], int]:
    """Une líneas repetidas (mismo producto y variante) y aplica el máximo de 10 unidades.

    `items` son tuplas (producto_id, variante_id, cantidad). Lanza DatosInvalidos si alguna
    variante supera las 10 unidades en total o si una cantidad no es positiva.
    """
    lineas: dict[tuple[int, int], int] = {}
    for producto_id, variante_id, cantidad in items:
        if cantidad < 1:
            raise DatosInvalidos(
                "La cantidad mínima es 1.",
                [{"campo": "items.cantidad", "mensaje": "La cantidad mínima es 1."}],
            )
        clave = (producto_id, variante_id)
        lineas[clave] = lineas.get(clave, 0) + cantidad
        if lineas[clave] > MAX_UNIDADES_POR_VARIANTE:
            raise DatosInvalidos(
                MENSAJE_LIMITE,
                [{"campo": "items.cantidad", "mensaje": MENSAJE_LIMITE}],
            )
    return lineas


def redondear_pesos(valor: Decimal) -> Decimal:
    """Redondea a pesos enteros, mitad hacia arriba (igual que Math.round del mockup)."""
    return valor.quantize(_ENTERO, rounding=ROUND_HALF_UP)


def calcular_descuento(subtotal: Decimal, porcentaje: int | None) -> Decimal:
    """Descuento del cupón sobre el subtotal. Sin cupón, 0."""
    if not porcentaje:
        return CERO
    return redondear_pesos(subtotal * Decimal(porcentaje) / Decimal(100))


def zona_para(distancia_km, zonas: list[dict]) -> dict | None:
    """Zona cuyo rango contiene la distancia: km_min < km <= km_max (como el mockup V3)."""
    km = a_decimal(distancia_km)
    for zona in sorted(zonas, key=lambda z: a_decimal(z["km_min"])):
        if a_decimal(zona["km_min"]) < km <= a_decimal(zona["km_max"]):
            return zona
    return None


def calcular_totales(
    lineas: list[dict],
    porcentaje_cupon: int | None,
    costo_envio: Decimal,
) -> dict[str, Decimal]:
    """Subtotal, descuento, envío y total. Cada línea trae `precio_unitario` y `cantidad`."""
    subtotal = sum((a_decimal(l["precio_unitario"]) * l["cantidad"] for l in lineas), CERO)
    descuento = calcular_descuento(subtotal, porcentaje_cupon)
    envio = a_decimal(costo_envio)
    return {
        "subtotal": subtotal,
        "descuento": descuento,
        "costo_envio": envio,
        "total": subtotal - descuento + envio,
    }
