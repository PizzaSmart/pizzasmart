"""T3-11 / T3-12 · Tablero de pedidos y cambios de estado (HU-07), sin base de datos.

Criterios de HU-07:
  * PENDIENTE → EN_PREPARACION actualiza estado y fecha.
  * EN_PREPARACION → ENTREGADO es válido; saltar PENDIENTE → ENTREGADO da 409 sin tocar el estado.
  * Un filtro devuelve solo las coincidencias, y el detalle se consulta por id.
"""
from datetime import datetime

import pytest

from app.core.errores import TransicionInvalida
from app.modules.pedidos.servicio import validar_transicion
from tests.fakes import Entorno, pedido_valido

API = "/api/v1"
EMPLEADO = ("empleado@pizzasmart.co", "Empleado123*")
ADMIN = ("admin@pizzasmart.co", "Admin123*")


@pytest.fixture
def e():
    """Tres pedidos de la cliente: 1 PENDIENTE (27-nov), 2 EN_PREPARACION (26-nov), 3 ENTREGADO (25-nov)."""
    e = Entorno()
    h = e.login()
    for _ in range(3):
        assert e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=h).status_code == 201
    p1, p2, p3 = e.pedidos.pedidos
    p2["estado"], p2["creado_en"] = "EN_PREPARACION", datetime(2026, 11, 26, 19, 0)
    p3["estado"], p3["creado_en"] = "ENTREGADO", datetime(2026, 11, 25, 20, 0)
    e.empleado = e.login(*EMPLEADO)
    return e


def _estado(e, pedido_id):
    return e.pedidos.obtener(pedido_id)["estado"]


def _cambiar(e, pedido_id, estado, headers=None):
    return e.cliente.patch(f"{API}/pedidos/{pedido_id}/estado", json={"estado": estado},
                           headers=e.empleado if headers is None else headers)


# ---------------------------------------------------------------- reglas de transición (T3-12)
@pytest.mark.parametrize("actual,nuevo", [("PENDIENTE", "EN_PREPARACION"), ("EN_PREPARACION", "ENTREGADO")])
def test_transiciones_permitidas(actual, nuevo):
    validar_transicion(actual, nuevo)


@pytest.mark.parametrize("actual,nuevo", [
    ("PENDIENTE", "PENDIENTE"), ("PENDIENTE", "ENTREGADO"),
    ("EN_PREPARACION", "PENDIENTE"), ("EN_PREPARACION", "EN_PREPARACION"),
    ("ENTREGADO", "PENDIENTE"), ("ENTREGADO", "EN_PREPARACION"), ("ENTREGADO", "ENTREGADO"),
])
def test_transiciones_rechazadas(actual, nuevo):
    with pytest.raises(TransicionInvalida):
        validar_transicion(actual, nuevo)


# ---------------------------------------------------------------- cambio de estado (T3-11)
def test_pendiente_a_en_preparacion_actualiza_estado_y_fecha(e):
    antes = e.pedidos.obtener(1)["actualizado_en"]
    r = _cambiar(e, 1, "EN_PREPARACION")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["estado"] == "EN_PREPARACION" and d["codigo"] == "PS-1"
    assert datetime.fromisoformat(d["actualizado_en"]) > antes
    assert _estado(e, 1) == "EN_PREPARACION"


def test_en_preparacion_a_entregado(e):
    r = _cambiar(e, 2, "ENTREGADO")
    assert r.status_code == 200 and r.json()["estado"] == "ENTREGADO"


def test_flujo_completo_y_luego_ya_no_cambia(e):
    assert _cambiar(e, 1, "EN_PREPARACION").status_code == 200
    assert _cambiar(e, 1, "ENTREGADO").status_code == 200
    r = _cambiar(e, 1, "PENDIENTE")
    assert r.status_code == 409 and _estado(e, 1) == "ENTREGADO"


def test_admin_tambien_puede_cambiar_estados(e):
    assert _cambiar(e, 1, "EN_PREPARACION", e.login(*ADMIN)).status_code == 200


# ---------------------------------------------------------------- cambios rechazados (T3-12)
def test_saltar_a_entregado_da_409_sin_modificar_el_estado(e):
    r = _cambiar(e, 1, "ENTREGADO")
    assert r.status_code == 409
    err = r.json()["error"]
    assert err["codigo"] == "TRANSICION_INVALIDA"
    assert err["detalles"] == [{"estado_actual": "PENDIENTE", "estado_siguiente": "EN_PREPARACION"}]
    assert _estado(e, 1) == "PENDIENTE"


