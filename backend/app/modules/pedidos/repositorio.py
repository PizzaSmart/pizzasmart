"""Consultas SQL de pedidos (T2-09). El guardado es atómico: o entra todo o no entra nada."""
from datetime import date

from fastapi import Depends

from app.core.database import get_conexion


class RepositorioPedidos:
    def __init__(self, conn):
        self.conn = conn

    # ---- lectura para validar el carrito -------------------------------------------------
    def variantes_para_pedido(self, pares: list[tuple[int, int]]) -> list[dict]:
        """Datos ACTUALES de cada (producto, variante) pedida.

        Solo devuelve las combinaciones que existen (la variante debe pertenecer al producto).
        `FOR SHARE` bloquea esas filas hasta terminar la transacción: nadie puede cambiar el
        precio entre que se valida y se guarda el pedido.
        """
        return self.conn.execute(
            """
            SELECT p.id AS producto_id, p.nombre AS nombre_producto, p.precio_base,
                   p.activo AS producto_activo, p.disponible,
                   c.activo AS categoria_activa,
                   v.id AS variante_id, v.nombre_variante, v.precio_adicional,
                   v.activo AS variante_activa
            FROM unnest(%s::int[], %s::int[]) AS t(producto_id, variante_id)
            JOIN productos p ON p.id = t.producto_id
            JOIN variantes_producto v ON v.id = t.variante_id AND v.producto_id = p.id
            JOIN categorias c ON c.id = p.categoria_id
            ORDER BY p.id, v.id
            FOR SHARE OF p, v
            """,
            ([p for p, _ in pares], [v for _, v in pares]),
        ).fetchall()

    def cupon_activo(self, codigo: str) -> dict | None:
        return self.conn.execute(
            "SELECT codigo, porcentaje FROM cupones WHERE codigo = %s AND activo", (codigo,)
        ).fetchone()

    def zonas_activas(self) -> list[dict]:
        return self.conn.execute(
            "SELECT id, nombre, km_min, km_max, precio FROM zonas_envio WHERE activo ORDER BY km_min"
        ).fetchall()

    # ---- escritura transaccional --------------------------------------------------------
    def crear_pedido(self, pedido: dict, lineas: list[dict]) -> dict:
        """Guarda el pedido y todas sus líneas en UNA transacción.

        `pedido` trae: usuario_id, nombre_cliente, email_cliente, telefono_cliente, tipo_entrega,
        direccion_envio, zona_envio_id, metodo_pago, subtotal, cupon_codigo, cupon_porcentaje,
        descuento, costo_envio, total.
        Cada línea trae: producto_id, variante_id, cantidad, precio_unitario,
        nombre_producto, nombre_variante (se guardan como precio y nombres históricos).
        Si algo falla (FK, CHECK, caída de la conexión) se hace rollback y no queda nada.
        """
        try:
            fila = self.conn.execute(
                """
                INSERT INTO pedidos (usuario_id, nombre_cliente, email_cliente, telefono_cliente,
                                     tipo_entrega, direccion_envio, zona_envio_id, metodo_pago, estado,
                                     subtotal, cupon_codigo, cupon_porcentaje, descuento,
                                     costo_envio, total)
                VALUES (%(usuario_id)s, %(nombre_cliente)s, %(email_cliente)s, %(telefono_cliente)s,
                        %(tipo_entrega)s, %(direccion_envio)s, %(zona_envio_id)s, %(metodo_pago)s,
                        'PENDIENTE', %(subtotal)s, %(cupon_codigo)s, %(cupon_porcentaje)s, %(descuento)s,
                        %(costo_envio)s, %(total)s)
                RETURNING id
                """,
                pedido,
            ).fetchone()
            pedido_id = fila["id"]
            for linea in lineas:
                self.conn.execute(
                    """
                    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, cantidad,
                                                precio_unitario_historico,
                                                nombre_producto_historico, nombre_variante_historico)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        pedido_id,
                        linea["producto_id"],
                        linea["variante_id"],
                        linea["cantidad"],
                        linea["precio_unitario"],
                        linea["nombre_producto"],
                        linea["nombre_variante"],
                    ),
                )
            self.conn.commit()
        except Exception:
            self.conn.rollback()
            raise
        return {"id": pedido_id}

    # ---- lectura de pedidos ya guardados -----------------------------------------------
    def obtener(self, pedido_id: int) -> dict | None:
        return self.conn.execute(
            """
            SELECT p.id, p.usuario_id, p.nombre_cliente, p.email_cliente, p.telefono_cliente,
                   p.direccion_envio, p.estado, p.tipo_entrega, z.nombre AS zona_envio,
                   p.metodo_pago, p.cupon_codigo, p.cupon_porcentaje, p.subtotal, p.descuento,
                   p.costo_envio, p.total, p.creado_en, p.actualizado_en
            FROM pedidos p
            LEFT JOIN zonas_envio z ON z.id = p.zona_envio_id
            WHERE p.id = %s
            """,
            (pedido_id,),
        ).fetchone()

    def lineas_de(self, pedido_id: int) -> list[dict]:
        return self.conn.execute(
            """
            SELECT producto_id, variante_id, cantidad,
                   precio_unitario_historico AS precio_unitario,
                   nombre_producto_historico AS nombre_producto,
                   nombre_variante_historico AS nombre_variante
            FROM detalle_pedido WHERE pedido_id = %s ORDER BY id
            """,
            (pedido_id,),
        ).fetchall()

    def listar_de_usuario(self, usuario_id: int) -> list[dict]:
        return self.conn.execute(
            """
            SELECT p.id, p.estado, p.creado_en, p.tipo_entrega, p.total,
                   COALESCE(SUM(d.cantidad), 0)::int AS unidades
            FROM pedidos p
            LEFT JOIN detalle_pedido d ON d.pedido_id = p.id
            WHERE p.usuario_id = %s
            GROUP BY p.id
            ORDER BY p.creado_en DESC, p.id DESC
            """,
            (usuario_id,),
        ).fetchall()

    # ---- tablero del personal (T3-11, T3-12) ---------------------------------------------
    def listar(self, estado: str | None, desde: date | None, hasta: date | None, limite: int) -> list[dict]:
        """Pedidos de todos los clientes, filtrados por estado y por fecha de creación (inclusive)."""
        return self.conn.execute(
            """
            SELECT p.id, p.estado, p.creado_en, p.actualizado_en, p.tipo_entrega, p.total,
                   p.nombre_cliente, COALESCE(SUM(d.cantidad), 0)::int AS unidades
            FROM pedidos p
            LEFT JOIN detalle_pedido d ON d.pedido_id = p.id
            WHERE (%(estado)s::text IS NULL OR p.estado = %(estado)s::text)
              AND (%(desde)s::date IS NULL OR p.creado_en >= %(desde)s::date)
              AND (%(hasta)s::date IS NULL OR p.creado_en < %(hasta)s::date + 1)
            GROUP BY p.id
            ORDER BY p.creado_en DESC, p.id DESC
            LIMIT %(limite)s
            """,
            {"estado": estado, "desde": desde, "hasta": hasta, "limite": limite},
        ).fetchall()

    def cambiar_estado(self, pedido_id: int, actual: str, nuevo: str) -> bool:
        """Pasa el pedido de `actual` a `nuevo` y renueva actualizado_en.

        El `AND estado = actual` evita pisar un cambio hecho por otra persona entre la lectura y
        la escritura: si el estado ya no es `actual` no se toca nada y devuelve False.
        """
        try:
            fila = self.conn.execute(
                """
                UPDATE pedidos SET estado = %s, actualizado_en = now()
                WHERE id = %s AND estado = %s
                RETURNING id
                """,
                (nuevo, pedido_id, actual),
            ).fetchone()
            self.conn.commit()
        except Exception:
            self.conn.rollback()
            raise
        return fila is not None


def get_repositorio_pedidos(conn=Depends(get_conexion)) -> RepositorioPedidos:
    return RepositorioPedidos(conn)
