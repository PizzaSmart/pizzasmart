"""Administración de cupones contra PostgreSQL real (fixtures de test_pedidos_bd.py).

El 401 sin sesión de estas rutas lo comprueba test_seguridad_api.py para toda ruta no pública.
"""
import pytest

from app.main import PREFIJO_API
from tests.test_pedidos_bd import URL, _login, api, contar, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
C = f"{PREFIJO_API}/admin/cupones"
CARRITO = {"items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1}], "tipo_entrega": "RECOGER"}


@pytest.fixture
def h(api):
    return _login(api, "admin@pizzasmart.co", "Admin123*")


def cotizar(api, cupon):
    return api.post(f"{PREFIJO_API}/pedidos/cotizacion", json={**CARRITO, "cupon": cupon})


@pytest.mark.parametrize("cuenta", [("cliente@pizzasmart.co", "Cliente123*"), ("empleado@pizzasmart.co", "Empleado123*")])
def test_solo_el_administrador(api, db, cuenta):
    h = _login(api, *cuenta)
    assert api.get(C, headers=h).status_code == 403
    assert api.post(C, json={"codigo": "GRATIS", "porcentaje": 100}, headers=h).status_code == 403
    assert contar(db, "cupones") == 2


def test_lista_los_cupones_del_seed(api, h):
    assert [(c["codigo"], c["porcentaje"], c["activo"], c["usos"]) for c in api.get(C, headers=h).json()] == [
        ("PIZZA10", 10, True, 0), ("PRIMERPEDIDO", 10, True, 0)]


def test_un_cupon_creado_sirve_en_el_carrito_y_desactivado_no(api, h):
    r = api.post(C, json={"codigo": " verano20 ", "porcentaje": 20}, headers=h)
    assert r.status_code == 201, r.text
    cupon = r.json()
    assert cupon["codigo"] == "VERANO20" and cupon["activo"] is True

    assert cotizar(api, "verano20").json()["descuento"] == 6580  # 20 % de 32.900
    assert api.patch(f"{C}/{cupon['id']}", json={"porcentaje": 50}, headers=h).json()["porcentaje"] == 50
    assert cotizar(api, "VERANO20").json()["descuento"] == 16450

    assert api.patch(f"{C}/{cupon['id']}", json={"activo": False}, headers=h).json()["activo"] is False
    assert cotizar(api, "VERANO20").status_code == 422
    assert api.patch(f"{C}/{cupon['id']}", json={"activo": True}, headers=h).json()["porcentaje"] == 50


def test_codigo_repetido_da_409_sin_distinguir_mayusculas(api, db, h):
    r = api.post(C, json={"codigo": "pizza10", "porcentaje": 15}, headers=h)
    assert r.status_code == 409 and r.json()["error"]["detalles"][0]["campo"] == "codigo"
    assert contar(db, "cupones") == 2


@pytest.mark.parametrize("cuerpo", [
    {}, {"codigo": "AB", "porcentaje": 10}, {"codigo": "CON ESPACIO", "porcentaje": 10}, {"codigo": "X" * 31, "porcentaje": 10},
    {"codigo": "CERO", "porcentaje": 0}, {"codigo": "MUCHO", "porcentaje": 101}, {"codigo": "MEDIO", "porcentaje": 10.5},
    {"codigo": "EXTRA", "porcentaje": 10, "usos": 5},
])
def test_datos_invalidos_dan_422(api, db, h, cuerpo):
    assert api.post(C, json=cuerpo, headers=h).status_code == 422
    assert contar(db, "cupones") == 2


def test_cambios_vacios_422_e_inexistente_404(api, h):
    assert api.patch(f"{C}/1", json={}, headers=h).status_code == 422
    assert api.patch(f"{C}/999", json={"activo": False}, headers=h).status_code == 404
    assert api.delete(f"{C}/999", headers=h).status_code == 404


def test_se_borra_si_nunca_se_uso_y_se_conserva_si_tiene_pedidos(api, db, h):
    db.execute("UPDATE pedidos SET cupon_codigo = 'PIZZA10', cupon_porcentaje = 10 WHERE id = 1044")
    r = api.delete(f"{C}/1", headers=h)
    assert r.status_code == 409 and "desactívalo" in r.json()["error"]["mensaje"]
    assert next(c for c in api.get(C, headers=h).json() if c["id"] == 1)["usos"] == 1
    assert api.delete(f"{C}/2", headers=h).status_code == 204
    assert contar(db, "cupones") == 1
