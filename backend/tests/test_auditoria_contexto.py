"""T2-22 · El backend deja quién/desde dónde en la conexión antes de cada cambio (repos en memoria)."""
from tests.fakes import Entorno

API = "/api/v1"
IP = "203.0.113.7"
AGENTE = "PruebaNavegador/1.0"


def test_ruta_protegida_fija_usuario_ip_y_user_agent():
    e = Entorno()
    h = e.login("admin@pizzasmart.co", "Admin123*")
    e.usuarios.contextos_auditoria.clear()
    r = e.cliente.get(f"{API}/auth/me", headers={**h, "X-Forwarded-For": f"{IP}, 10.0.0.1", "User-Agent": AGENTE})
    assert r.status_code == 200
    assert e.usuarios.contextos_auditoria == [(3, IP, AGENTE)]


def test_ip_invalida_en_la_cabecera_no_rompe_la_peticion():
    e = Entorno()
    h = e.login()
    e.usuarios.contextos_auditoria.clear()
    r = e.cliente.get(f"{API}/auth/me", headers={**h, "X-Forwarded-For": "no-soy-una-ip"})
    assert r.status_code == 200
    usuario_id, ip, _ = e.usuarios.contextos_auditoria[-1]
    assert usuario_id == 1 and ip is None  # el TestClient no trae una IP válida


def test_registro_fija_ip_sin_usuario():
    e = Entorno()
    r = e.cliente.post(f"{API}/auth/registro", headers={"X-Forwarded-For": IP}, json={
        "nombre": "Laura Gómez", "email": "laura@correo.co", "password": "Laura123*"})
    assert r.status_code == 201
    assert e.usuarios.contextos_auditoria[-1][:2] == (None, IP)


def test_sin_token_no_se_fija_contexto():
    e = Entorno()
    assert e.cliente.get(f"{API}/auth/me").status_code == 401
    assert e.usuarios.contextos_auditoria == []
