"""T3-09 · Administración de productos y variantes contra PostgreSQL real.

Se saltan si no existe TEST_DATABASE_URL. Reutilizan las fixtures de test_pedidos_bd.py: un esquema
temporal con esquema.sql, las cuentas demo y datos_demo.sql (7 productos, 21 variantes, pedidos
PS-1044 ... PS-1050). Comprueban que lo que hace el administrador se ve en la carta pública y en
la validación del carrito, y que las restricciones de la BD respaldan las reglas.
"""
import pytest

from app.main import PREFIJO_API
from app.modules.admin_catalogo.repositorio import RepositorioAdminCatalogo
from tests.test_pedidos_bd import URL, _login, api, contar, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
ADMIN = ("admin@pizzasmart.co", "Admin123*")
A = f"{PREFIJO_API}/admin"

NUEVO = {
    "categoria_id": 3, "nombre": "Pesto Verde", "descripcion": "Pesto, mozzarella y tomates secos.",
    "precio_base": 37900, "imagen_url": "/img/pizza-8.jpg", "ingredientes": [2],
    "variantes": [{"nombre": "Personal", "diametro_cm": 25, "precio_adicional": -10000},
                  {"nombre": "Mediana", "diametro_cm": 33, "precio_adicional": 0}],
}


@pytest.fixture
def h(api):
    return _login(api, *ADMIN)


def test_listado_admin_ve_todo_el_catalogo(api, h):
    filas = api.get(f"{A}/productos", headers=h).json()
    assert len(filas) == 7 and sum(len(p["variantes"]) for p in filas) == 21
    hawaiana = next(p for p in filas if p["nombre"] == "Hawaiana")
    assert hawaiana["activo"] is False  # la carta pública no la muestra; el panel sí
    assert [p["id"] for p in api.get(f"{A}/productos", params={"activo": False}, headers=h).json()] == [7]
    con_pedidos = {p["id"] for p in filas if p["tiene_pedidos"]}
    assert con_pedidos and con_pedidos <= {1, 2, 3, 4, 5, 6, 7}


def test_crear_producto_queda_en_la_bd_y_en_la_carta(api, db, h):
    r = api.post(f"{A}/productos", json=NUEVO, headers=h)
    assert r.status_code == 201, r.text
    pid = r.json()["id"]
    assert contar(db, "productos") == 8 and contar(db, "variantes_producto") == 23

    publico = api.get(f"{PREFIJO_API}/productos/{pid}").json()
    assert publico["nombre"] == "Pesto Verde" and publico["precio_desde"] == 27900
    assert [v["precio_total"] for v in publico["variantes"]] == [27900, 37900]
    assert [i["id"] for i in publico["ingredientes"]] == [2]
    assert pid in [p["id"] for p in api.get(f"{PREFIJO_API}/categorias/3/productos").json()]


def test_crear_es_atomico_si_falla_una_variante(db, esquema):
    """Si la BD rechaza una variante (nombre repetido), no queda ni el producto ni las demás."""
    from tests.test_pedidos_bd import _conectar
    from app.core.errores import Conflicto
    with _conectar(esquema) as conn:
        repo = RepositorioAdminCatalogo(conn)
        producto = {k: NUEVO[k] for k in ("categoria_id", "nombre", "descripcion", "precio_base", "imagen_url")}
        producto |= {"disponible": True, "activo": True}
        variantes = [{"nombre_variante": "Mediana", "precio_adicional": 0, "activo": True}] * 2
        with pytest.raises(Conflicto):
            repo.crear(producto, variantes, [2])
    assert contar(db, "productos") == 7 and contar(db, "variantes_producto") == 21


