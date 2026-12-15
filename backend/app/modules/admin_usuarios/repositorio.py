"""Consultas SQL de la gestión de usuarios (T4-36)."""
from fastapi import Depends
from psycopg import errors as pg

from app.core.database import get_conexion
from app.core.errores import Conflicto

_COLUMNAS = "id, nombre, email, rol, activo, creado_en"  # sin password_hash, a propósito


class RepositorioUsuariosAdmin:
    def __init__(self, conn):
        self.conn = conn

    def listar(self, rol: str | None, activo: bool | None) -> list[dict]:
        condiciones, params = [], []
        if rol:
            condiciones.append("rol = %s")
            params.append(rol)
        if activo is not None:
            condiciones.append("activo = %s")
            params.append(activo)
        consulta = f"SELECT {_COLUMNAS} FROM usuarios"
        if condiciones:
            consulta += " WHERE " + " AND ".join(condiciones)
        return self.conn.execute(consulta + " ORDER BY CASE rol WHEN 'ADMIN' THEN 0 WHEN 'EMPLEADO' THEN 1 ELSE 2 END,"
                                 " nombre, id", params).fetchall()

    def obtener(self, usuario_id: int) -> dict | None:
        return self.conn.execute(f"SELECT {_COLUMNAS} FROM usuarios WHERE id = %s", (usuario_id,)).fetchone()

    def crear(self, nombre: str, email: str, password_hash: str, rol: str) -> int:
        try:
            nuevo = self.conn.execute(
                "INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES (%s, %s, %s, %s) RETURNING id",
                (nombre, email, password_hash, rol)).fetchone()["id"]
            self.conn.commit()
            return nuevo
        except pg.UniqueViolation as exc:
            self.conn.rollback()
            raise Conflicto("Ya existe una cuenta con ese correo.") from exc
        except Exception:
            self.conn.rollback()
            raise

    def cambiar(self, usuario_id: int, cambios: dict) -> None:
        if not cambios:
            return
        columnas = ", ".join(f"{c} = %({c})s" for c in cambios)  # solo nombre, rol y activo (validado por el esquema)
        try:
            self.conn.execute(f"UPDATE usuarios SET {columnas} WHERE id = %(id)s", {**cambios, "id": usuario_id})
            self.conn.commit()
        except Exception:
            self.conn.rollback()
            raise


def get_repositorio_usuarios_admin(conn=Depends(get_conexion)) -> RepositorioUsuariosAdmin:
    return RepositorioUsuariosAdmin(conn)
