"""T2-10 / T2-11: reglas de cálculo del pedido (funciones puras, sin BD)."""
from decimal import Decimal

import pytest

from app.core.errores import DatosInvalidos
from app.modules.pedidos import calculos as c

D = Decimal

ZONAS = [
    {"nombre": "Zona cercana", "km_min": D("0"), "km_max": D("3"), "precio": D("5000")},
    {"nombre": "Zona intermedia", "km_min": D("3"), "km_max": D("6"), "precio": D("7500")},
    {"nombre": "Zona extendida", "km_min": D("6"), "km_max": D("10"), "precio": D("11000")},
    {"nombre": "Perímetro exterior", "km_min": D("10"), "km_max": D("15"), "precio": D("15000")},
]


def test_precio_unitario_suma_el_adicional_que_puede_ser_negativo():
    assert c.precio_unitario("38900", "-10000") == D("28900")
    assert c.precio_unitario(D("38900"), D("0")) == D("38900")
    assert c.precio_unitario(D("38900"), D("16000")) == D("54900")
    assert c.precio_unitario(D("38900"), None) == D("38900")


def test_consolidar_une_lineas_repetidas():
    r = c.consolidar_lineas([(1, 2, 3), (1, 2, 4), (4, 11, 1)])
    assert r == {(1, 2): 7, (4, 11): 1}


def test_limite_de_10_unidades_por_variante_exacto():
    assert c.consolidar_lineas([(1, 2, 10)]) == {(1, 2): 10}
    with pytest.raises(DatosInvalidos) as e:
        c.consolidar_lineas([(1, 2, 11)])
    assert e.value.mensaje == c.MENSAJE_LIMITE


def test_limite_se_aplica_a_la_suma_de_lineas_repetidas():
    with pytest.raises(DatosInvalidos):
        c.consolidar_lineas([(1, 2, 6), (1, 2, 5)])


def test_variantes_distintas_no_se_suman_entre_si():
    assert c.consolidar_lineas([(1, 1, 10), (1, 2, 10)]) == {(1, 1): 10, (1, 2): 10}


def test_cantidad_cero_o_negativa_se_rechaza():
    for malo in (0, -1):
        with pytest.raises(DatosInvalidos):
            c.consolidar_lineas([(1, 1, malo)])


@pytest.mark.parametrize("subtotal,pct,esperado", [
    ("104700", 10, "10470"),
    ("124700", 10, "12470"),
    ("32905", 10, "3291"),   # 3290,5 → sube (mitad hacia arriba, como Math.round)
    ("100000", None, "0"),
    ("100000", 0, "0"),
    ("100000", 100, "100000"),
])
def test_descuento_redondea_a_pesos_mitad_hacia_arriba(subtotal, pct, esperado):
    assert c.calcular_descuento(D(subtotal), pct) == D(esperado)


@pytest.mark.parametrize("km,zona", [
    ("0.5", "Zona cercana"), ("2", "Zona cercana"), ("3", "Zona cercana"),
    ("3.01", "Zona intermedia"), ("5", "Zona intermedia"), ("6", "Zona intermedia"),
    ("8", "Zona extendida"), ("10", "Zona extendida"),
    ("12", "Perímetro exterior"), ("15", "Perímetro exterior"),
])
def test_zona_por_distancia_limite_superior_incluido(km, zona):
    assert c.zona_para(D(km), ZONAS)["nombre"] == zona


@pytest.mark.parametrize("km", ["0", "15.01", "40"])
def test_fuera_de_cobertura_no_tiene_zona(km):
    assert c.zona_para(D(km), ZONAS) is None


def test_totales_pedido_demo_1_domicilio_sin_cupon():
    lineas = [{"precio_unitario": D("32900"), "cantidad": 2}, {"precio_unitario": D("38900"), "cantidad": 1}]
    t = c.calcular_totales(lineas, None, D("5000"))
    assert t == {"subtotal": D("104700"), "descuento": D("0"), "costo_envio": D("5000"), "total": D("109700")}


def test_totales_pedido_demo_2_recoger_con_cupon():
    lineas = [{"precio_unitario": D("40900"), "cantidad": 2}, {"precio_unitario": D("42900"), "cantidad": 1}]
    t = c.calcular_totales(lineas, 10, D("0"))
    assert t["subtotal"] == D("124700")
    assert t["descuento"] == D("12470")
    assert t["total"] == D("112230")


def test_total_siempre_es_subtotal_menos_descuento_mas_envio():
    lineas = [{"precio_unitario": D("28900"), "cantidad": 3}, {"precio_unitario": D("54900"), "cantidad": 7}]
    for pct in (None, 10, 33, 100):
        t = c.calcular_totales(lineas, pct, D("11000"))
        assert t["total"] == t["subtotal"] - t["descuento"] + t["costo_envio"]
        assert t["total"] >= 0
