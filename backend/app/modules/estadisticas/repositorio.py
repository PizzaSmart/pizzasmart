"""Consultas SQL de las estadísticas de ventas (T4-10).

Reglas (las mismas que usa el recomendador por popularidad, T3-13):
  * Solo cuentan los pedidos en estado ENTREGADO: un pedido pendiente o en preparación todavía no es una venta.
  * Los importes salen de `precio_unitario_historico` (lo cobrado en su momento), nunca del precio actual
    del catálogo: editar un precio después no reescribe las ventas pasadas.
  * `desde` y `hasta` (inclusive) se aplican a la fecha de creación del pedido.
  * Misma regla que database/consultas/T4-10_productos_mas_vendidos.sql (consulta de referencia para psql), salvo que
    allí el rango es [inicio, fin) con fecha y hora, y el nombre es el histórico más reciente; aquí el nombre es el actual.
"""
from fastapi import Depends

from app.core.database import get_conexion

# Filtro de fechas compartido por las tres consultas (alias `ped` = pedidos).
_PERIODO = """
    AND (%(desde)s::date IS NULL OR ped.creado_en >= %(desde)s::date)
    AND (%(hasta)s::date IS NULL OR ped.creado_en < %(hasta)s::date + 1)
"""


class RepositorioEstadisticas:
    def __init__(self, conn):
        self.conn = conn

    def top_productos(self, limite: int, desde, hasta) -> list[dict]:
        """Productos por unidades entregadas. Desempate fijo: más ingresos y, si aún empatan, el id menor."""
        return self.conn.execute(
            f"""
            SELECT d.producto_id, p.nombre, c.nombre AS categoria,
                   SUM(d.cantidad)::int AS unidades,
                   COUNT(DISTINCT d.pedido_id)::int AS pedidos,
                   SUM(d.cantidad * d.precio_unitario_historico) AS ingresos
            FROM detalle_pedido d
            JOIN pedidos ped ON ped.id = d.pedido_id
            JOIN productos p ON p.id = d.producto_id
            JOIN categorias c ON c.id = p.categoria_id
            WHERE ped.estado = 'ENTREGADO' {_PERIODO}
            GROUP BY d.producto_id, p.nombre, c.nombre
            ORDER BY unidades DESC, ingresos DESC, d.producto_id ASC
            LIMIT %(limite)s
            """,
            {"limite": limite, "desde": desde, "hasta": hasta},
        ).fetchall()

    def resumen(self, desde, hasta) -> dict:
        """Totales del período: pedidos, ventas entregadas y unidades entregadas."""
        pedidos = self.conn.execute(
            f"""
            SELECT COUNT(*)::int AS pedidos_totales,
                   COUNT(*) FILTER (WHERE ped.estado = 'ENTREGADO')::int AS pedidos_entregados,
                   COALESCE(SUM(ped.total) FILTER (WHERE ped.estado = 'ENTREGADO'), 0) AS ventas_entregadas
            FROM pedidos ped
            WHERE TRUE {_PERIODO}
            """,
            {"desde": desde, "hasta": hasta},
        ).fetchone()
        unidades = self.conn.execute(
            f"""
            SELECT COALESCE(SUM(d.cantidad), 0)::int AS unidades_entregadas
            FROM detalle_pedido d
            JOIN pedidos ped ON ped.id = d.pedido_id
            WHERE ped.estado = 'ENTREGADO' {_PERIODO}
            """,
            {"desde": desde, "hasta": hasta},
        ).fetchone()
        return {**pedidos, **unidades}


def get_repositorio_estadisticas(conn=Depends(get_conexion)) -> RepositorioEstadisticas:
    return RepositorioEstadisticas(conn)
