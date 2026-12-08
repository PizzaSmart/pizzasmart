"""T3-14 · Más vendidas (solo ENTREGADO), destacados sin ventas y alternativas sin coincidencias."""
from decimal import Decimal

from app.modules.recomendaciones import motor
from tests.datos_recomendaciones import candidatos


def test_ranking_por_unidades_entregadas_y_empate_por_menor_precio():
    r = motor.mas_vendidas(candidatos())
    assert r["tipo"] == "MAS_VENDIDAS" and r["aviso"] is None
    # Margarita y Pamplona tienen 3: gana la más barata. Cuatro quesos y Vegetariana tienen 2: idem.
    assert [(i["puesto"], i["nombre"], i["unidades_entregadas"]) for i in r["items"]] == [
        (1, "Margarita", 3), (2, "Pamplona", 3), (3, "Vegetariana", 2)]
    assert all(i["etiqueta"] == "Más entregada" for i in r["items"])
    assert r["items"][0]["precio_desde"] == Decimal("22900.00") and r["items"][0]["variante"] == "Personal"


def test_limite_del_ranking():
    assert len(motor.mas_vendidas(candidatos(), 5)["items"]) == 5
    assert len(motor.mas_vendidas(candidatos(), 1)["items"]) == 1


def test_solo_aparecen_pizzas_con_ventas_entregadas():
    datos = candidatos()
    for c in datos:
        if c["nombre"] != "Diablo":
            c["unidades_entregadas"] = 0
    r = motor.mas_vendidas(datos)
    assert [i["nombre"] for i in r["items"]] == ["Diablo"]


def test_sin_ventas_entregadas_son_destacados_sin_afirmar_popularidad():
    r = motor.mas_vendidas(candidatos(sin_ventas=True))
    assert r["tipo"] == "DESTACADAS"
    assert r["aviso"] == ("Aún no hay pedidos entregados, así que son destacados de la casa; "
                          "no afirmamos cuáles son las más populares.")
    assert all(i["puesto"] is None and i["unidades_entregadas"] is None for i in r["items"])
    assert all(i["etiqueta"] == "Destacado de la casa" for i in r["items"])
    assert "vendid" not in r["mensaje"].lower() and "popular" not in r["mensaje"].lower()
    assert [i["nombre"] for i in r["items"]] == ["Margarita", "Cuatro quesos", "Pamplona"]  # orden de la carta


def test_etiquetas_en_las_recomendaciones():
    datos = candidatos()
    next(c for c in datos if c["nombre"] == "Vegetariana")["unidades_entregadas"] = 0
    r = motor.recomendar(datos, ["champiñones"], [], Decimal("100000"), 2)
    assert r["recomendaciones"][0]["etiqueta"] == "Disponible"  # otras tienen ventas, esta no

    r = motor.recomendar(candidatos(sin_ventas=True), ["queso"], [], Decimal("100000"), 2)
    assert {t["etiqueta"] for t in r["recomendaciones"]} == {"Destacado de la casa"}
    assert r["aviso"] and "unidades entregadas" not in " ".join(t["motivo"] for t in r["recomendaciones"])


def test_sin_coincidencias_ofrece_alternativas_reales():
    r = motor.recomendar(candidatos(), ["piña"], ["picante"], Decimal("60000"), 2)
    assert r["tipo"] == "SIN_COINCIDENCIAS" and r["recomendaciones"] == []
    assert r["mensaje"] == "No encontré pizzas con esas preferencias. ¿Quieres ajustar tus respuestas?"
    alternativas = r["alternativas"]
    assert 1 <= len(alternativas) <= 3
    assert "Diablo" not in [a["nombre"] for a in alternativas]  # se respeta lo que no quiere
    assert all(a["total"] <= Decimal("60000") for a in alternativas)  # y el presupuesto
    assert [a["nombre"] for a in alternativas] == ["Margarita", "Pamplona", "Vegetariana"]  # más entregadas


def test_sin_coincidencias_y_sin_presupuesto_no_inventa_alternativas():
    r = motor.recomendar(candidatos(), ["piña"], [], Decimal("1000"), 2)
    assert r["tipo"] == "SIN_COINCIDENCIAS" and r["alternativas"] == []
