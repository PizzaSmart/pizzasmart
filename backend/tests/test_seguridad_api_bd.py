"""T4-11 · Seguridad básica contra PostgreSQL real: la inyección SQL no entra ni rompe nada.

Se saltan si no existe TEST_DATABASE_URL. Reutilizan las fixtures de test_pedidos_bd.py.
"""
import pytest

from app.main import PREFIJO_API
from tests.test_pedidos_bd import URL, _login, api, contar, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
API = PREFIJO_API
NOMBRE_MALICIOSO = "Robert'); DROP TABLE usuarios; --"


@pytest.mark.parametrize("email,clave", [
    ("' OR '1'='1", "' OR '1'='1"),
    ("cliente@pizzasmart.co' --", "x"),
    ("cliente@pizzasmart.co", "' OR '1'='1"),
])
def test_inyeccion_en_el_login_da_401(api, email, clave):
    r = api.post(f"{API}/auth/login", json={"email": email, "password": clave})
    assert r.status_code in (401, 422), r.text


def test_texto_malicioso_se_guarda_como_texto(api, db):
    usuarios = contar(db, "usuarios")
    r = api.post(f"{API}/auth/registro", json={
        "nombre": NOMBRE_MALICIOSO, "email": "robert@correo.co", "password": "Robert123*"})
    assert r.status_code == 201, r.text
    assert contar(db, "usuarios") == usuarios + 1  # la tabla sigue ahí
    fila = db.execute("SELECT nombre, password_hash FROM usuarios WHERE email = 'robert@correo.co'").fetchone()
    assert fila["nombre"] == NOMBRE_MALICIOSO
    assert "Robert123*" not in fila["password_hash"]


def test_filtros_del_tablero_no_se_pueden_inyectar(api, db):
    h = _login(api, "empleado@pizzasmart.co", "Empleado123*")
    for params in ({"estado": "PENDIENTE' OR '1'='1"}, {"desde": "2026-01-01'; DELETE FROM pedidos; --"}):
        assert api.get(f"{API}/pedidos", params=params, headers=h).status_code == 422
    assert contar(db, "pedidos") == 6