@pytest.mark.parametrize("pedido_id,estado", [(2, "PENDIENTE"), (2, "EN_PREPARACION"), (3, "EN_PREPARACION")])
def test_retroceder_o_repetir_da_409(e, pedido_id, estado):
    actual = _estado(e, pedido_id)
    assert _cambiar(e, pedido_id, estado).status_code == 409
    assert _estado(e, pedido_id) == actual


def test_si_otra_persona_lo_cambio_primero_da_409(e, monkeypatch):
    monkeypatch.setattr(e.pedidos, "cambiar_estado", lambda *a: False)  # el UPDATE no encontró el estado leído
    r = _cambiar(e, 1, "EN_PREPARACION")
    assert r.status_code == 409 and r.json()["error"]["codigo"] == "TRANSICION_INVALIDA"


@pytest.mark.parametrize("estado", ["CANCELADO", "en_preparacion", ""])
def test_estado_desconocido_da_422(e, estado):
    assert _cambiar(e, 1, estado).status_code == 422
    assert _estado(e, 1) == "PENDIENTE"


def test_pedido_inexistente_da_404(e):
    assert _cambiar(e, 999, "EN_PREPARACION").status_code == 404


def test_cliente_no_puede_cambiar_estados(e):
    r = _cambiar(e, 1, "EN_PREPARACION", e.login())
    assert r.status_code == 403 and _estado(e, 1) == "PENDIENTE"


def test_sin_sesion_no_puede_cambiar_estados(e):
    assert _cambiar(e, 1, "EN_PREPARACION", {}).status_code == 401


# ---------------------------------------------------------------- tablero con filtros (T3-11)
def _tablero(e, headers=None, **params):
    return e.cliente.get(f"{API}/pedidos", params=params, headers=e.empleado if headers is None else headers)


def test_tablero_lista_todos_del_mas_reciente_al_mas_antiguo(e):
    r = _tablero(e)
    assert r.status_code == 200
    filas = r.json()
    assert [f["id"] for f in filas] == [1, 2, 3]
    assert filas[0] == {
        "id": 1, "codigo": "PS-1", "estado": "PENDIENTE", "creado_en": "2026-11-27T12:00:00",
        "actualizado_en": "2026-11-27T12:00:00", "tipo_entrega": "DOMICILIO", "total": 70800.0, "unidades": 2,
        "nombre_cliente": "Camila Rojas",
    }


@pytest.mark.parametrize("estado,ids", [("PENDIENTE", [1]), ("EN_PREPARACION", [2]), ("ENTREGADO", [3])])
def test_filtro_por_estado_devuelve_solo_coincidencias(e, estado, ids):
    filas = _tablero(e, estado=estado).json()
    assert [f["id"] for f in filas] == ids and {f["estado"] for f in filas} == {estado}


def test_filtro_por_fechas_es_inclusivo(e):
    assert [f["id"] for f in _tablero(e, desde="2026-11-26").json()] == [1, 2]
    assert [f["id"] for f in _tablero(e, hasta="2026-11-26").json()] == [2, 3]
    assert [f["id"] for f in _tablero(e, desde="2026-11-26", hasta="2026-11-26").json()] == [2]


def test_filtros_combinados_sin_coincidencias_da_lista_vacia(e):
    r = _tablero(e, estado="ENTREGADO", desde="2026-11-27")
    assert r.status_code == 200 and r.json() == []


def test_el_detalle_del_filtrado_se_consulta_por_id(e):
    fila = _tablero(e, estado="EN_PREPARACION").json()[0]
    r = e.cliente.get(f"{API}/pedidos/{fila['id']}", headers=e.empleado)
    assert r.status_code == 200 and r.json()["estado"] == "EN_PREPARACION" and r.json()["items"]


def test_limite_de_filas(e):
    assert [f["id"] for f in _tablero(e, limite=2).json()] == [1, 2]
    assert _tablero(e, limite=0).status_code == 422


@pytest.mark.parametrize("params", [{"estado": "CANCELADO"}, {"desde": "27/11/2026"},
                                    {"desde": "2026-11-27", "hasta": "2026-11-26"}])
def test_filtros_invalidos_dan_422(e, params):
    assert _tablero(e, **params).status_code == 422


def test_tablero_solo_para_el_personal(e):
    assert _tablero(e, e.login()).status_code == 403
    assert _tablero(e, {}).status_code == 401
    assert _tablero(e, e.login(*ADMIN)).status_code == 200

