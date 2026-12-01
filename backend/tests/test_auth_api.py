"""T2-12 / T2-13: login, registro, /auth/me y protección por rol (sin base de datos)."""
import pytest

from tests.fakes import Entorno

API = "/api/v1"
MENSAJE_CREDENCIALES = "El correo o la contraseña no coinciden. Revisa los datos e inténtalo de nuevo."


@pytest.fixture(scope="module")
def entorno():
    return Entorno()


def test_login_correcto_entrega_token_y_usuario_sin_hash(entorno):
    r = entorno.cliente.post(f"{API}/auth/login", json={"email": "cliente@pizzasmart.co", "password": "Cliente123*"})
    assert r.status_code == 200
    datos = r.json()
    assert datos["token_type"] == "bearer"
    assert datos["expires_in"] == 3600
    assert datos["access_token"].count(".") == 2  # un JWT tiene 3 partes
    assert datos["usuario"] == {"id": 1, "nombre": "Camila Rojas", "email": "cliente@pizzasmart.co", "rol": "CLIENTE"}
    assert "password" not in r.text and "scrypt" not in r.text


def test_login_ignora_mayusculas_y_espacios_del_correo(entorno):
    r = entorno.cliente.post(f"{API}/auth/login", json={"email": "  CLIENTE@PizzaSmart.co ", "password": "Cliente123*"})
    assert r.status_code == 200


def test_login_clave_incorrecta_da_401_con_el_mensaje_del_mockup(entorno):
    r = entorno.cliente.post(f"{API}/auth/login", json={"email": "cliente@pizzasmart.co", "password": "incorrecta"})
    assert r.status_code == 401
    assert r.json()["error"]["codigo"] == "NO_AUTENTICADO"
    assert r.json()["error"]["mensaje"] == MENSAJE_CREDENCIALES
    assert r.headers["www-authenticate"] == "Bearer"


def test_login_correo_inexistente_responde_igual_que_clave_incorrecta(entorno):
    r = entorno.cliente.post(f"{API}/auth/login", json={"email": "nadie@pizzasmart.co", "password": "Cliente123*"})
    assert r.status_code == 401
    assert r.json()["error"]["mensaje"] == MENSAJE_CREDENCIALES


def test_login_cuenta_desactivada_no_entra(entorno):
    r = entorno.cliente.post(f"{API}/auth/login", json={"email": "inactivo@pizzasmart.co", "password": "Cliente123*"})
    assert r.status_code == 401
    assert "desactivada" in r.json()["error"]["mensaje"]


def test_login_sin_campos_da_422_con_formato_comun(entorno):
    r = entorno.cliente.post(f"{API}/auth/login", json={"email": "cliente@pizzasmart.co"})
    assert r.status_code == 422
    assert r.json()["error"]["codigo"] == "DATOS_INVALIDOS"


def test_registro_crea_cliente_y_abre_sesion(entorno):
    r = entorno.cliente.post(f"{API}/auth/registro", json={
        "nombre": "  Laura Gómez ", "email": "Laura@Correo.com", "password": "Clave12345", "confirmar_password": "Clave12345",
    })
    assert r.status_code == 201
    assert r.json()["usuario"]["rol"] == "CLIENTE"
    assert r.json()["usuario"]["email"] == "laura@correo.com"
    assert r.json()["usuario"]["nombre"] == "Laura Gómez"
    # y puede iniciar sesión después
    r2 = entorno.cliente.post(f"{API}/auth/login", json={"email": "laura@correo.com", "password": "Clave12345"})
    assert r2.status_code == 200


def test_registro_no_permite_elegir_el_rol(entorno):
    r = entorno.cliente.post(f"{API}/auth/registro", json={
        "nombre": "Intruso", "email": "intruso@correo.com", "password": "Clave12345",
        "confirmar_password": "Clave12345", "rol": "ADMIN",
    })
    assert r.status_code == 201
    assert r.json()["usuario"]["rol"] == "CLIENTE"


