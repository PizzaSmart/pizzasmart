"""T4-11 · Seguridad básica de la API: autenticación, permisos, validaciones y fugas de información.

Complementa test_auth_api.py (login/registro), test_seguridad.py (hash y JWT) y la matriz de
permisos de test_integracion_sprint2.py. Usa repositorios en memoria; la parte con PostgreSQL real
está en test_seguridad_api_bd.py.
"""
import re

import pytest
from fastapi.routing import APIRoute

from app.core.seguridad import crear_token
from app.main import PREFIJO_API, crear_app
from tests.fakes import Entorno, pedido_valido

API = PREFIJO_API

# Única lista de rutas abiertas. Una ruta nueva que no esté aquí debe exigir sesión.
RUTAS_PUBLICAS = {
    ("GET", "/salud"),
    ("GET", "/categorias"),
    ("GET", "/categorias/{categoria_id}/productos"),
    ("GET", "/productos"),
    ("GET", "/productos/{producto_id}"),
    ("POST", "/auth/login"),
    ("POST", "/auth/registro"),
    ("POST", "/pedidos/cotizacion"),
    ("POST", "/recomendaciones"),               # asistente HU-09: lo usa el cliente sin iniciar sesión
    ("GET", "/recomendaciones/mas-vendidas"),
    ("POST", "/asistente/mensaje"),             # chat con IA (T4-14): también sin iniciar sesión
    ("GET", "/envio/zonas"),                    # tarifas por zona (T4-26): el checkout las muestra
    ("GET", "/envio/local"),                    # dirección del local (sin coordenadas): pie de página
}
# Rutas públicas de tareas del sprint 4 que pueden o no estar ya subidas (se permiten sin sesión si existen).
RUTAS_PUBLICAS_OPCIONALES = {
    ("POST", "/envio/estimar"),                 # T4-28: distancia y tarifa por dirección
}


@pytest.fixture
def e():
    return Entorno()


def _rutas_api():
    for r in crear_app().routes:
        if isinstance(r, APIRoute) and r.path.startswith(API):
            for metodo in r.methods - {"HEAD", "OPTIONS"}:
                yield metodo, r.path[len(API):]


def test_la_lista_de_rutas_publicas_esta_al_dia():
    """Si se borra o renombra una ruta pública, esta lista se debe revisar."""
    assert RUTAS_PUBLICAS <= set(_rutas_api())


@pytest.mark.parametrize("metodo,ruta", sorted(set(_rutas_api()) - RUTAS_PUBLICAS - RUTAS_PUBLICAS_OPCIONALES))
def test_toda_ruta_no_publica_exige_sesion(e, metodo, ruta):
    url = API + re.sub(r"\{\w+\}", "1", ruta)  # {pedido_id}, {producto_id}, {variante_id}...
    r = e.cliente.request(metodo, url, json={})
    assert r.status_code == 401, f"{metodo} {ruta} respondió {r.status_code} sin sesión"
    assert r.json()["error"]["codigo"] == "NO_AUTENTICADO"
    assert r.headers["www-authenticate"] == "Bearer"


# ---------------------------------------------------------------- cabecera Authorization
@pytest.mark.parametrize("valor", [
    "Basic Y2xpZW50ZUBwaXp6YXNtYXJ0LmNvOkNsaWVudGUxMjMq",
    "Bearer",
    "Bearer ",
    "Bearer abc.def.ghi",
    "Token {token}",
    "{token}",
])
def test_cabeceras_mal_formadas_dan_401(e, valor):
    token = e.login()["Authorization"].split()[1]
    r = e.cliente.get(f"{API}/auth/me", headers={"Authorization": valor.format(token=token)})
    assert r.status_code == 401


def test_el_token_no_se_acepta_por_query_string(e):
    token = e.login()["Authorization"].split()[1]
    assert e.cliente.get(f"{API}/auth/me", params={"token": token, "access_token": token}).status_code == 401


