"""T2-12 y T2-13: hash de contraseñas y tokens JWT (sin base de datos)."""
import base64
import time

import jwt
import pytest

from app.core import seguridad
from app.core.config import get_settings
from app.core.errores import NoAutenticado, ServicioNoDisponible


def test_hash_no_guarda_la_contraseña_en_claro():
    h = seguridad.hashear_password("Cliente123*")
    assert "Cliente123*" not in h
    assert h.startswith("scrypt$")


def test_mismo_password_da_hashes_distintos_por_la_sal():
    assert seguridad.hashear_password("Cliente123*") != seguridad.hashear_password("Cliente123*")


def test_verificar_password_correcta_e_incorrecta():
    h = seguridad.hashear_password("Cliente123*")
    assert seguridad.verificar_password("Cliente123*", h) is True
    assert seguridad.verificar_password("cliente123*", h) is False
    assert seguridad.verificar_password("", h) is False


def test_hash_malformado_no_lanza_y_devuelve_false():
    for malo in ["", "texto-plano", "scrypt$1$2", "bcrypt$a$b$c$d$e", "scrypt$x$y$z$@@@$@@@"]:
        assert seguridad.verificar_password("lo-que-sea", malo) is False


def test_password_demasiado_corta_o_larga_se_rechaza_al_hashear():
    with pytest.raises(ValueError):
        seguridad.hashear_password("corta")
    with pytest.raises(ValueError):
        seguridad.hashear_password("x" * (seguridad.PASSWORD_MAX + 1))


def test_password_gigante_se_rechaza_al_verificar_sin_calcular():
    h = seguridad.hashear_password("Cliente123*")
    assert seguridad.verificar_password("x" * 10_000, h) is False


def test_necesita_rehash_detecta_parametros_viejos():
    h = seguridad.hashear_password("Cliente123*")
    assert seguridad.necesita_rehash(h) is False
    _, _, r, p, sal, dig = h.split("$")
    assert seguridad.necesita_rehash(f"scrypt$16384${r}${p}${sal}${dig}") is True


def test_token_ida_y_vuelta():
    token, vigencia = seguridad.crear_token(7, "EMPLEADO")
    assert vigencia == get_settings().jwt_minutos * 60
    payload = seguridad.decodificar_token(token)
    assert payload["sub"] == "7"
    assert payload["rol"] == "EMPLEADO"


def test_token_manipulado_es_rechazado():
    token, _ = seguridad.crear_token(1, "CLIENTE")
    cabecera, cuerpo, firma = token.split(".")
    otro = base64.urlsafe_b64encode(b'{"sub":"3","rol":"ADMIN","exp":9999999999}').rstrip(b"=").decode()
    with pytest.raises(NoAutenticado):
        seguridad.decodificar_token(f"{cabecera}.{otro}.{firma}")


def test_token_firmado_con_otra_clave_es_rechazado():
    falso = jwt.encode({"sub": "3", "rol": "ADMIN", "exp": int(time.time()) + 600},
                       "otra-clave-distinta-de-32-caracteres-xxxxxxxx", algorithm="HS256")
    with pytest.raises(NoAutenticado):
        seguridad.decodificar_token(falso)


def test_token_alg_none_es_rechazado():
    sin_firma = jwt.encode({"sub": "3", "rol": "ADMIN", "exp": int(time.time()) + 600},
                           key=None, algorithm="none")
    with pytest.raises(NoAutenticado):
        seguridad.decodificar_token(sin_firma)


def test_token_vencido_da_mensaje_de_sesion_vencida():
    vencido = jwt.encode({"sub": "1", "rol": "CLIENTE", "exp": int(time.time()) - 10},
                         get_settings().jwt_secret, algorithm="HS256")
    with pytest.raises(NoAutenticado) as e:
        seguridad.decodificar_token(vencido)
    assert "venció" in e.value.mensaje


def test_token_sin_exp_es_rechazado():
    sin_exp = jwt.encode({"sub": "1", "rol": "CLIENTE"}, get_settings().jwt_secret, algorithm="HS256")
    with pytest.raises(NoAutenticado):
        seguridad.decodificar_token(sin_exp)


def test_sin_jwt_secret_valido_no_se_emiten_tokens(monkeypatch):
    monkeypatch.setattr(get_settings(), "jwt_secret", "corta")
    with pytest.raises(ServicioNoDisponible):
        seguridad.crear_token(1, "CLIENTE")
