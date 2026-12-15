"""Datos reales que la IA necesita para no inventar: pizzas disponibles y tarifas de domicilio."""
from fastapi import Depends
from psycopg import errors as psycopg_errors

from app.core.database import get_conexion
from app.modules.recomendaciones.repositorio import SQL_CANDIDATOS


class RepositorioAsistente:
    def __init__(self, conn):
        self.conn = conn

    def pizzas(self) -> list[dict]:
        """Las mismas pizzas que puede recomendar el chat: activas, disponibles y con tamaños activos."""
        return self.conn.execute(SQL_CANDIDATOS).fetchall()

    def zonas_envio(self) -> list[dict]:
        return self.conn.execute(
            "SELECT nombre, km_min, km_max, precio FROM zonas_envio WHERE activo ORDER BY km_min"
        ).fetchall()

    def local(self) -> dict | None:
        """Nombre y dirección del local (los que el administrador guarda en la pestaña «Local»). None si aún no hay."""
        try:
            return self.conn.execute("SELECT nombre, direccion FROM configuracion_local WHERE id = 1").fetchone()
        except psycopg_errors.UndefinedTable:  # todavía no se aplicó la migración del Sprint 4
            self.conn.rollback()
            return None


def get_repositorio_asistente(conn=Depends(get_conexion)) -> RepositorioAsistente:
    return RepositorioAsistente(conn)
