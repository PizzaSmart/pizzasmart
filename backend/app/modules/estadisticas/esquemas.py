"""Forma de la respuesta de las estadísticas de productos más vendidos (T4-10)."""
from datetime import date

from pydantic import BaseModel


class ProductoVendido(BaseModel):
    posicion: int  # 1 = el más vendido
    producto_id: int
    nombre: str
    categoria: str
    unidades: int  # suma de cantidades en pedidos ENTREGADO
    pedidos: int  # en cuántos pedidos ENTREGADO distintos aparece
    ingresos: float  # suma de cantidad × precio HISTÓRICO (lo que se cobró de verdad)


class ResumenVentas(BaseModel):
    ventas_entregadas: float  # suma del total (con envío y descuento) de los pedidos ENTREGADO
    pedidos_totales: int  # pedidos de cualquier estado en el período
    pedidos_entregados: int
    ticket_promedio: float  # ventas_entregadas / pedidos_entregados, en pesos enteros (0 si no hay)
    unidades_entregadas: int  # TODAS las pizzas entregadas, no solo las del top


class EstadisticasProductos(BaseModel):
    criterio: str
    limite: int
    desde: date | None
    hasta: date | None
    resumen: ResumenVentas
    productos: list[ProductoVendido]
