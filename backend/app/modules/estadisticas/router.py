"""GET /admin/estadisticas/productos-mas-vendidos · top de productos por unidades entregadas (T4-10).

Solo ADMIN (en el mockup «Estadísticas» es «SOLO ADMINISTRADOR»; el empleado ve «Acceso denegado»).
"""
from datetime import date

from fastapi import APIRouter, Depends, Query

from app.modules.auth.dependencias import requiere_roles
from app.modules.estadisticas import servicio
from app.modules.estadisticas.esquemas import EstadisticasProductos
from app.modules.estadisticas.repositorio import RepositorioEstadisticas, get_repositorio_estadisticas

router = APIRouter(
    prefix="/admin/estadisticas",
    tags=["admin-estadisticas"],
    dependencies=[Depends(requiere_roles("ADMIN"))],
)


@router.get("/productos-mas-vendidos", response_model=EstadisticasProductos)
def productos_mas_vendidos(
    limite: int = Query(default=5, ge=1, le=20, description="Cuántos productos devolver (el mockup muestra 5)"),
    desde: date | None = Query(default=None, description="Desde esta fecha de creación del pedido (YYYY-MM-DD, inclusive)"),
    hasta: date | None = Query(default=None, description="Hasta esta fecha de creación del pedido (YYYY-MM-DD, inclusive)"),
    repo: RepositorioEstadisticas = Depends(get_repositorio_estadisticas),
):
    """Top por unidades de pedidos ENTREGADO, con los KPIs del panel (ventas, ticket promedio, unidades).

    Sin pedidos entregados responde 200 con `productos: []` y el resumen en ceros (el frontend muestra el
    estado vacío). Empates: más ingresos y, si aún empatan, el id menor.
    """
    servicio.validar_periodo(desde, hasta)
    return servicio.armar(repo.top_productos(limite, desde, hasta), repo.resumen(desde, hasta), limite, desde, hasta)
