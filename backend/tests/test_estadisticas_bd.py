"""T4-10 · Estadísticas de productos más vendidos contra PostgreSQL real (esquema.sql + datos_demo.sql).

Se saltan si no existe TEST_DATABASE_URL. Reutilizan las fixtures de test_pedidos_bd.py (esquema temporal,
cuentas demo y el seed del mockup: PS-1044 … PS-1050).

Pedidos ENTREGADO del seed (los únicos que cuentan): PS-1044, PS-1046, PS-1047 y PS-1048.
  Pamplona 3 u. ($132.700) · Margarita 3 u. ($98.700) · Cuatro quesos 2 u. ($99.800) · Vegetariana 2 u. ($73.800) · Diablo 1 u. ($40.900)
  ventas entregadas $465.900 · ticket promedio $116.475 (465.900 / 4) · 11 unidades entregadas · 6 pedidos en total
"""
import pytest

from app.main import PREFIJO_API
from tests.test_pedidos_bd import URL, _login, api, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
ADMIN = ("admin@pizzasmart.co", "Admin123*")
EMPLEADO = ("empleado@pizzasmart.co", "Empleado123*")
RUTA = f"{PREFIJO_API}/admin/estadisticas/productos-mas-vendidos"


def _top(api, **params):
    r = api.get(RUTA, params=params, headers=_login(api, *ADMIN))
    assert r.status_code == 200, r.text
    return r.json()


def _resumen_tabla(d):
    return [(p["nombre"], p["unidades"], p["ingresos"]) for p in d["productos"]]


def _pedidos(d):
    return {p["nombre"]: p["pedidos"] for p in d["productos"]}


# ------------------------------------------------------------------ permisos
def test_solo_el_administrador_ve_las_estadisticas(api):
    assert api.get(RUTA).status_code == 401
    assert api.get(RUTA, headers=_login(api)).status_code == 403            # cliente
    assert api.get(RUTA, headers=_login(api, *EMPLEADO)).status_code == 403  # empleado
    assert api.get(RUTA, headers=_login(api, *ADMIN)).status_code == 200


# ------------------------------------------------------------------ el seed del mockup
def test_top_5_del_seed_con_desempate_por_ingresos(api):
    d = _top(api)
    assert _resumen_tabla(d) == [
        ("Pamplona", 3, 132700.0),       # empata con Margarita en unidades; gana por ingresos
        ("Margarita", 3, 98700.0),
        ("Cuatro quesos", 2, 99800.0),   # empata con Vegetariana; gana por ingresos
        ("Vegetariana", 2, 73800.0),
        ("Diablo", 1, 40900.0),
    ]
    assert [p["posicion"] for p in d["productos"]] == [1, 2, 3, 4, 5]
    # en cuántos pedidos distintos aparece cada uno (Pamplona: PS-1046 y PS-1048; Cuatro quesos: PS-1044 y PS-1047)
    assert _pedidos(d) == {"Pamplona": 2, "Margarita": 1, "Cuatro quesos": 2, "Vegetariana": 1, "Diablo": 1}
    assert d["productos"][0]["categoria"] == "Especiales" and d["productos"][1]["categoria"] == "Clásicas"
    assert d["resumen"] == {"ventas_entregadas": 465900.0, "pedidos_totales": 6, "pedidos_entregados": 4,
                            "ticket_promedio": 116475.0, "unidades_entregadas": 11}
    assert d["limite"] == 5 and d["criterio"] == "Unidades de pedidos en estado ENTREGADO"


def test_el_limite_recorta_el_top_pero_no_los_totales(api):
    d = _top(api, limite=2)
    assert [p["nombre"] for p in d["productos"]] == ["Pamplona", "Margarita"]
    assert d["resumen"]["unidades_entregadas"] == 11  # cuenta TODAS las entregadas, no solo las del top
    assert len(_top(api, limite=20)["productos"]) == 5  # solo hay 5 productos con ventas entregadas


