"""T3-13 / T3-14 · Asistente contra PostgreSQL real (esquema temporal con datos_demo.sql).

Se saltan si no existe TEST_DATABASE_URL. Reutilizan las fixtures de test_pedidos_bd.py.
Comprueban que el repositorio solo ofrece pizzas que se pueden pedir y que las unidades vendidas
cuentan únicamente pedidos ENTREGADO.
"""
import pytest

from app.main import PREFIJO_API
from app.modules.recomendaciones.repositorio import RepositorioRecomendaciones
from tests.test_pedidos_bd import URL, api, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
RECOMENDACIONES = f"{PREFIJO_API}/recomendaciones"


def _unidades(db):
    return {c["nombre"]: c["unidades_entregadas"] for c in RepositorioRecomendaciones(db).candidatos()}


def test_candidatos_solo_pizzas_que_se_pueden_pedir(db):
    filas = RepositorioRecomendaciones(db).candidatos()
    # Navarra está activa pero no disponible y Hawaiana está inactiva: no se recomiendan.
    assert [f["nombre"] for f in filas] == ["Cuatro quesos", "Margarita", "Pamplona", "Vegetariana", "Diablo"]
    pamplona = next(f for f in filas if f["nombre"] == "Pamplona")
    assert [(v["nombre"], v["precio"]) for v in pamplona["variantes"]] == [
        ("Personal", "28900.00"), ("Mediana", "38900.00"), ("Familiar", "54900.00")]
    assert "Chorizo pamplonica" in pamplona["ingredientes"]


def test_unidades_solo_de_pedidos_entregados(db):
    # PS-1049 (EN_PREPARACION) y PS-1050 (PENDIENTE) llevan Pamplona, Margarita, Vegetariana y Diablo:
    # no deben sumar.
    assert _unidades(db) == {"Cuatro quesos": 2, "Margarita": 3, "Pamplona": 3, "Vegetariana": 2, "Diablo": 1}


def test_al_entregar_un_pedido_sube_el_ranking(db):
    db.execute("UPDATE pedidos SET estado = 'ENTREGADO' WHERE id IN (1049, 1050)")
    assert _unidades(db) == {"Cuatro quesos": 2, "Margarita": 4, "Pamplona": 4, "Vegetariana": 3, "Diablo": 3}


def test_tamano_inactivo_o_producto_no_disponible_no_se_ofrece(db):
    db.execute("UPDATE variantes_producto SET activo = FALSE WHERE id = 11")  # Margarita Mediana
    db.execute("UPDATE productos SET disponible = FALSE WHERE id = 6")        # Cuatro quesos
    filas = {f["nombre"]: f for f in RepositorioRecomendaciones(db).candidatos()}
    assert "Cuatro quesos" not in filas
    assert [v["nombre"] for v in filas["Margarita"]["variantes"]] == ["Personal", "Familiar"]


def test_api_con_bd_real_ejemplo_del_diseno(api):
    r = api.post(RECOMENDACIONES, json={"gustos": ["queso"], "evitar": ["chorizo"],
                                        "presupuesto": 60000, "personas": 2})
    assert r.status_code == 200, r.text
    assert [t["titulo"] for t in r.json()["recomendaciones"]] == [
        "Margarita · Mediana", "Vegetariana · Mediana", "Cuatro quesos · Mediana"]


def test_api_mas_vendidas_y_destacados_con_bd_real(api, db):
    cuerpo = api.get(f"{RECOMENDACIONES}/mas-vendidas").json()
    assert cuerpo["tipo"] == "MAS_VENDIDAS"
    assert [i["nombre"] for i in cuerpo["items"]] == ["Margarita", "Pamplona", "Vegetariana"]

    db.execute("UPDATE pedidos SET estado = 'PENDIENTE'")  # sin ventas entregadas
    cuerpo = api.get(f"{RECOMENDACIONES}/mas-vendidas").json()
    assert cuerpo["tipo"] == "DESTACADAS" and cuerpo["aviso"]
    assert all(i["puesto"] is None for i in cuerpo["items"])
