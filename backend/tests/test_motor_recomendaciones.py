"""T3-13 · Motor de recomendaciones según ingredientes, presupuesto y personas (HU-09).

Prueban el motor puro (sin base de datos, sin FastAPI y sin red) con el catálogo del seed.
"""
from decimal import Decimal

import pytest

from app.modules.recomendaciones import motor
from tests.datos_recomendaciones import candidatos


def nombres(respuesta, campo="recomendaciones"):
    return [t["nombre"] for t in respuesta[campo]]


# ---- ejemplo del diseño T3-01 -----------------------------------------------------------------
def test_ejemplo_del_diseno_queso_sin_chorizo_60000_dos_personas():
    r = motor.recomendar(candidatos(), ["Queso"], ["chorizo"], Decimal("60000"), 2)
    assert r["tipo"] == "RECOMENDACIONES"
    assert nombres(r) == ["Margarita", "Vegetariana", "Cuatro quesos"]
    assert [t["titulo"] for t in r["recomendaciones"]] == [
        "Margarita · Mediana", "Vegetariana · Mediana", "Cuatro quesos · Mediana"]
    assert [t["total"] for t in r["recomendaciones"]] == [Decimal("32900.00"), Decimal("36900.00"),
                                                          Decimal("41900.00")]
    assert r["mensaje"] == ("Estas opciones llevan queso y no llevan chorizo: Margarita ($ 32.900, mediana), "
                            "Vegetariana ($ 36.900, mediana) y Cuatro quesos ($ 41.900, mediana).")


def test_maximo_tres_con_precio_real_y_motivo():
    r = motor.recomendar(candidatos(), [], [], Decimal("500000"), 2)
    assert r["tipo"] == "RECOMENDACIONES" and len(r["recomendaciones"]) == 3
    for t in r["recomendaciones"]:
        assert t["total"] > 0 and t["total"] <= Decimal("500000")
        assert t["motivo"] and t["lineas"]
        assert sum(l["subtotal"] for l in t["lineas"]) == t["total"]


# ---- ingredientes ------------------------------------------------------------------------------
@pytest.mark.parametrize("gusto,esperadas", [
    ("queso", {"Cuatro quesos", "Margarita", "Pamplona", "Vegetariana", "Diablo"}),
    ("picante", {"Diablo"}),
    ("vegetales", {"Vegetariana", "Pamplona"}),
    ("carne", {"Pamplona", "Diablo"}),
    ("Champiñón", {"Vegetariana"}),          # sin tilde, singular/plural
    ("CHORIZO", {"Pamplona"}),
    ("gorgonzola", {"Cuatro quesos"}),
])
def test_gustos_encuentran_las_pizzas_que_los_llevan(gusto, esperadas):
    r = motor.recomendar(candidatos(), [gusto], [], Decimal("1000000"), 1)
    elegidas = set(nombres(r))
    assert elegidas <= esperadas and len(elegidas) == min(3, len(esperadas))


def test_lo_que_no_quiere_nunca_se_ofrece():
    r = motor.recomendar(candidatos(), [], ["queso"], Decimal("1000000"), 2)
    # Todas llevan algún queso: no queda ninguna, ni siquiera como alternativa.
    assert r["tipo"] == "SIN_COINCIDENCIAS" and r["recomendaciones"] == [] and r["alternativas"] == []

    r = motor.recomendar(candidatos(), ["queso"], ["picante", "champiñones"], Decimal("1000000"), 2)
    assert "Diablo" not in nombres(r) and "Vegetariana" not in nombres(r)


def test_mas_gustos_cumplidos_va_primero():
    r = motor.recomendar(candidatos(), ["chorizo", "pimiento"], [], Decimal("1000000"), 2)
    assert nombres(r)[0] == "Pamplona"  # cumple los dos
    assert r["recomendaciones"][0]["motivo"].startswith("Lleva chorizo y pimiento")


def test_sin_preferencia_y_ninguno_no_filtran():
    r = motor.recomendar(candidatos(), ["Sin preferencia"], ["Ninguno"], Decimal("1000000"), 2)
    assert r["gustos"] == [] and r["evitar"] == [] and len(r["recomendaciones"]) == 3


def test_palabras_que_no_son_ingredientes_se_informan():
    r = motor.recomendar(candidatos(), ["hola", "de"], [], Decimal("100000"), 2)
    assert r["no_reconocidos"] == ["hola"]  # «de» se ignora
    assert r["tipo"] == "SIN_COINCIDENCIAS"


# ---- personas y tamaños --------------------------------------------------------------------------
@pytest.mark.parametrize("personas,descripcion,total", [
    (1, "Personal", Decimal("22900")),
    (2, "Mediana", Decimal("32900")),
    (3, "Familiar", Decimal("48900")),
    (4, "Familiar", Decimal("48900")),
    (5, "1 Familiar + 1 Personal", Decimal("71800")),
    (8, "2 Familiar", Decimal("97800")),
    (50, "10 Familiar + 5 Mediana", Decimal("653500")),  # máx. 10 por tamaño
])
def test_tamano_mas_barato_que_alcanza_para_las_personas(personas, descripcion, total):
    margarita = next(c for c in candidatos() if c["nombre"] == "Margarita")
    plan = motor.plan_para_personas(margarita["variantes"], personas)
    assert plan.descripcion == descripcion and plan.total == total
    capacidad = sum(l["cantidad"] * {"Personal": 1, "Mediana": 2, "Familiar": 4}[l["nombre"]] for l in plan.lineas)
    assert capacidad >= personas
    assert all(l["cantidad"] <= 10 for l in plan.lineas)  # límite del carrito


def test_porciones_por_diametro_o_nombre():
    assert motor.porciones({"diametro_cm": 25}) == 1
    assert motor.porciones({"diametro_cm": 33}) == 2
    assert motor.porciones({"diametro_cm": 40}) == 4
    assert motor.porciones({"diametro_cm": None, "nombre": "Familiar"}) == 4
    assert motor.porciones({"nombre": "Personal"}) == 1


def test_mas_de_50_personas_se_atiende_por_telefono():
    r = motor.recomendar(candidatos(), ["queso"], [], Decimal("5000000"), 51)
    assert r["tipo"] == "GRUPO_GRANDE" and "+57 601 555 0198" in r["mensaje"]
    assert r["recomendaciones"] == [] and r["alternativas"] == []


def test_cincuenta_personas_si_se_recomiendan():
    r = motor.recomendar(candidatos(), [], [], Decimal("5000000"), 50)
    assert r["tipo"] == "RECOMENDACIONES"


# ---- presupuesto --------------------------------------------------------------------------------
def test_el_presupuesto_es_un_tope_inclusivo():
    r = motor.recomendar(candidatos(), ["queso"], [], Decimal("32900"), 2)
    assert nombres(r) == ["Margarita"]
    assert r["mensaje"].startswith("Esta opción lleva queso:")


def test_presupuesto_insuficiente_informa_la_opcion_mas_economica():
    r = motor.recomendar(candidatos(), ["queso"], [], Decimal("1000"), 2)
    assert r["tipo"] == "PRESUPUESTO_INSUFICIENTE" and r["recomendaciones"] == []
    assert r["mensaje"] == ("Con esas preferencias, la opción más económica para 2 personas cuesta $ 32.900, "
                            "por encima de tu presupuesto de $ 1.000. ¿Quieres ajustar tus respuestas?")
    assert nombres(r, "alternativas") == ["Margarita"]


def test_formato_de_pesos():
    assert motor.pesos(Decimal("60000")) == "$ 60.000"
    assert motor.pesos(Decimal("1234567.00")) == "$ 1.234.567"
