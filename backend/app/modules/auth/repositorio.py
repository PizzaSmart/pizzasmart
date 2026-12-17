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

    def actualizar_email(self, usuario_id: int, email: str) -> dict:
        """Cambia el correo (ya en minúsculas) y devuelve el usuario público actualizado."""
        return self.conn.execute(
            "UPDATE usuarios SET email = %s WHERE id = %s RETURNING id, nombre, email, rol, activo",
            (email, usuario_id),
        ).fetchone()

    def fijar_contexto_auditoria(self, usuario_id: int | None, ip: str | None, user_agent: str | None) -> None:
        """T2-22: deja quién/desde dónde en la conexión; los triggers de `auditoria` lo leen.

        Es de sesión (la conexión vive una sola petición). Sin dato se guarda cadena vacía → NULL.
        """
        self.conn.execute(
            "SELECT set_config('app.usuario_id', %s, false), set_config('app.ip', %s, false),"
            " set_config('app.user_agent', %s, false)",
            ("" if usuario_id is None else str(usuario_id), ip or "", user_agent or ""),
        )


def get_repositorio_usuarios(conn=Depends(get_conexion)) -> RepositorioUsuarios:
    return RepositorioUsuarios(conn)