def test_token_valido_de_un_usuario_que_ya_no_existe_da_401(e):
    token, _ = crear_token(999, "ADMIN")
    r = e.cliente.get(f"{API}/pedidos", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401


def test_el_rol_del_token_no_da_permisos(e):
    """Un token que dice ADMIN pero cuyo usuario es CLIENTE no abre el tablero: manda la BD."""
    token, _ = crear_token(1, "ADMIN")
    assert e.cliente.get(f"{API}/pedidos", headers={"Authorization": f"Bearer {token}"}).status_code == 403


# ---------------------------------------------------------------- acceso a datos ajenos
def test_cliente_no_ve_pedidos_de_otro_cliente(e):
    e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=e.login())
    r = e.cliente.post(f"{API}/auth/registro", json={
        "nombre": "Otra Persona", "email": "otra@correo.co", "password": "OtraClave123*"})
    otra = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert e.cliente.get(f"{API}/pedidos/1", headers=otra).status_code == 404  # no revela que existe
    assert e.cliente.get(f"{API}/pedidos/mis", headers=otra).json() == []


# ---------------------------------------------------------------- entradas maliciosas o enormes
@pytest.mark.parametrize("email", ["' OR '1'='1", "cliente@pizzasmart.co' --", "x\"; DROP TABLE usuarios; --"])
def test_inyeccion_en_el_login_no_entra(e, email):
    r = e.cliente.post(f"{API}/auth/login", json={"email": email, "password": "' OR '1'='1"})
    assert r.status_code in (401, 422)


@pytest.mark.parametrize("url", [
    "/pedidos/1%20OR%201=1", "/pedidos/-1", "/pedidos/0",
    "/pedidos?estado=PENDIENTE'%20OR%20'1'='1", "/pedidos?desde=2026-01-01;DROP",
])
def test_parametros_manipulados_dan_422(e, url):
    assert e.cliente.get(API + url, headers=e.login("empleado@pizzasmart.co", "Empleado123*")).status_code == 422


@pytest.mark.parametrize("ruta,cuerpo", [
    ("/auth/login", {"email": "a" * 151 + "@x.co", "password": "x"}),
    ("/auth/login", {"email": "cliente@pizzasmart.co", "password": "x" * 129}),
    ("/auth/registro", {"nombre": "n" * 101, "email": "n@x.co", "password": "Clave123*"}),
    ("/pedidos/cotizacion", {"items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1}] * 51}),
    ("/pedidos/cotizacion", {"items": []}),
    ("/pedidos/cotizacion", {"items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1001}]}),
])
def test_campos_fuera_de_limite_dan_422(e, ruta, cuerpo):
    r = e.cliente.post(API + ruta, json=cuerpo)
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "DATOS_INVALIDOS"


def test_cuerpo_que_no_es_json_da_422(e):
    r = e.cliente.post(f"{API}/auth/login", content=b"email=a&password=b",
                       headers={"Content-Type": "application/x-www-form-urlencoded"})
    assert r.status_code == 422


# ---------------------------------------------------------------- fugas de información
def test_ninguna_respuesta_de_auth_trae_el_hash(e):
    respuestas = [
        e.cliente.post(f"{API}/auth/login", json={"email": "cliente@pizzasmart.co", "password": "Cliente123*"}),
        e.cliente.post(f"{API}/auth/registro", json={"nombre": "N", "email": "n@x.co", "password": "Clave123*"}),
        e.cliente.get(f"{API}/auth/me", headers=e.login()),
    ]
    for r in respuestas:
        assert r.status_code in (200, 201)
        assert "password" not in r.text and "scrypt" not in r.text


def test_un_error_interno_no_expone_detalles(e, monkeypatch):
    def falla(*_):
        raise RuntimeError("password=secreto host=10.0.0.5")

    monkeypatch.setattr(e.pedidos, "listar_de_usuario", falla)
    r = e.cliente.get(f"{API}/pedidos/mis", headers=e.login())
    assert r.status_code == 500
    assert r.json()["error"]["codigo"] == "ERROR_INTERNO"
    assert "secreto" not in r.text and "10.0.0.5" not in r.text and "Traceback" not in r.text


# ---------------------------------------------------------------- CORS
def test_cors_solo_para_el_origen_configurado(e):
    pre = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization"}
    ok = e.cliente.options(f"{API}/auth/login", headers={"Origin": "http://localhost:5173", **pre})
    malo = e.cliente.options(f"{API}/auth/login", headers={"Origin": "https://sitio-malicioso.com", **pre})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in malo.headers
