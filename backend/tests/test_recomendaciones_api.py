"""T3-13 / T3-14 · Endpoints del asistente sin base de datos (repositorio en memoria).

POST /recomendaciones y GET /recomendaciones/mas-vendidas: forma de la respuesta, validaciones del
diseño T3-01 (presupuesto > 0, personas, ingrediente repetido) y acceso sin iniciar sesión.
"""
import pytest
from fastapi.testclient import TestClient

from app.main import PREFIJO_API, crear_app
from app.modules.recomendaciones.repositorio import get_repositorio_recomendaciones
from tests.datos_recomendaciones import candidatos

URL = f"{PREFIJO_API}/recomendaciones"


class RepoRecomendacionesFalso:
    def __init__(self, sin_ventas=False):
        self.datos = candidatos(sin_ventas)

    def candidatos(self):
        return self.datos


def cliente(sin_ventas=False):
    app = crear_app()
    app.dependency_overrides[get_repositorio_recomendaciones] = lambda: RepoRecomendacionesFalso(sin_ventas)
    return TestClient(app)


def test_recomienda_sin_iniciar_sesion():
    r = cliente().post(URL, json={"gustos": ["queso"], "evitar": ["chorizo"], "presupuesto": 60000, "personas": 2})
    assert r.status_code == 200, r.text
    cuerpo = r.json()
    assert cuerpo["tipo"] == "RECOMENDACIONES"
    assert [t["titulo"] for t in cuerpo["recomendaciones"]] == [
        "Margarita · Mediana", "Vegetariana · Mediana", "Cuatro quesos · Mediana"]
    tarjeta = cuerpo["recomendaciones"][0]
    assert tarjeta["total"] == 32900.0 and tarjeta["etiqueta"] == "Más entregada"
    assert tarjeta["lineas"] == [{"variante_id": 11, "nombre": "Mediana", "cantidad": 1,
                                  "precio_unitario": 32900.0, "subtotal": 32900.0}]
    assert tarjeta["motivo"] and tarjeta["imagen_url"] == "/img/pizza-4.jpg"


def test_gustos_y_evitar_son_opcionales():
    r = cliente().post(URL, json={"presupuesto": 100000, "personas": 4})
    assert r.status_code == 200 and len(r.json()["recomendaciones"]) == 3


@pytest.mark.parametrize("cuerpo", [
    {"presupuesto": -20000, "personas": 2},
    {"presupuesto": 0, "personas": 2},
    {"presupuesto": "sesenta mil", "personas": 2},
    {"presupuesto": 60000, "personas": 0},
    {"presupuesto": 60000, "personas": -1},
    {"presupuesto": 60000, "personas": 2.5},
    {"personas": 2},
    {"presupuesto": 60000},
    {"presupuesto": 60000, "personas": 2, "gustos": ["x" * 61]},
])
def test_datos_invalidos_dan_422(cuerpo):
    r = cliente().post(URL, json=cuerpo)
    assert r.status_code == 422
    assert r.json()["error"]["codigo"] == "DATOS_INVALIDOS"


def test_ingrediente_en_si_quiero_y_no_quiero_da_422():
    r = cliente().post(URL, json={"gustos": ["Champiñones"], "evitar": ["champiñones"],
                                  "presupuesto": 60000, "personas": 2})
    assert r.status_code == 422
    error = r.json()["error"]
    assert error["mensaje"] == "Mencionaste ese ingrediente en las dos respuestas. ¿Lo quieres o no?"
    assert error["detalles"] == [{"campo": "evitar", "ingrediente": "champinones"}]


@pytest.mark.parametrize("cuerpo,tipo", [
    ({"gustos": ["piña"], "presupuesto": 60000, "personas": 2}, "SIN_COINCIDENCIAS"),
    ({"gustos": ["queso"], "presupuesto": 1000, "personas": 2}, "PRESUPUESTO_INSUFICIENTE"),
    ({"presupuesto": 9000000, "personas": 60}, "GRUPO_GRANDE"),
])
def test_casos_sin_tarjetas_responden_200_con_mensaje(cuerpo, tipo):
    r = cliente().post(URL, json=cuerpo)
    assert r.status_code == 200
    assert r.json()["tipo"] == tipo and r.json()["recomendaciones"] == [] and r.json()["mensaje"]


def test_mas_vendidas():
    r = cliente().get(f"{URL}/mas-vendidas")
    assert r.status_code == 200
    cuerpo = r.json()
    assert cuerpo["tipo"] == "MAS_VENDIDAS"
    assert [(i["puesto"], i["nombre"], i["unidades_entregadas"]) for i in cuerpo["items"]] == [
        (1, "Margarita", 3), (2, "Pamplona", 3), (3, "Vegetariana", 2)]


def test_destacados_cuando_no_hay_ventas():
    cuerpo = cliente(sin_ventas=True).get(f"{URL}/mas-vendidas", params={"limite": 2}).json()
    assert cuerpo["tipo"] == "DESTACADAS" and cuerpo["aviso"]
    assert [(i["puesto"], i["etiqueta"]) for i in cuerpo["items"]] == [
        (None, "Destacado de la casa"), (None, "Destacado de la casa")]


@pytest.mark.parametrize("limite", [0, 11, "tres"])
def test_limite_invalido_da_422(limite):
    assert cliente().get(f"{URL}/mas-vendidas", params={"limite": limite}).status_code == 422