# ------------------------------------------------------------------ solo cuentan los pedidos ENTREGADO
def test_pedidos_pendientes_y_en_preparacion_no_cuentan_hasta_que_se_entregan(api, db):
    antes = {p["nombre"]: p["unidades"] for p in _top(api)["productos"]}
    assert antes["Diablo"] == 1 and antes["Vegetariana"] == 2  # PS-1049 (EN_PREPARACION) aún no suma
    db.execute("UPDATE pedidos SET estado = 'ENTREGADO' WHERE id = 1049")  # Vegetariana Familiar ×1 + Diablo Personal ×2
    d = _top(api)
    assert _resumen_tabla(d) == [
        ("Pamplona", 3, 132700.0), ("Vegetariana", 3, 126700.0), ("Diablo", 3, 102700.0),
        ("Margarita", 3, 98700.0), ("Cuatro quesos", 2, 99800.0),
    ]
    assert d["resumen"] == {"ventas_entregadas": 585600.0, "pedidos_totales": 6, "pedidos_entregados": 5,
                            "ticket_promedio": 117120.0, "unidades_entregadas": 14}


def test_sin_pedidos_entregados_responde_vacio_y_en_ceros(api, db):
    db.execute("UPDATE pedidos SET estado = 'PENDIENTE'")
    d = _top(api)
    assert d["productos"] == []
    assert d["resumen"] == {"ventas_entregadas": 0.0, "pedidos_totales": 6, "pedidos_entregados": 0,
                            "ticket_promedio": 0.0, "unidades_entregadas": 0}


# ------------------------------------------------------------------ precios históricos
def test_los_ingresos_usan_el_precio_historico_no_el_actual(api, db):
    db.execute("UPDATE productos SET precio_base = precio_base + 10000 WHERE id = 1")  # Pamplona sube $10.000
    pamplona = next(p for p in _top(api)["productos"] if p["nombre"] == "Pamplona")
    assert pamplona["ingresos"] == 132700.0  # lo que se cobró entonces, no 162.700


def test_el_nombre_es_el_actual_del_producto(api, db):
    db.execute("UPDATE productos SET nombre = 'Pamplona Clásica' WHERE id = 1")
    d = _top(api)
    assert d["productos"][0]["nombre"] == "Pamplona Clásica" and d["productos"][0]["ingresos"] == 132700.0


def test_los_ingresos_cuadran_con_las_ventas_del_periodo(api, db):
    d = _top(api, limite=20)
    extra = db.execute("SELECT SUM(costo_envio - descuento) AS e FROM pedidos WHERE estado = 'ENTREGADO'").fetchone()["e"]
    assert sum(p["ingresos"] for p in d["productos"]) + float(extra) == d["resumen"]["ventas_entregadas"]


# ------------------------------------------------------------------ período
def test_filtro_de_fechas_inclusive_por_dia_de_creacion(api):
    solo_el_10 = _top(api, hasta="2026-11-10")  # PS-1044 se creó el 10 a las 20:10: entra
    assert _resumen_tabla(solo_el_10) == [("Cuatro quesos", 1, 41900.0)]
    assert solo_el_10["resumen"] == {"ventas_entregadas": 46900.0, "pedidos_totales": 1, "pedidos_entregados": 1,
                                     "ticket_promedio": 46900.0, "unidades_entregadas": 1}
    desde_el_12 = _top(api, desde="2026-11-12")
    assert {p["nombre"]: p["unidades"] for p in desde_el_12["productos"]}["Cuatro quesos"] == 1  # sin la línea de PS-1044
    assert desde_el_12["resumen"]["pedidos_totales"] == 5
    assert _top(api, desde="2026-11-11", hasta="2026-11-11")["productos"] == []  # ese día no hubo pedidos
    assert _top(api, desde="2026-11-10", hasta="2026-11-12")["resumen"]["pedidos_totales"] == 6


def test_periodo_invertido_o_invalido_da_422(api):
    h = _login(api, *ADMIN)
    assert api.get(RUTA, params={"desde": "2026-11-12", "hasta": "2026-11-10"}, headers=h).status_code == 422
    assert api.get(RUTA, params={"desde": "ayer"}, headers=h).status_code == 422
    assert api.get(RUTA, params={"limite": 0}, headers=h).status_code == 422
