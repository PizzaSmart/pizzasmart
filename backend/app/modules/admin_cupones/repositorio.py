"""Consultas SQL de la administración de cupones (tabla `cupones`)."""
from fastapi import Depends
from psycopg import errors as pg

from app.core.database import get_conexion
from app.core.errores import Conflicto

_SELECT = """
    SELECT c.id, c.codigo, c.porcentaje, c.activo,
           (SELECT count(*) FROM pedidos p WHERE p.cupon_codigo = c.codigo)::int AS usos
    FROM cupones c
"""


class RepositorioCupones:
    def __init__(self, conn):
        self.conn = conn

    def listar(self) -> list[dict]:
        return self.conn.execute(_SELECT + " ORDER BY c.activo DESC, c.codigo").fetchall()

    def obtener(self, cupon_id: int) -> dict | None:
        return self.conn.execute(_SELECT + " WHERE c.id = %s", (cupon_id,)).fetchone()

    def crear(self, codigo: str, porcentaje: int, activo: bool) -> int:
        try:
            fila = self.conn.execute(
                "INSERT INTO cupones (codigo, porcentaje, activo) VALUES (%s, %s, %s) RETURNING id",
                (codigo, porcentaje, activo),
            ).fetchone()
            self.conn.commit()
        except pg.UniqueViolation as exc:
            self.conn.rollback()
            raise Conflicto("Ya existe un cupón con ese código.",
                            [{"campo": "codigo", "mensaje": "Ya existe un cupón con ese código."}]) from exc
        return fila["id"]

    def actualizar(self, cupon_id: int, porcentaje: int | None, activo: bool | None) -> bool:
        """Cambia solo lo recibido (None = se deja igual)."""
        fila = self.conn.execute(
            """
            UPDATE cupones SET porcentaje = COALESCE(%s::smallint, porcentaje),
                               activo = COALESCE(%s::boolean, activo)
            WHERE id = %s RETURNING id
            """,
            (porcentaje, activo, cupon_id),
        ).fetchone()
        self.conn.commit()
        return fila is not None

    def eliminar(self, cupon_id: int) -> None:
        self.conn.execute("DELETE FROM cupones WHERE id = %s", (cupon_id,))
        self.conn.commit()


def get_repositorio_cupones(conn=Depends(get_conexion)) -> RepositorioCupones:
    return RepositorioCupones(conn)
