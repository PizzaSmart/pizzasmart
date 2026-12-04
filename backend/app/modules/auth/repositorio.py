"""Consultas SQL de usuarios."""
from fastapi import Depends

from app.core.database import get_conexion


class RepositorioUsuarios:
    def __init__(self, conn):
        self.conn = conn

    def por_email(self, email: str) -> dict | None:
        return self.conn.execute(
            """
            SELECT id, nombre, email, password_hash, rol, activo
            FROM usuarios
            WHERE email = %s
            """,
            (email,),
        ).fetchone()

    def por_id(self, usuario_id: int) -> dict | None:
        return self.conn.execute(
            "SELECT id, nombre, email, password_hash, rol, activo FROM usuarios WHERE id = %s",
            (usuario_id,),
        ).fetchone()

    def crear(self, nombre: str, email: str, password_hash: str, rol: str) -> dict:
        """Inserta un usuario. El email ya llega en minúsculas (lo exige un CHECK)."""
        return self.conn.execute(
            """
            INSERT INTO usuarios (nombre, email, password_hash, rol)
            VALUES (%s, %s, %s, %s)
            RETURNING id, nombre, email, rol, activo
            """,
            (nombre, email, password_hash, rol),
        ).fetchone()

    def actualizar_hash(self, usuario_id: int, password_hash: str) -> None:
        self.conn.execute(
            "UPDATE usuarios SET password_hash = %s WHERE id = %s", (password_hash, usuario_id)
        )


def get_repositorio_usuarios(conn=Depends(get_conexion)) -> RepositorioUsuarios:
    return RepositorioUsuarios(conn)