def test_desactivar_y_agotar_se_reflejan_en_la_carta_y_el_carrito(api, h):
    item = {"items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1}], "tipo_entrega": "RECOGER"}
    assert api.post(f"{PREFIJO_API}/pedidos/cotizacion", json=item).status_code == 200

    assert api.patch(f"{A}/productos/4", json={"disponible": False}, headers=h).status_code == 200
    assert api.get(f"{PREFIJO_API}/productos/4").json()["disponible"] is False
    assert api.post(f"{PREFIJO_API}/pedidos/cotizacion", json=item).status_code in (404, 409)

    assert api.patch(f"{A}/productos/4", json={"disponible": True, "activo": False}, headers=h).status_code == 200
    assert api.get(f"{PREFIJO_API}/productos/4").status_code == 404
    assert 4 not in [p["id"] for p in api.get(f"{PREFIJO_API}/productos").json()]

    assert api.patch(f"{A}/productos/4", json={"activo": True}, headers=h).status_code == 200
    assert api.post(f"{PREFIJO_API}/pedidos/cotizacion", json=item).status_code == 200


def test_cambio_de_precio_llega_al_carrito(api, db, h):
    """El admin sube la Margarita: un carrito con el precio viejo recibe 409 PRECIO_CAMBIADO."""
    assert api.patch(f"{A}/productos/4", json={"precio_base": 36000}, headers=h).status_code == 200
    assert db.execute("SELECT precio_base FROM productos WHERE id = 4").fetchone()["precio_base"] == 36000
    item = {"items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1, "precio_unitario_esperado": 32900}],
            "tipo_entrega": "RECOGER"}
    r = api.post(f"{PREFIJO_API}/pedidos/cotizacion", json=item)
    assert r.status_code == 409 and r.json()["error"]["codigo"] == "PRECIO_CAMBIADO"


def test_patch_ingredientes_reemplaza_la_lista(api, db, h):
    p = api.patch(f"{A}/productos/1", json={"ingredientes": [2]}, headers=h).json()
    assert [i["id"] for i in p["ingredientes"]] == [2]
    filas = db.execute("SELECT ingrediente_id FROM productos_ingredientes WHERE producto_id = 1").fetchall()
    assert [f["ingrediente_id"] for f in filas] == [2]


def test_variantes_crud_con_bd_real(api, db, h):
    pid = api.post(f"{A}/productos", json=NUEVO, headers=h).json()["id"]
    url = f"{A}/productos/{pid}/variantes"

    p = api.post(url, json={"nombre": "Familiar", "diametro_cm": 40, "precio_adicional": 16000}, headers=h).json()
    fam = next(v for v in p["variantes"] if v["nombre"] == "Familiar")
    assert fam["precio_total"] == 53900

    p = api.patch(f"{url}/{fam['id']}", json={"precio_adicional": 18000, "activo": False}, headers=h).json()
    fila = db.execute("SELECT precio_adicional, activo FROM variantes_producto WHERE id = %s", (fam["id"],)).fetchone()
    assert fila == {"precio_adicional": 18000, "activo": False}
    # la variante inactiva no aparece en la carta pública
    assert "Familiar" not in [v["nombre"] for v in api.get(f"{PREFIJO_API}/productos/{pid}").json()["variantes"]]

    assert api.delete(f"{url}/{fam['id']}", headers=h).status_code == 200
    assert db.execute("SELECT 1 FROM variantes_producto WHERE id = %s", (fam["id"],)).fetchone() is None

    assert api.post(url, json={"nombre": "mediana"}, headers=h).status_code == 422


def test_no_se_borra_lo_que_tiene_pedidos(api, db, h):
    vendida = db.execute("SELECT producto_id, variante_id FROM detalle_pedido ORDER BY id LIMIT 1").fetchone()
    r = api.delete(f"{A}/productos/{vendida['producto_id']}", headers=h)
    assert r.status_code == 409
    r = api.delete(f"{A}/productos/{vendida['producto_id']}/variantes/{vendida['variante_id']}", headers=h)
    assert r.status_code == 409
    assert contar(db, "productos") == 7 and contar(db, "variantes_producto") == 21


def test_la_bd_tambien_impide_borrar_con_pedidos(db, esquema):
    """Respaldo si dos personas actúan a la vez: el FK RESTRICT se traduce a 409, no a 500."""
    from tests.test_pedidos_bd import _conectar
    from app.core.errores import Conflicto
    vendida = db.execute("SELECT producto_id FROM detalle_pedido ORDER BY id LIMIT 1").fetchone()
    with _conectar(esquema) as conn, pytest.raises(Conflicto):
        RepositorioAdminCatalogo(conn).eliminar(vendida["producto_id"])
    assert contar(db, "productos") == 7


def test_eliminar_producto_nuevo_borra_sus_variantes(api, db, h):
    pid = api.post(f"{A}/productos", json=NUEVO, headers=h).json()["id"]
    assert api.delete(f"{A}/productos/{pid}", headers=h).status_code == 204
    assert contar(db, "productos") == 7 and contar(db, "variantes_producto") == 21
    assert db.execute("SELECT 1 FROM productos_ingredientes WHERE producto_id = %s", (pid,)).fetchone() is None


def test_nombre_repetido_e_inyeccion(api, db, h):
    assert api.post(f"{A}/productos", json=NUEVO | {"nombre": "PAMPLONA"}, headers=h).status_code == 409
    malicioso = "x'); DROP TABLE productos; --"
    r = api.post(f"{A}/productos", json=NUEVO | {"nombre": malicioso}, headers=h)
    assert r.status_code == 201 and r.json()["nombre"] == malicioso
    assert contar(db, "productos") == 8
    assert api.get(f"{A}/productos", params={"categoria_id": "1 OR 1=1"}, headers=h).status_code == 422


def test_ingredientes_del_formulario(api, h):
    nombres = [i["nombre"] for i in api.get(f"{A}/ingredientes", headers=h).json()]
    assert "Mozzarella" in nombres and nombres == sorted(nombres)
