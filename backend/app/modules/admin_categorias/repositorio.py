"""Consultas SQL de las categorías (T4-32)."""
from fastapi import Depends
from psycopg import errors as pg

from app.core.database import get_conexion
from app.core.errores import Conflicto

_SELECT = """
    SELECT c.id, c.nombre, c.descripcion, c.orden, c.activo,
           (SELECT count(*) FROM productos p WHERE p.categoria_id = c.id)::int AS total_productos
    FROM categorias c
"""
MENSAJE_NOMBRE = "Ya existe una categoría con ese nombre."


class RepositorioCategorias:
    def __init__(self, conn):
        self.conn = conn

    def listar(self) -> list[dict]:
        return self.conn.execute(_SELECT + " ORDER BY c.orden, c.nombre, c.id").fetchall()

    def obtener(self, categoria_id: int) -> dict | None:
        return self.conn.execute(_SELECT + " WHERE c.id = %s", (categoria_id,)).fetchone()

    def guardar(self, categoria_id: int | None, datos: dict) -> int:
        try:
            self.conn.execute("LOCK TABLE categorias IN SHARE ROW EXCLUSIVE MODE")
            repetida = self.conn.execute(
                "SELECT 1 FROM categorias WHERE lower(nombre) = lower(%s) AND id IS DISTINCT FROM %s",
                (datos["nombre"], categoria_id)).fetchone()
            if repetida:
                raise Conflicto(MENSAJE_NOMBRE)
            if categoria_id is None:
                categoria_id = self.conn.execute(
                    "INSERT INTO categorias (nombre, descripcion, orden, activo)"
                    " VALUES (%(nombre)s, %(descripcion)s, %(orden)s, %(activo)s) RETURNING id", datos
                ).fetchone()["id"]
            else:
                self.conn.execute(
                    "UPDATE categorias SET nombre = %(nombre)s, descripcion = %(descripcion)s, orden = %(orden)s,"
                    " activo = %(activo)s WHERE id = %(id)s", {**datos, "id": categoria_id})
            self.conn.commit()
            return categoria_id
        except pg.UniqueViolation as exc:
            self.conn.rollback()
            raise Conflicto(MENSAJE_NOMBRE) from exc
        except Exception:
            self.conn.rollback()
            raise

    def eliminar(self, categoria_id: int) -> None:
        try:
            self.conn.execute("DELETE FROM categorias WHERE id = %s", (categoria_id,))
            self.conn.commit()
        except pg.ForeignKeyViolation as exc:  # un producto la usa (carrera entre la lectura y el borrado)
            self.conn.rollback()
            raise Conflicto("La categoría tiene productos; muévelos o desactívala.") from exc
        except Exception:
            self.conn.rollback()
            raise


def get_repositorio_categorias(conn=Depends(get_conexion)) -> RepositorioCategorias:
    return RepositorioCategorias(conn)
