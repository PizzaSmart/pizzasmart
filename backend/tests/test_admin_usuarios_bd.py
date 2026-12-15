"""T4-36 · Gestión de usuarios y roles (ADMIN) contra PostgreSQL real."""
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


A = f"{PREFIJO_API}/admin/usuarios"
NUEVO = {"nombre": "Nora Páez", "email": "Nora@Pizzasmart.co", "password": "Temporal123", "rol": "EMPLEADO"}


def test_solo_admin(api):
    _error(api.get(A), 401, "NO_AUTENTICADO")
    for correo, clave in (("cliente@pizzasmart.co", "Cliente123*"), ("empleado@pizzasmart.co", "Empleado123*")):
        hh = _login(api, correo, clave)
        _error(api.get(A, headers=hh), 403, "SIN_PERMISO")
        _error(api.post(A, json=NUEVO, headers=hh), 403, "SIN_PERMISO")
        _error(api.patch(f"{A}/1", json={"rol": "ADMIN"}, headers=hh), 403, "SIN_PERMISO")


def test_lista_nunca_trae_el_hash_y_filtra(api, h):
    r = api.get(A, headers=h)
    assert r.status_code == 200 and len(r.json()) == 3
    assert "password" not in r.text.lower() and "hash" not in r.text.lower()
    assert [u["rol"] for u in r.json()] == ["ADMIN", "EMPLEADO", "CLIENTE"]
    assert [u["email"] for u in api.get(A, params={"rol": "EMPLEADO"}, headers=h).json()] == ["empleado@pizzasmart.co"]
    assert api.get(A, params={"activo": False}, headers=h).json() == []
    _error(api.get(A, params={"rol": "DUENO"}, headers=h), 422, "DATOS_INVALIDOS")


def test_crear_empleado_con_clave_temporal_y_puede_iniciar_sesion(api, db, h):
    r = api.post(A, json=NUEVO, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["email"] == "nora@pizzasmart.co" and r.json()["rol"] == "EMPLEADO" and r.json()["activo"] is True
    assert "password" not in r.text.lower()
    guardado = db.execute("SELECT password_hash FROM usuarios WHERE email = 'nora@pizzasmart.co'").fetchone()
    assert guardado["password_hash"].startswith("scrypt$") and "Temporal123" not in guardado["password_hash"]
    ok = api.post(f"{PREFIJO_API}/auth/login", json={"email": "nora@pizzasmart.co", "password": "Temporal123"})
    assert ok.status_code == 200 and ok.json()["usuario"]["rol"] == "EMPLEADO"


@pytest.mark.parametrize("cambios", [{"password": "corta"}, {"email": "sin-arroba"}, {"email": "a@b"},
                                     {"rol": "CLIENTE"}, {"rol": "DUENO"}, {"nombre": ""}, {"activo": False}])
def test_alta_invalida_422(api, db, h, cambios):
    _error(api.post(A, json={**NUEVO, **cambios}, headers=h), 422, "DATOS_INVALIDOS")
    assert contar(db, "usuarios") == 3


def test_correo_repetido_409(api, h):
    _error(api.post(A, json={**NUEVO, "email": "CLIENTE@pizzasmart.co"}, headers=h), 409, "CONFLICTO")


def test_cambiar_rol_y_desactivar_a_otro(api, h):
    emp = api.get(A, params={"rol": "EMPLEADO"}, headers=h).json()[0]
    r = api.patch(f"{A}/{emp['id']}", json={"rol": "ADMIN"}, headers=h)
    assert r.status_code == 200 and r.json()["rol"] == "ADMIN"
    r = api.patch(f"{A}/{emp['id']}", json={"activo": False}, headers=h)
    assert r.json()["activo"] is False
    # desactivada: ya no inicia sesión
    assert api.post(f"{PREFIJO_API}/auth/login", json={"email": emp["email"], "password": "Empleado123*"}).status_code == 401
    _error(api.patch(f"{A}/9999", json={"rol": "ADMIN"}, headers=h), 404, "NO_ENCONTRADO")
    _error(api.patch(f"{A}/{emp['id']}", json={"rol": None}, headers=h), 422, "DATOS_INVALIDOS")
    _error(api.patch(f"{A}/{emp['id']}", json={"email": "x@y.co"}, headers=h), 422, "DATOS_INVALIDOS")


def test_el_admin_no_puede_quitarse_el_rol_ni_desactivarse(api, db, h):
    yo = api.get(A, params={"rol": "ADMIN"}, headers=h).json()[0]
    _error(api.patch(f"{A}/{yo['id']}", json={"rol": "EMPLEADO"}, headers=h), 409, "CONFLICTO")
    _error(api.patch(f"{A}/{yo['id']}", json={"activo": False}, headers=h), 409, "CONFLICTO")
    assert api.patch(f"{A}/{yo['id']}", json={"rol": "ADMIN", "nombre": "Andrea M."}, headers=h).status_code == 200
    fila = db.execute("SELECT rol, activo FROM usuarios WHERE id = %s", (yo["id"],)).fetchone()
    assert fila == {"rol": "ADMIN", "activo": True}
