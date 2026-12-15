"""T4-10 · Estadísticas de productos más vendidos: reglas del servicio y la API por HTTP (sin PostgreSQL).

La consulta SQL real se prueba contra PostgreSQL en test_estadisticas_bd.py.
"""
from datetime import date
from decimal import Decimal

import pytest

from app.core.errores import DatosInvalidos
from app.modules.estadisticas import servicio
from app.modules.estadisticas.repositorio import get_repositorio_estadisticas
from tests.fakes import Entorno

URL = "/api/v1/admin/estadisticas/productos-mas-vendidos"


# ------------------------------------------------------------------ servicio (sin HTTP)
def resumen(**c):
    base = {"ventas_entregadas": Decimal("465900"), "pedidos_totales": 6, "pedidos_entregados": 4, "unidades_entregadas": 11}
    base.update(c)
    return base


def test_ticket_promedio_redondea_a_pesos_enteros_mitad_hacia_arriba():
    assert servicio.ticket_promedio(Decimal("465900"), 4) == Decimal("116475")
    assert servicio.ticket_promedio(Decimal("100001"), 2) == Decimal("50001")  # 50000,5 sube
    assert servicio.ticket_promedio(Decimal("100000"), 3) == Decimal("33333")


def test_ticket_promedio_sin_pedidos_entregados_es_cero():
    assert servicio.ticket_promedio(Decimal(0), 0) == Decimal(0)


def test_armar_numera_las_posiciones_desde_uno_y_calcula_el_ticket():
    filas = [{"producto_id": 1, "nombre": "Pamplona", "categoria": "Especiales", "unidades": 3, "pedidos": 2, "ingresos": Decimal("132700")},
             {"producto_id": 4, "nombre": "Margarita", "categoria": "Clásicas", "unidades": 3, "pedidos": 1, "ingresos": Decimal("98700")}]
    r = servicio.armar(filas, resumen(), 5, None, None)
    assert [(p["posicion"], p["nombre"]) for p in r["productos"]] == [(1, "Pamplona"), (2, "Margarita")]
    assert r["resumen"]["ticket_promedio"] == Decimal("116475") and r["resumen"]["unidades_entregadas"] == 11
    assert r["criterio"] == "Unidades de pedidos en estado ENTREGADO" and r["limite"] == 5


def test_armar_sin_ventas_devuelve_lista_vacia_y_ceros():
    r = servicio.armar([], resumen(ventas_entregadas=Decimal(0), pedidos_entregados=0, unidades_entregadas=0), 5, None, None)
    assert r["productos"] == [] and r["resumen"]["ticket_promedio"] == Decimal(0)


def test_periodo_invertido_es_error_y_los_demas_casos_pasan():
    with pytest.raises(DatosInvalidos):
        servicio.validar_periodo(date(2026, 11, 12), date(2026, 11, 10))
    servicio.validar_periodo(None, None)
    servicio.validar_periodo(date(2026, 11, 12), None)
    servicio.validar_periodo(date(2026, 11, 12), date(2026, 11, 12))  # el mismo día es válido


# ------------------------------------------------------------------ API (HTTP, repo en memoria)
class RepoEstadisticasFalso:
    """Devuelve filas fijas y recuerda con qué parámetros lo llamaron."""

    def __init__(self, filas=None, resumen_fila=None):
        self.filas = filas if filas is not None else [
            {"producto_id": 1, "nombre": "Pamplona", "categoria": "Especiales", "unidades": 3, "pedidos": 2, "ingresos": Decimal("132700.00")},
            {"producto_id": 4, "nombre": "Margarita", "categoria": "Clásicas", "unidades": 3, "pedidos": 1, "ingresos": Decimal("98700.00")},
        ]
        self.resumen_fila = resumen_fila or resumen()
        self.llamadas = []

    def top_productos(self, limite, desde, hasta):
        self.llamadas.append((limite, desde, hasta))
        return self.filas[:limite]

    def resumen(self, desde, hasta):
        return self.resumen_fila


@pytest.fixture
def e():
    entorno = Entorno()
    entorno.estadisticas = RepoEstadisticasFalso()
    entorno.cliente.app.dependency_overrides[get_repositorio_estadisticas] = lambda: entorno.estadisticas
    entorno.admin = entorno.login("admin@pizzasmart.co", "Admin123*")
    entorno.empleado = entorno.login("empleado@pizzasmart.co", "Empleado123*")
    entorno.comprador = entorno.login()
    return entorno


def test_sin_sesion_da_401_y_cliente_o_empleado_reciben_403(e):
    r = e.cliente.get(URL)
    assert r.status_code == 401 and r.json()["error"]["codigo"] == "NO_AUTENTICADO"
    for h in (e.comprador, e.empleado):
        r = e.cliente.get(URL, headers=h)
        assert r.status_code == 403 and r.json()["error"]["codigo"] == "SIN_PERMISO"
    assert e.estadisticas.llamadas == []  # ni siquiera se consultó


def test_admin_recibe_el_top_y_los_kpis(e):
    r = e.cliente.get(URL, headers=e.admin)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["limite"] == 5 and d["desde"] is None and d["hasta"] is None
    assert d["productos"][0] == {"posicion": 1, "producto_id": 1, "nombre": "Pamplona", "categoria": "Especiales",
                                 "unidades": 3, "pedidos": 2, "ingresos": 132700.0}
    assert d["resumen"] == {"ventas_entregadas": 465900.0, "pedidos_totales": 6, "pedidos_entregados": 4,
                            "ticket_promedio": 116475.0, "unidades_entregadas": 11}


def test_el_limite_y_las_fechas_llegan_al_repositorio(e):
    r = e.cliente.get(URL, params={"limite": 1, "desde": "2026-11-10", "hasta": "2026-11-12"}, headers=e.admin)
    assert r.status_code == 200 and len(r.json()["productos"]) == 1
    assert e.estadisticas.llamadas == [(1, date(2026, 11, 10), date(2026, 11, 12))]
    assert r.json()["desde"] == "2026-11-10" and r.json()["hasta"] == "2026-11-12"


def test_sin_ventas_responde_200_con_lista_vacia(e):
    e.estadisticas = RepoEstadisticasFalso(filas=[], resumen_fila=resumen(
        ventas_entregadas=Decimal(0), pedidos_totales=2, pedidos_entregados=0, unidades_entregadas=0))
    r = e.cliente.get(URL, headers=e.admin)
    assert r.status_code == 200 and r.json()["productos"] == [] and r.json()["resumen"]["ticket_promedio"] == 0.0


@pytest.mark.parametrize("params", [
    {"limite": 0}, {"limite": 21}, {"limite": -1}, {"limite": "cinco"},
    {"desde": "ayer"}, {"hasta": "2026-13-45"}, {"desde": "2026-11-12", "hasta": "2026-11-10"},
])
def test_parametros_invalidos_dan_422_sin_consultar(e, params):
    r = e.cliente.get(URL, params=params, headers=e.admin)
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "DATOS_INVALIDOS"
    assert e.estadisticas.llamadas == []
