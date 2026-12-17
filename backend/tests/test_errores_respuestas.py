"""T4-23 · Respuestas de error coherentes: 500, 404, 405 y base caída, con el mismo formato y sin datos internos."""
import logging

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.main import PREFIJO_API, crear_app

ORIGEN = "http://localhost:5173"


def app_de_prueba():
    app = crear_app()

    @app.get("/prueba/explota")
    def _explota():
        raise RuntimeError("password=secreto host=10.0.0.5")

    @app.get("/prueba/base-caida")
    def _base_caida():
        raise psycopg.OperationalError("connection to server at 10.0.0.5 failed: password=secreto")

    return TestClient(app, raise_server_exceptions=False)


cliente = app_de_prueba()


def formato_comun(r, status, codigo):
    assert r.status_code == status
    assert r.headers["content-type"].startswith("application/json")
    error = r.json()["error"]
    assert set(error) == {"codigo", "mensaje", "detalles"}
    assert error["codigo"] == codigo and isinstance(error["mensaje"], str) and isinstance(error["detalles"], list)
    for prohibido in ("Traceback", "secreto", "10.0.0.5", "File \"", "psycopg"):
        assert prohibido not in r.text
    return error


def test_500_formato_comun_sin_trazas():
    formato_comun(cliente.get("/prueba/explota"), 500, "ERROR_INTERNO")


def test_500_lleva_cabeceras_cors_para_que_el_navegador_lo_lea():
    r = cliente.get("/prueba/explota", headers={"Origin": ORIGEN})
    assert r.status_code == 500
    assert r.headers["access-control-allow-origin"] == ORIGEN


def test_500_no_abre_cors_a_otros_origenes():
    r = cliente.get("/prueba/explota", headers={"Origin": "http://sitio-ajeno.example"})
    assert r.status_code == 500
    assert "access-control-allow-origin" not in r.headers


def test_500_se_registra_en_el_log_con_la_ruta(caplog):
    with caplog.at_level(logging.ERROR, logger="pizzasmart"):
        cliente.get("/prueba/explota")
    registro = next(r for r in caplog.records if "Error no controlado" in r.getMessage())
    assert "GET /prueba/explota" in registro.getMessage()
    assert registro.exc_info is not None  # la traza queda en el log, no en la respuesta


def test_404_de_ruta_inexistente():
    error = formato_comun(cliente.get(f"{PREFIJO_API}/no-existe"), 404, "NO_ENCONTRADO")
    assert error["mensaje"] == "El recurso solicitado no existe."


def test_404_fuera_del_prefijo_de_la_api():
    formato_comun(cliente.get("/no-existe-tampoco"), 404, "NO_ENCONTRADO")


@pytest.mark.parametrize("metodo", ["post", "put", "delete", "patch"])
def test_405_metodo_no_permitido(metodo):
    r = getattr(cliente, metodo)(f"{PREFIJO_API}/salud")
    error = formato_comun(r, 405, "METODO_NO_PERMITIDO")
    assert error["mensaje"] == "Método no permitido para esta ruta."


def test_base_de_datos_caida_a_mitad_de_la_peticion_da_503(caplog):
    with caplog.at_level(logging.ERROR, logger="pizzasmart"):
        error = formato_comun(cliente.get("/prueba/base-caida"), 503, "SERVICIO_NO_DISPONIBLE")
    assert "base de datos" in error["mensaje"]
    assert any("Base de datos no disponible" in r.getMessage() and "/prueba/base-caida" in r.getMessage() for r in caplog.records)


def test_mensajes_de_validacion_en_espanol():
    from pydantic import BaseModel, Field, ValidationError
    from app.core.errores import mensaje_en_espanol

    class M(BaseModel):
        nombre: str = Field(min_length=1, max_length=5)
        edad: int = Field(ge=1, le=10)

    errores = {e["loc"][0] + ":" + e["type"]: mensaje_en_espanol(e)
               for e in _errores(M, {"nombre": "abcdefgh", "edad": 99})}
    assert errores["nombre:string_too_long"] == "Es demasiado largo: máximo 5 caracteres."
    assert errores["edad:less_than_equal"] == "Debe ser menor o igual a 10."
    faltan = [mensaje_en_espanol(e) for e in _errores(M, {})]
    assert faltan == ["Este campo es obligatorio.", "Este campo es obligatorio."]
    assert not any("String should" in m or "Field required" in m for m in faltan)


def _errores(modelo, datos):
    from pydantic import ValidationError
    try:
        modelo(**datos)
    except ValidationError as exc:
        return exc.errors()
    return []
