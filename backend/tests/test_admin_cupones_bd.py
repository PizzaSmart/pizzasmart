"""T4-34 · API de cupones (ADMIN) contra PostgreSQL real."""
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


A = f"{PREFIJO_API}/admin/cupones"


def _pedido(api, cupon):
    cuerpo = {"items": [{"producto_id": 1, "variante_id": 3, "cantidad": 1, "precio_unitario_esperado": 54900}],
              "tipo_entrega": "DOMICILIO", "direccion_envio": "Calle 106 # 18A–32", "telefono": "300 555 0198",
              "distancia_km": 2, "metodo_pago": "Nequi", "cupon": cupon}
    return api.post(f"{PREFIJO_API}/pedidos", json=cuerpo, headers=_login(api))


def test_solo_admin(api):
    _error(api.get(A), 401, "NO_AUTENTICADO")
    hh = _login(api, "cliente@pizzasmart.co", "Cliente123*")
    _error(api.get(A, headers=hh), 403, "SIN_PERMISO")
    _error(api.delete(f"{A}/1", headers=hh), 403, "SIN_PERMISO")


def test_lista_incluye_veces_usado(api, h):
    assert _pedido(api, "PIZZA10").status_code == 201
    filas = api.get(A, headers=h).json()
    assert {"PIZZA10"} <= {c["codigo"] for c in filas} and all(isinstance(c["veces_usado"], int) for c in filas)
    assert any(c["veces_usado"] for c in filas)


def test_crear_guarda_en_mayusculas_y_sirve_en_un_pedido(api, h):
    r = api.post(A, json={"codigo": "verano25", "porcentaje": 25}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["codigo"] == "VERANO25" and r.json()["activo"] is True and r.json()["veces_usado"] == 0
    p = _pedido(api, "verano25")
    assert p.status_code == 201, p.text
    assert float(p.json()["descuento"]) == 54900 * 0.25


def test_codigo_repetido_409_e_invalido_422(api, db, h):
    _error(api.post(A, json={"codigo": "pizza10", "porcentaje": 5}, headers=h), 409, "CONFLICTO")
    for malo in ({"codigo": "ab", "porcentaje": 5}, {"codigo": "con espacio", "porcentaje": 5},
                 {"codigo": "OK1", "porcentaje": 0}, {"codigo": "OK1", "porcentaje": 101},
                 {"codigo": "OK1", "porcentaje": 5.5}, {"codigo": "OK1"}, {"codigo": "OK1", "porcentaje": 5, "x": 1}):
        _error(api.post(A, json=malo, headers=h), 422, "DATOS_INVALIDOS")
    assert contar(db, "cupones") == 2


def test_patch_cambia_porcentaje_y_estado_y_un_cupon_inactivo_no_aplica(api, h):
    c = next(x for x in api.get(A, headers=h).json() if x["codigo"] == "PIZZA10")
    r = api.patch(f"{A}/{c['id']}", json={"activo": False}, headers=h)
    assert r.status_code == 200 and r.json()["activo"] is False and r.json()["porcentaje"] == c["porcentaje"]
    assert _pedido(api, "PIZZA10").status_code in (404, 409, 422)
    assert api.patch(f"{A}/{c['id']}", json={"porcentaje": 15, "activo": True}, headers=h).json()["porcentaje"] == 15
    _error(api.patch(f"{A}/{c['id']}", json={"porcentaje": 200}, headers=h), 422, "DATOS_INVALIDOS")
    _error(api.patch(f"{A}/{c['id']}", json={"codigo": "OTRO"}, headers=h), 422, "DATOS_INVALIDOS")
    _error(api.patch(f"{A}/9999", json={"activo": True}, headers=h), 404, "NO_ENCONTRADO")


def test_cupon_usado_no_se_borra_y_uno_nuevo_si(api, db, h):
    assert _pedido(api, "PIZZA10").status_code == 201
    usado = next(x for x in api.get(A, headers=h).json() if x["veces_usado"])
    err = _error(api.delete(f"{A}/{usado['id']}", headers=h), 409, "CONFLICTO")
    assert "Desactívalo" in err["mensaje"]
    nuevo = api.post(A, json={"codigo": "BORRAME", "porcentaje": 5}, headers=h).json()
    assert api.delete(f"{A}/{nuevo['id']}", headers=h).status_code == 204
    _error(api.delete(f"{A}/{nuevo['id']}", headers=h), 404, "NO_ENCONTRADO")
    assert contar(db, "cupones") == 2


# ---- T4-42 · el carrito valida el cupón (CLIENTE) --------------------------------------------
C = f"{PREFIJO_API}/cupones"


def test_cliente_valida_un_cupon_activo(api):
    cliente = _login(api, "cliente@pizzasmart.co", "Cliente123*")
    api.post(A, json={"codigo": "CARRITO15", "porcentaje": 15}, headers=_login(api, "admin@pizzasmart.co", "Admin123*"))
    r = api.get(f"{C}/carrito15", headers=cliente)  # minúsculas: se normaliza
    assert r.status_code == 200, r.text
    assert r.json() == {"codigo": "CARRITO15", "porcentaje": 15}


def test_cupon_inactivo_o_inexistente_da_404(api):
    cliente = _login(api, "cliente@pizzasmart.co", "Cliente123*")
    admin = _login(api, "admin@pizzasmart.co", "Admin123*")
    creado = api.post(A, json={"codigo": "APAGADO5", "porcentaje": 5, "activo": False}, headers=admin).json()
    assert creado["activo"] is False
    _error(api.get(f"{C}/APAGADO5", headers=cliente), 404, "NO_ENCONTRADO")
    _error(api.get(f"{C}/NOEXISTE", headers=cliente), 404, "NO_ENCONTRADO")


def test_validar_cupon_exige_sesion_de_cliente(api):
    assert api.get(f"{C}/PIZZA10").status_code == 401
    assert api.get(f"{C}/PIZZA10", headers=_login(api, "admin@pizzasmart.co", "Admin123*")).status_code == 403
