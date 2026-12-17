"""«Mi cuenta»: cambiar contraseña y correo (sin base de datos)."""
import pytest

from tests.fakes import Entorno

API = "/api/v1"
CLAVE = "ClaveSegura123"


@pytest.fixture(scope="module")
def entorno():
    return Entorno()


def _nueva_cuenta(entorno, email):
    r = entorno.cliente.post(f"{API}/auth/registro", json={"nombre": "QA Cuenta Prueba", "email": email, "password": CLAVE})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_cambiar_password_y_entrar_con_la_nueva(entorno):
    h = _nueva_cuenta(entorno, "qa-pass@example.com")
    r = entorno.cliente.patch(f"{API}/auth/me/password", headers=h,
                              json={"password_actual": CLAVE, "password_nueva": "OtraClave456", "confirmar_password": "OtraClave456"})
    assert r.status_code == 200 and r.json() == {"mensaje": "Contraseña actualizada."}
    assert entorno.cliente.post(f"{API}/auth/login", json={"email": "qa-pass@example.com", "password": CLAVE}).status_code == 401
    assert entorno.cliente.post(f"{API}/auth/login", json={"email": "qa-pass@example.com", "password": "OtraClave456"}).status_code == 200


@pytest.mark.parametrize("cuerpo,campo", [
    ({"password_actual": "mala", "password_nueva": "OtraClave456"}, "password_actual"),
    ({"password_actual": CLAVE, "password_nueva": "corta"}, "password_nueva"),
    ({"password_actual": CLAVE, "password_nueva": CLAVE}, "password_nueva"),
    ({"password_actual": CLAVE, "password_nueva": "OtraClave456", "confirmar_password": "distinta123"}, "confirmar_password"),
])
def test_cambiar_password_valida(entorno, cuerpo, campo):
    h = _nueva_cuenta(entorno, f"qa-val-{campo}-{abs(hash(str(cuerpo)))}@example.com")
    r = entorno.cliente.patch(f"{API}/auth/me/password", headers=h, json=cuerpo)
    assert r.status_code == 422
    assert r.json()["error"]["detalles"][0]["campo"] == campo


def test_cambiar_email_devuelve_el_usuario_y_permite_entrar_con_el_nuevo(entorno):
    h = _nueva_cuenta(entorno, "qa-correo@example.com")
    r = entorno.cliente.patch(f"{API}/auth/me/email", headers=h, json={"email_nuevo": "  QA-Nuevo@Example.com ", "password_actual": CLAVE})
    assert r.status_code == 200
    assert r.json()["email"] == "qa-nuevo@example.com" and "password" not in r.text
    assert entorno.cliente.get(f"{API}/auth/me", headers=h).json()["email"] == "qa-nuevo@example.com"
    assert entorno.cliente.post(f"{API}/auth/login", json={"email": "qa-nuevo@example.com", "password": CLAVE}).status_code == 200
    assert entorno.cliente.post(f"{API}/auth/login", json={"email": "qa-correo@example.com", "password": CLAVE}).status_code == 401


@pytest.mark.parametrize("cuerpo,codigo,campo", [
    ({"email_nuevo": "sin-arroba", "password_actual": CLAVE}, 422, "email_nuevo"),
    ({"email_nuevo": "qa-mismo@example.com", "password_actual": CLAVE}, 422, "email_nuevo"),
    ({"email_nuevo": "qa-otro@example.com", "password_actual": "mala"}, 422, "password_actual"),
    ({"email_nuevo": "cliente@pizzasmart.co", "password_actual": CLAVE}, 409, None),
])
def test_cambiar_email_valida(entorno, cuerpo, codigo, campo):
    h = _nueva_cuenta(entorno, f"qa-mismo-{abs(hash(str(cuerpo)))}@example.com")
    if cuerpo["email_nuevo"] == "qa-mismo@example.com":
        cuerpo = {**cuerpo, "email_nuevo": entorno.cliente.get(f"{API}/auth/me", headers=h).json()["email"]}
    r = entorno.cliente.patch(f"{API}/auth/me/email", headers=h, json=cuerpo)
    assert r.status_code == codigo, r.text
    if campo:
        assert r.json()["error"]["detalles"][0]["campo"] == campo


@pytest.mark.parametrize("ruta,cuerpo", [
    ("password", {"password_actual": "Cliente123*", "password_nueva": "OtraClave456"}),
    ("email", {"email_nuevo": "otro@example.com", "password_actual": "Cliente123*"}),
])
def test_las_cuentas_de_demostracion_no_se_pueden_modificar(entorno, ruta, cuerpo):
    h = entorno.login()  # cliente@pizzasmart.co
    r = entorno.cliente.patch(f"{API}/auth/me/{ruta}", headers=h, json=cuerpo)
    assert r.status_code == 403
    assert "cuentas de demostración" in r.json()["error"]["mensaje"]
    # y siguen entrando con su clave de siempre
    assert entorno.cliente.post(f"{API}/auth/login", json={"email": "cliente@pizzasmart.co", "password": "Cliente123*"}).status_code == 200


def test_sin_sesion_responde_401(entorno):
    assert entorno.cliente.patch(f"{API}/auth/me/password", json={"password_actual": "a", "password_nueva": "b"}).status_code == 401
    assert entorno.cliente.patch(f"{API}/auth/me/email", json={"email_nuevo": "a@b.co", "password_actual": "a"}).status_code == 401