def test_registro_correo_repetido_da_409(entorno):
    r = entorno.cliente.post(f"{API}/auth/registro", json={
        "nombre": "Otra", "email": "cliente@pizzasmart.co", "password": "Clave12345", "confirmar_password": "Clave12345",
    })
    assert r.status_code == 409
    assert r.json()["error"]["mensaje"] == "Ya existe una cuenta con este correo. Inicia sesión."


@pytest.mark.parametrize("cuerpo,fragmento", [
    ({"nombre": "A", "email": "a@b.co", "password": "corta", "confirmar_password": "corta"}, "al menos 8 caracteres"),
    ({"nombre": "A", "email": "a@b.co", "password": "Clave12345", "confirmar_password": "Otra12345"}, "no coinciden"),
    ({"nombre": "   ", "email": "a@b.co", "password": "Clave12345", "confirmar_password": "Clave12345"}, "nombre"),
    ({"nombre": "A", "email": "sin-arroba", "password": "Clave12345", "confirmar_password": "Clave12345"}, "correo"),
])
def test_registro_valida_los_datos(entorno, cuerpo, fragmento):
    r = entorno.cliente.post(f"{API}/auth/registro", json=cuerpo)
    assert r.status_code == 422
    assert fragmento in r.json()["error"]["mensaje"]


def test_me_sin_token_da_401(entorno):
    r = entorno.cliente.get(f"{API}/auth/me")
    assert r.status_code == 401
    assert r.json()["error"]["codigo"] == "NO_AUTENTICADO"


def test_me_con_token_devuelve_el_usuario(entorno):
    r = entorno.cliente.get(f"{API}/auth/me", headers=entorno.login("admin@pizzasmart.co", "Admin123*"))
    assert r.status_code == 200
    assert r.json()["rol"] == "ADMIN"


@pytest.mark.parametrize("cabecera", [
    "Bearer esto-no-es-un-jwt",
    "Basic Y2xpZW50ZTpjbGF2ZQ==",
    "Bearer ",
    "token-sin-esquema",
])
def test_me_con_token_invalido_da_401(entorno, cabecera):
    r = entorno.cliente.get(f"{API}/auth/me", headers={"Authorization": cabecera})
    assert r.status_code == 401


def test_token_de_cuenta_desactivada_despues_de_emitido_deja_de_servir():
    e = Entorno()
    headers = e.login()
    assert e.cliente.get(f"{API}/auth/me", headers=headers).status_code == 200
    e.usuarios.usuarios[0]["activo"] = False  # el admin desactiva la cuenta
    assert e.cliente.get(f"{API}/auth/me", headers=headers).status_code == 401


def test_cambio_de_rol_se_aplica_sin_esperar_a_que_venza_el_token():
    e = Entorno()
    headers = e.login("empleado@pizzasmart.co", "Empleado123*")
    e.usuarios.usuarios[1]["rol"] = "CLIENTE"  # lo degradan
    r = e.cliente.get(f"{API}/auth/me", headers=headers)
    assert r.json()["rol"] == "CLIENTE"


def test_registro_con_el_cuerpo_del_frontend_sin_confirmar_password(entorno):
    r = entorno.cliente.post(f"{API}/auth/registro", json={"nombre": "Sin Confirmar", "email": "sinconf@correo.com", "password": "Clave12345"})
    assert r.status_code == 201 and r.json()["usuario"]["rol"] == "CLIENTE"
    assert set(r.json()) == {"access_token", "token_type", "expires_in", "usuario"}


def test_el_jwt_trae_exp_y_el_rol_admin(entorno):
    import jwt as pyjwt
    from app.core.config import get_settings
    token = entorno.login("admin@pizzasmart.co", "Admin123*")["Authorization"].split()[1]
    payload = pyjwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"])
    assert "exp" in payload and payload["rol"] == "ADMIN"
