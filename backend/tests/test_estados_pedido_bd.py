"""T3-11 / T3-12 · Tablero y cambios de estado contra PostgreSQL real (con los pedidos del seed).

Se saltan si no existe TEST_DATABASE_URL. Reutilizan las fixtures de test_pedidos_bd.py: un esquema
temporal con esquema.sql, las cuentas demo y datos_demo.sql (pedidos PS-1044 ... PS-1050).
"""
from datetime import date

import pytest

from app.main import PREFIJO_API
from app.modules.pedidos.repositorio import RepositorioPedidos
from tests.test_pedidos_bd import URL, _login, api, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
EMPLEADO = ("empleado@pizzasmart.co", "Empleado123*")


def _fila(db, pedido_id):
    return db.execute("SELECT estado, actualizado_en FROM pedidos WHERE id = %s", (pedido_id,)).fetchone()


@pytest.mark.parametrize("estado,ids", [
    (None, [1050, 1049, 1048, 1047, 1046, 1044]),
    ("ENTREGADO", [1048, 1047, 1046, 1044]),
    ("EN_PREPARACION", [1049]),
    ("PENDIENTE", [1050]),
])
def test_listar_filtra_por_estado(db, estado, ids):
    filas = RepositorioPedidos(db).listar(estado, None, None, 100)
    assert [f["id"] for f in filas] == ids
    assert all(f["unidades"] > 0 and f["nombre_cliente"] for f in filas)


def test_listar_filtra_por_dias_inclusivos(db):
    repo = RepositorioPedidos(db)
    assert [f["id"] for f in repo.listar(None, date(2026, 11, 10), date(2026, 11, 10), 100)] == [1044]
    assert [f["id"] for f in repo.listar(None, date(2026, 11, 11), None, 100)] == [1050, 1049, 1048, 1047, 1046]
    assert repo.listar("PENDIENTE", None, date(2026, 11, 11), 100) == []
    assert len(repo.listar(None, None, None, 2)) == 2


def test_cambiar_estado_actualiza_estado_y_fecha(db):
    antes = _fila(db, 1050)
    assert RepositorioPedidos(db).cambiar_estado(1050, "PENDIENTE", "EN_PREPARACION") is True
    despues = _fila(db, 1050)
    assert despues["estado"] == "EN_PREPARACION" and despues["actualizado_en"] > antes["actualizado_en"]


def test_cambiar_estado_no_pisa_un_cambio_ajeno(db):
    """Si el estado ya no es el que se leyó (otra persona lo cambió), no se toca nada."""
    antes = _fila(db, 1049)  # EN_PREPARACION
    assert RepositorioPedidos(db).cambiar_estado(1049, "PENDIENTE", "EN_PREPARACION") is False
    assert _fila(db, 1049) == antes


def test_api_flujo_de_estados_con_bd_real(api, db):
    h = _login(api, *EMPLEADO)
    url = f"{PREFIJO_API}/pedidos/1050/estado"

    r = api.patch(url, json={"estado": "ENTREGADO"}, headers=h)  # salto: rechazado
    assert r.status_code == 409 and _fila(db, 1050)["estado"] == "PENDIENTE"

    assert api.patch(url, json={"estado": "EN_PREPARACION"}, headers=h).json()["estado"] == "EN_PREPARACION"
    assert api.patch(url, json={"estado": "ENTREGADO"}, headers=h).json()["estado"] == "ENTREGADO"
    assert api.patch(url, json={"estado": "PENDIENTE"}, headers=h).status_code == 409
    assert _fila(db, 1050)["estado"] == "ENTREGADO"

    tablero = api.get(f"{PREFIJO_API}/pedidos", params={"estado": "ENTREGADO"}, headers=h).json()
    assert [f["codigo"] for f in tablero] == ["PS-1050", "PS-1048", "PS-1047", "PS-1046", "PS-1044"]


def test_api_cliente_no_ve_el_tablero_ni_cambia_estados(api, db):
    h = _login(api)
    assert api.get(f"{PREFIJO_API}/pedidos", headers=h).status_code == 403
    assert api.patch(f"{PREFIJO_API}/pedidos/1050/estado", json={"estado": "EN_PREPARACION"},
                     headers=h).status_code == 403
    assert _fila(db, 1050)["estado"] == "PENDIENTE"
