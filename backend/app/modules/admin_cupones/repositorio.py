"""Consultas SQL de los cupones (T4-34)."""
from fastapi import Depends
from psycopg import errors as pg

from app.core.database import get_conexion
from app.core.errores import Conflicto

_SELECT = """
    SELECT c.id, c.codigo, c.porcentaje, c.activo,
           (SELECT count(*) FROM pedidos p WHERE upper(p.cupon_codigo) = c.codigo)::int AS veces_usado
    FROM cupones c
"""
MENSAJE_CODIGO = "Ya existe un cupón con ese código."


class RepositorioCupones:
    def __init__(self, conn):
        self.conn = conn

    def listar(self) -> list[dict]:
        return self.conn.execute(_SELECT + " ORDER BY c.activo DESC, c.codigo").fetchall()

    def obtener(self, cupon_id: int) -> dict | None:
        return self.conn.execute(_SELECT + " WHERE c.id = %s", (cupon_id,)).fetchone()

    def activo_por_codigo(self, codigo: str) -> dict | None:
        return self.conn.execute(
            "SELECT codigo, porcentaje FROM cupones WHERE codigo = %s AND activo", (codigo,)).fetchone()

    def crear(self, datos: dict) -> int:
        try:
            cupon_id = self.conn.execute(
                "INSERT INTO cupones (codigo, porcentaje, activo) VALUES (%(codigo)s, %(porcentaje)s, %(activo)s)"
                " RETURNING id", datos).fetchone()["id"]
            self.conn.commit()
            return cupon_id
        except pg.UniqueViolation as exc:
            self.conn.rollback()
            raise Conflicto(MENSAJE_CODIGO) from exc
        except Exception:
            self.conn.rollback()
            raise

    def cambiar(self, cupon_id: int, cambios: dict) -> None:
        if not cambios:
            return
        columnas = ", ".join(f"{c} = %({c})s" for c in cambios)  # solo columnas conocidas (validadas por el esquema)
        try:
            self.conn.execute(f"UPDATE cupones SET {columnas} WHERE id = %(id)s", {**cambios, "id": cupon_id})
            self.conn.commit()
        except Exception:
            self.conn.rollback()
            raise

    def eliminar(self, cupon_id: int) -> None:
        try:
            self.conn.execute("DELETE FROM cupones WHERE id = %s", (cupon_id,))
            self.conn.commit()
        except Exception:
            self.conn.rollback()
            raise


def get_repositorio_cupones(conn=Depends(get_conexion)) -> RepositorioCupones:
    return RepositorioCupones(conn)
