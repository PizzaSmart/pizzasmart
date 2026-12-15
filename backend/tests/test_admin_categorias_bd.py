"""T4-32 · API de categorías (ADMIN) contra PostgreSQL real."""
import pytest

from app.main import PREFIJO_API
from tests.test_pedidos_bd import URL, _login, api, contar, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")


def _error(r, status, codigo):
    assert r.status_code == status, r.text
    assert r.json()["error"]["codigo"] == codigo
    return r.json()["error"]


@pytest.fixture
def h(api):
    return _login(api, "admin@pizzasmart.co", "Admin123*")


A = f"{PREFIJO_API}/admin/categorias"


def test_solo_admin(api):
    _error(api.get(A), 401, "NO_AUTENTICADO")
    for correo, clave in (("cliente@pizzasmart.co", "Cliente123*"), ("empleado@pizzasmart.co", "Empleado123*")):
        hh = _login(api, correo, clave)
        _error(api.get(A, headers=hh), 403, "SIN_PERMISO")
        _error(api.post(A, json={"nombre": "X"}, headers=hh), 403, "SIN_PERMISO")
        _error(api.delete(f"{A}/1", headers=hh), 403, "SIN_PERMISO")


def test_lista_con_total_de_productos_en_orden_del_menu(api, h):
    filas = api.get(A, headers=h).json()
    assert [c["nombre"] for c in filas] == ["Clásicas", "Especiales", "Vegetarianas", "Picantes", "Postres"]
    assert sum(c["total_productos"] for c in filas) == 7 and all("total_productos" in c for c in filas)


def test_crear_renombrar_y_aparece_en_el_menu_publico(api, db, h):
    r = api.post(A, json={"nombre": "  Bebidas  ", "descripcion": "", "orden": 9}, headers=h)
    assert r.status_code == 201, r.text
    nueva = r.json()
    assert nueva["nombre"] == "Bebidas" and nueva["descripcion"] is None and nueva["total_productos"] == 0
    assert "Bebidas" in [c["nombre"] for c in api.get(f"{PREFIJO_API}/categorias").json()]
    r = api.put(f"{A}/{nueva['id']}", json={"nombre": "Bebidas frías", "orden": 9, "activo": True}, headers=h)
    assert r.status_code == 200 and r.json()["nombre"] == "Bebidas frías"
    assert contar(db, "categorias") == 6


def test_nombre_repetido_sin_distinguir_mayusculas_es_409(api, h):
    _error(api.post(A, json={"nombre": "clásicas"}, headers=h), 409, "CONFLICTO")
    otra = api.get(A, headers=h).json()[1]
    _error(api.put(f"{A}/{otra['id']}", json={"nombre": "CLÁSICAS"}, headers=h), 409, "CONFLICTO")
    # renombrarse a sí misma con otra capitalización sí es válido
    ok = api.get(A, headers=h).json()[0]
    assert api.put(f"{A}/{ok['id']}", json={"nombre": "CLÁSICAS", "orden": ok["orden"]}, headers=h).status_code == 200


@pytest.mark.parametrize("cuerpo", [{"nombre": ""}, {"nombre": "x" * 101}, {"nombre": "A", "orden": -1},
                                     {"nombre": "A", "orden": 1000}, {"nombre": "A", "id": 5}, {}])
def test_datos_invalidos_422(api, db, h, cuerpo):
    _error(api.post(A, json=cuerpo, headers=h), 422, "DATOS_INVALIDOS")
    assert contar(db, "categorias") == 5


def test_no_se_elimina_una_categoria_con_productos(api, db, h):
    con_productos = api.get(A, headers=h).json()[0]
    err = _error(api.delete(f"{A}/{con_productos['id']}", headers=h), 409, "CONFLICTO")
    assert "producto" in err["mensaje"]
    assert contar(db, "categorias") == 5


def test_se_elimina_una_categoria_vacia_y_404_si_no_existe(api, db, h):
    nueva = api.post(A, json={"nombre": "Temporal"}, headers=h).json()
    assert api.delete(f"{A}/{nueva['id']}", headers=h).status_code == 204
    assert contar(db, "categorias") == 5
    _error(api.delete(f"{A}/{nueva['id']}", headers=h), 404, "NO_ENCONTRADO")
    _error(api.put(f"{A}/9999", json={"nombre": "Z"}, headers=h), 404, "NO_ENCONTRADO")
