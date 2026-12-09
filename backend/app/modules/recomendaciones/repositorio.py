"""Consultas SQL del asistente de recomendaciones (HU-09)."""
from fastapi import Depends

from app.core.database import get_conexion

# Pizzas que se pueden pedir hoy: producto activo y disponible, de categoría activa y con al
# menos un tamaño activo. Las unidades vendidas cuentan SOLO pedidos ENTREGADO (criterio 3).
SQL_CANDIDATOS = """
    WITH vendidas AS (
        SELECT d.producto_id, SUM(d.cantidad)::int AS unidades
          FROM detalle_pedido d
          JOIN pedidos pe ON pe.id = d.pedido_id
         WHERE pe.estado = 'ENTREGADO'
         GROUP BY d.producto_id
    )
    SELECT p.id AS producto_id, p.nombre, p.imagen_url,
           c.nombre AS categoria, c.orden AS orden_categoria,
           COALESCE(vd.unidades, 0) AS unidades_entregadas,
           (SELECT json_agg(json_build_object(
                       'id', v.id, 'nombre', v.nombre_variante, 'diametro_cm', v.diametro_cm,
                       'precio', (p.precio_base + v.precio_adicional)::text) ORDER BY v.precio_adicional, v.id)
              FROM variantes_producto v
             WHERE v.producto_id = p.id AND v.activo) AS variantes,
           COALESCE((SELECT json_agg(i.nombre ORDER BY i.nombre)
                       FROM productos_ingredientes pi
                       JOIN ingredientes i ON i.id = pi.ingrediente_id
                      WHERE pi.producto_id = p.id), '[]'::json) AS ingredientes
      FROM productos p
      JOIN categorias c ON c.id = p.categoria_id
      LEFT JOIN vendidas vd ON vd.producto_id = p.id
     WHERE p.activo AND p.disponible AND c.activo
       AND EXISTS (SELECT 1 FROM variantes_producto v WHERE v.producto_id = p.id AND v.activo)
     ORDER BY c.orden, p.nombre, p.id
"""


class RepositorioRecomendaciones:
    def __init__(self, conn):
        self.conn = conn

    def candidatos(self) -> list[dict]:
        """Pizzas elegibles con sus tamaños (precio real), ingredientes y unidades entregadas."""
        # El precio viaja como texto ('38900.00') para convertirlo a Decimal sin redondeos.
        return self.conn.execute(SQL_CANDIDATOS).fetchall()


def get_repositorio_recomendaciones(conn=Depends(get_conexion)) -> RepositorioRecomendaciones:
    return RepositorioRecomendaciones(conn)
