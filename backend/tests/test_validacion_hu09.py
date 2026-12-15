"""T4-13 · Validación de la HU-09: recomendaciones, casos sin coincidencias y funcionamiento sin IA externa.

Cada prueba corresponde a un criterio de aceptación de la HU-09 (evidencias CP-09, CP-10 y CP-11).
Las de esta parte usan solo el motor, así que corren en cualquier equipo; las de la API y la BD
real están en test_recomendaciones_api.py y test_recomendaciones_bd.py.
"""
import ast
import socket
from decimal import Decimal
from pathlib import Path

import pytest

from app.modules.recomendaciones import motor
from tests.datos_recomendaciones import candidatos

APP = Path(__file__).resolve().parents[1] / "app"
LIBRERIAS_IA = {"openai", "anthropic", "google", "cohere", "transformers", "langchain", "ollama",
                "mistralai", "groq", "huggingface_hub", "requests", "httpx", "urllib3", "aiohttp"}


@pytest.fixture
def sin_red(monkeypatch):
    """Cualquier intento de abrir una conexión de red hace fallar la prueba."""
    def prohibido(*_a, **_k):
        raise AssertionError("El asistente intentó usar la red")

    monkeypatch.setattr(socket, "socket", prohibido)
    monkeypatch.setattr(socket, "create_connection", prohibido)
    monkeypatch.setattr(socket, "getaddrinfo", prohibido)


# ---- Criterio 1 (CP-09): hay opciones dentro del presupuesto -------------------------------------
@pytest.mark.parametrize("gustos,evitar,presupuesto,personas", [
    (["queso"], ["chorizo"], 60000, 2),
    (["vegetales"], [], 40000, 1),
    (["picante"], ["champiñones"], 100000, 4),
    ([], [], 250000, 10),
    (["carne"], ["picante"], 39000, 2),
])
def test_cp09_maximo_tres_variantes_elegibles_con_precio_real_y_motivo(gustos, evitar, presupuesto, personas):
    datos = candidatos()
    precios = {(c["producto_id"], v["id"]): Decimal(v["precio"]) for c in datos for v in c["variantes"]}
    r = motor.recomendar(datos, gustos, evitar, Decimal(presupuesto), personas)

    assert r["tipo"] == "RECOMENDACIONES"
    assert 1 <= len(r["recomendaciones"]) <= 3
    for t in r["recomendaciones"]:
        # precio real: cada línea usa el precio del catálogo y el total es su suma
        for l in t["lineas"]:
            assert l["precio_unitario"] == precios[(t["producto_id"], l["variante_id"])]
            assert 1 <= l["cantidad"] <= 10
        assert t["total"] == sum(l["subtotal"] for l in t["lineas"]) <= Decimal(presupuesto)
        assert t["motivo"].endswith(".") and "presupuesto" in t["motivo"]
        pizza = next(c for c in datos if c["producto_id"] == t["producto_id"])
        assert not motor.coincidencias(motor.limpiar_terminos(evitar), pizza["ingredientes"])


# ---- Criterio 2 (CP-10): ninguna pizza cumple ------------------------------------------------------
@pytest.mark.parametrize("gustos,evitar,presupuesto,tipo", [
    (["piña"], [], 60000, "SIN_COINCIDENCIAS"),          # nadie la lleva (Hawaiana está inactiva)
    (["jamón serrano"], [], 60000, "SIN_COINCIDENCIAS"),  # solo Navarra, que no está disponible
    (["picante"], ["mozzarella"], 60000, "SIN_COINCIDENCIAS"),
    (["queso"], [], 1000, "PRESUPUESTO_INSUFICIENTE"),
])
def test_cp10_sin_coincidencias_sugiere_ajustar(gustos, evitar, presupuesto, tipo):
    r = motor.recomendar(candidatos(), gustos, evitar, Decimal(presupuesto), 2)
    assert r["tipo"] == tipo and r["recomendaciones"] == []
    assert "ajustar tus respuestas" in r["mensaje"]


# ---- Criterio 3 (CP-11): ranking solo con ENTREGADO -----------------------------------------------
def test_cp11_ranking_solo_cuenta_unidades_entregadas():
    # Las unidades del catálogo de prueba son las del seed contando SOLO PS-1044, 1046, 1047 y 1048.
    # Si se contaran los pedidos pendientes, Pamplona (1 más en PS-1050) quedaría sola en el puesto 1.
    r = motor.mas_vendidas(candidatos())
    assert [(i["nombre"], i["unidades_entregadas"]) for i in r["items"][:2]] == [("Margarita", 3), ("Pamplona", 3)]


# ---- Criterio 4: sin ventas entregadas ------------------------------------------------------------
def test_sin_ventas_entregadas_destacados_sin_afirmar_popularidad():
    r = motor.mas_vendidas(candidatos(sin_ventas=True))
    assert r["tipo"] == "DESTACADAS" and "no afirmamos" in r["aviso"]
    assert {i["etiqueta"] for i in r["items"]} == {"Destacado de la casa"}


# ---- Funcionamiento sin IA externa --------------------------------------------------------------
def test_funciona_sin_red(sin_red):
    r = motor.recomendar(candidatos(), ["queso"], ["chorizo"], Decimal("60000"), 2)
    assert r["tipo"] == "RECOMENDACIONES"
    assert motor.mas_vendidas(candidatos())["tipo"] == "MAS_VENDIDAS"


def test_mismo_pedido_misma_respuesta():
    """Determinista: sin modelos aleatorios ni servicios externos."""
    respuestas = {repr(motor.recomendar(candidatos(), ["queso"], [], Decimal("90000"), 3)) for _ in range(20)}
    assert len(respuestas) == 1


# T4-14 agregó la IA generativa del chat en su propio módulo (app/modules/asistente_ia), que es opcional.
# Las recomendaciones (HU-09) y el resto del backend siguen sin IA externa ni clientes HTTP.
MODULO_IA = APP / "modules" / "asistente_ia"


def _importaciones(archivo):
    usadas = set()
    for nodo in ast.walk(ast.parse(archivo.read_text(encoding="utf-8"))):
        if isinstance(nodo, ast.Import):
            usadas |= {a.name for a in nodo.names}
        elif isinstance(nodo, ast.ImportFrom) and nodo.module and nodo.level == 0:
            usadas.add(nodo.module)
    return usadas


MODULO_ENVIO = APP / "modules" / "envio"


def test_el_backend_no_importa_librerias_de_ia_ni_clientes_http():
    usadas = set()
    for archivo in APP.rglob("*.py"):
        if MODULO_IA in archivo.parents or MODULO_ENVIO in archivo.parents:
            continue  # asistente_ia (IA) y envio (T4-28: geocodificador por HTTP) son los únicos que hablan con servicios externos
        usadas |= {u.split(".")[0] for u in _importaciones(archivo)}
    assert not usadas & LIBRERIAS_IA, usadas & LIBRERIAS_IA


def test_las_recomendaciones_no_dependen_del_modulo_de_ia():
    for archivo in (APP / "modules" / "recomendaciones").rglob("*.py"):
        assert not any(u.startswith("app.modules.asistente_ia") for u in _importaciones(archivo)), archivo
