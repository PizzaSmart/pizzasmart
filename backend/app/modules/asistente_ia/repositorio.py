"""Datos reales que la IA necesita para no inventar: pizzas disponibles y tarifas de domicilio."""
from fastapi import Depends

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


def get_repositorio_asistente(conn=Depends(get_conexion)) -> RepositorioAsistente:
    return RepositorioAsistente(conn)
