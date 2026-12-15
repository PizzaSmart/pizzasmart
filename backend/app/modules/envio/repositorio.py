"""Consultas SQL de las zonas de envío (T4-26)."""
from fastapi import Depends
from psycopg import errors as pg

from app.core.database import get_conexion
from app.core.errores import Conflicto, DatosInvalidos

_COLUMNAS = "z.id, z.nombre, z.km_min, z.km_max, z.precio, z.activo"
_TIENE_PEDIDOS = "EXISTS (SELECT 1 FROM pedidos p WHERE p.zona_envio_id = z.id) AS tiene_pedidos"


class RepositorioEnvio:
    def __init__(self, conn):
        self.conn = conn

    def listar_activas(self) -> list[dict]:
        return self.conn.execute(
            "SELECT id, nombre, km_min, km_max, precio FROM zonas_envio WHERE activo ORDER BY km_min, id"
        ).fetchall()

    def listar_todas(self) -> list[dict]:
        return self.conn.execute(
            f"SELECT {_COLUMNAS}, {_TIENE_PEDIDOS} FROM zonas_envio z ORDER BY z.km_min, z.id"
        ).fetchall()

    def obtener(self, zona_id: int) -> dict | None:
        return self.conn.execute(
            f"SELECT {_COLUMNAS}, {_TIENE_PEDIDOS} FROM zonas_envio z WHERE z.id = %s", (zona_id,)
        ).fetchone()

    def guardar(self, zona_id: int | None, datos: dict, validar) -> int:
        """Crea (zona_id None) o reemplaza una zona. `validar(otras)` revisa las reglas con las demás zonas.

        Se bloquea la tabla mientras se valida, así dos administradores no pueden crear zonas que se crucen
        al mismo tiempo. La restricción de la BD (T4-25) es la última barrera.
        """
        try:
            self.conn.execute("LOCK TABLE zonas_envio IN SHARE ROW EXCLUSIVE MODE")
            otras = [z for z in self.conn.execute(
                "SELECT id, nombre, km_min, km_max, activo FROM zonas_envio").fetchall() if z["id"] != zona_id]
            validar(otras)
            if zona_id is None:
                zona_id = self.conn.execute(
                    "INSERT INTO zonas_envio (nombre, km_min, km_max, precio, activo)"
                    " VALUES (%(nombre)s, %(km_min)s, %(km_max)s, %(precio)s, %(activo)s) RETURNING id", datos
                ).fetchone()["id"]
            else:
                self.conn.execute(
                    "UPDATE zonas_envio SET nombre = %(nombre)s, km_min = %(km_min)s, km_max = %(km_max)s,"
                    " precio = %(precio)s, activo = %(activo)s WHERE id = %(id)s", {**datos, "id": zona_id})
            self.conn.commit()
            return zona_id
        except pg.ExclusionViolation as exc:
            self.conn.rollback()
            raise DatosInvalidos("La zona se cruza con otra zona activa.") from exc
        except pg.UniqueViolation as exc:
            self.conn.rollback()
            raise Conflicto("Ya existe una zona con ese nombre.") from exc
        except pg.CheckViolation as exc:
            self.conn.rollback()
            raise DatosInvalidos("Los kilómetros o la tarifa no son válidos.") from exc
        except Exception:
            self.conn.rollback()
            raise


def get_repositorio_envio(conn=Depends(get_conexion)) -> RepositorioEnvio:
    return RepositorioEnvio(conn)
