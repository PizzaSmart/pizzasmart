"""T3-09 · API de administración de productos y variantes (HU-06), sin base de datos.

Reglas que se prueban:
  * Solo ADMIN: anónimo 401, cliente y empleado 403.
  * Crear producto con variantes e ingredientes; precio final de cada variante > 0.
  * Editar campos sueltos (PATCH), activar/desactivar y marcar como no disponible.
  * No se elimina un producto o variante con pedidos (409) ni la única variante (409).
La parte con PostgreSQL real está en test_admin_productos_bd.py.
"""
from decimal import Decimal

import pytest

from tests.fakes import Entorno

API = "/api/v1/admin"
ADMIN = ("admin@pizzasmart.co", "Admin123*")
EMPLEADO = ("empleado@pizzasmart.co", "Empleado123*")


@pytest.fixture
def e():
    e = Entorno()
    e.admin = e.login(*ADMIN)
    return e


def nuevo(**cambios):
    cuerpo = {
        "categoria_id": 3,
        "nombre": "Pesto Verde",
        "descripcion": "Pesto de albahaca, mozzarella y tomates secos.",
        "precio_base": 37900,
        "imagen_url": "/img/pizza-8.jpg",
        "ingredientes": [2, 3],
        "variantes": [
            {"nombre": "Personal", "diametro_cm": 25, "precio_adicional": -10000},
            {"nombre": "Mediana", "diametro_cm": 33, "precio_adicional": 0},
            {"nombre": "Familiar", "diametro_cm": 40, "precio_adicional": 16000},
        ],
    }
    cuerpo.update(cambios)
    return cuerpo


def _error(r, status, codigo):
    assert r.status_code == status, r.text
    assert r.json()["error"]["codigo"] == codigo
    return r.json()["error"]


# ---------------------------------------------------------------- permisos
@pytest.mark.parametrize("metodo,ruta", [
    ("GET", "/productos"), ("GET", "/productos/1"), ("POST", "/productos"), ("PATCH", "/productos/1"),
    ("DELETE", "/productos/4"), ("POST", "/productos/1/variantes"), ("PATCH", "/productos/1/variantes/1"),
    ("DELETE", "/productos/1/variantes/1"), ("GET", "/ingredientes"),
])
def test_solo_el_administrador_gestiona_el_catalogo(metodo, ruta):
    e = Entorno()
    assert e.cliente.request(metodo, API + ruta, json={}).status_code == 401
    for perfil in [("cliente@pizzasmart.co", "Cliente123*"), EMPLEADO]:
        r = e.cliente.request(metodo, API + ruta, json={}, headers=e.login(*perfil))
        _error(r, 403, "SIN_PERMISO")
    assert len(e.admin_catalogo.productos) == 3  # nada cambió


# ---------------------------------------------------------------- lectura
def test_listado_incluye_inactivos_variantes_y_precios(e):
    r = e.cliente.get(f"{API}/productos", headers=e.admin)
    assert r.status_code == 200
    nombres = [p["nombre"] for p in r.json()]
    assert nombres == ["Hawaiana", "Margarita", "Pamplona"]
    pamplona = r.json()[2]
    assert pamplona["tiene_pedidos"] is True and pamplona["precio_desde"] == 28900
    assert [(v["nombre"], v["precio_total"], v["tiene_pedidos"]) for v in pamplona["variantes"]] == [
        ("Personal", 28900, False), ("Mediana", 38900, True), ("Familiar", 54900, False)]
    assert pamplona["categoria"] == {"id": 2, "nombre": "Especiales"}


@pytest.mark.parametrize("params,esperados", [
    ({"activo": "false"}, ["Hawaiana"]),
    ({"activo": "true"}, ["Margarita", "Pamplona"]),
    ({"categoria_id": 2}, ["Hawaiana", "Pamplona"]),
    ({"categoria_id": 3}, []),
])
def test_listado_con_filtros(e, params, esperados):
    r = e.cliente.get(f"{API}/productos", params=params, headers=e.admin)
    assert [p["nombre"] for p in r.json()] == esperados


def test_detalle_y_404(e):
    assert e.cliente.get(f"{API}/productos/7", headers=e.admin).json()["activo"] is False
    _error(e.cliente.get(f"{API}/productos/999", headers=e.admin), 404, "NO_ENCONTRADO")


def test_ingredientes_para_el_formulario(e):
    r = e.cliente.get(f"{API}/ingredientes", headers=e.admin)
    assert [i["nombre"] for i in r.json()] == ["Albahaca", "Chorizo pamplonica", "Mozzarella"]


# ---------------------------------------------------------------- crear
def test_crear_producto_completo(e):
    r = e.cliente.post(f"{API}/productos", json=nuevo(), headers=e.admin)
    assert r.status_code == 201, r.text
    p = r.json()
    assert p["id"] == 8 and p["nombre"] == "Pesto Verde" and p["activo"] and p["disponible"]
    assert p["categoria"]["nombre"] == "Vegetarianas" and p["tiene_pedidos"] is False
    assert [(v["nombre"], v["diametro_cm"], v["precio_total"]) for v in p["variantes"]] == [
        ("Personal", 25, 27900), ("Mediana", 33, 37900), ("Familiar", 40, 53900)]
    assert [i["id"] for i in p["ingredientes"]] == [3, 2]  # por nombre: Albahaca, Mozzarella
    assert e.cliente.get(f"{API}/productos/8", headers=e.admin).json() == p


def test_crear_limpia_espacios_y_textos_vacios(e):
    r = e.cliente.post(f"{API}/productos", json=nuevo(nombre="  Pesto  ", descripcion="   ", imagen_url=""),
                       headers=e.admin)
    assert r.status_code == 201
    assert (r.json()["nombre"], r.json()["descripcion"], r.json()["imagen_url"]) == ("Pesto", None, None)


@pytest.mark.parametrize("cambios,campo", [
    ({"nombre": "   "}, "body.nombre"),
    ({"nombre": "x" * 101}, "body.nombre"),
    ({"precio_base": 0}, "body.precio_base"),
    ({"precio_base": -100}, "body.precio_base"),
    ({"precio_base": 12.345}, "body.precio_base"),
    ({"precio_base": 123456789}, "body.precio_base"),
    ({"variantes": []}, "body.variantes"),
    ({"variantes": [{"nombre": "", "precio_adicional": 0}]}, "body.variantes.0.nombre"),
    ({"variantes": [{"nombre": "Mediana", "diametro_cm": 0}]}, "body.variantes.0.diametro_cm"),
    ({"categoria_id": 0}, "body.categoria_id"),
    ({"ingredientes": [2, 2]}, "body.ingredientes"),
    ({"imagen_url": "javascript:alert(1)"}, "body.imagen_url"),
    ({"id": 99}, "body.id"),  # campos desconocidos se rechazan
])
def test_crear_rechaza_datos_invalidos(e, cambios, campo):
    err = _error(e.cliente.post(f"{API}/productos", json=nuevo(**cambios), headers=e.admin), 422, "DATOS_INVALIDOS")
    assert campo in [d["campo"] for d in err["detalles"]], err
    assert len(e.admin_catalogo.productos) == 3


@pytest.mark.parametrize("cambios,campo", [
    ({"categoria_id": 99}, "categoria_id"),
    ({"ingredientes": [2, 98, 99]}, "ingredientes"),
    ({"variantes": [{"nombre": "Mediana"}, {"nombre": "mediana", "precio_adicional": 5000}]}, "variantes.1.nombre"),
    ({"variantes": [{"nombre": "Mini", "precio_adicional": -37900}]}, "variantes.0.precio_adicional"),
])
def test_crear_aplica_reglas_de_negocio(e, cambios, campo):
    err = _error(e.cliente.post(f"{API}/productos", json=nuevo(**cambios), headers=e.admin), 422, "DATOS_INVALIDOS")
    assert err["detalles"][0]["campo"] == campo
    assert len(e.admin_catalogo.productos) == 3


def test_crear_con_nombre_repetido_da_409(e):
    _error(e.cliente.post(f"{API}/productos", json=nuevo(nombre="margarita"), headers=e.admin), 409, "CONFLICTO")


# ---------------------------------------------------------------- editar producto
def test_patch_cambia_solo_lo_enviado(e):
    antes = e.cliente.get(f"{API}/productos/4", headers=e.admin).json()
    r = e.cliente.patch(f"{API}/productos/4", json={"precio_base": 34900, "descripcion": "Nueva receta"},
                        headers=e.admin)
    assert r.status_code == 200
    p = r.json()
    assert p["precio_base"] == 34900 and p["descripcion"] == "Nueva receta"
    assert [v["precio_total"] for v in p["variantes"]] == [24900, 34900, 50900]  # base + adicional
    assert {k: p[k] for k in ("nombre", "imagen_url", "activo", "disponible", "ingredientes")} == \
           {k: antes[k] for k in ("nombre", "imagen_url", "activo", "disponible", "ingredientes")}


def test_desactivar_reactivar_y_agotar(e):
    url = f"{API}/productos/1"
    assert e.cliente.patch(url, json={"activo": False}, headers=e.admin).json()["activo"] is False
    assert e.cliente.patch(url, json={"activo": True, "disponible": False}, headers=e.admin).json()["disponible"] is False


def test_patch_reemplaza_ingredientes_y_categoria(e):
    p = e.cliente.patch(f"{API}/productos/4", json={"ingredientes": [1], "categoria_id": 2}, headers=e.admin).json()
    assert [i["id"] for i in p["ingredientes"]] == [1] and p["categoria"]["id"] == 2
    assert e.cliente.patch(f"{API}/productos/4", json={"ingredientes": []}, headers=e.admin).json()["ingredientes"] == []


@pytest.mark.parametrize("cuerpo,status", [
    ({}, 422),
    ({"nombre": None}, 422),
    ({"precio_base": None}, 422),
    ({"activo": None}, 422),
    ({"precio_base": 10000}, 422),  # la Personal quedaría en 0
    ({"categoria_id": 99}, 422),
    ({"nombre": "Pamplona"}, 409),
])
def test_patch_invalido_no_cambia_nada(e, cuerpo, status):
    antes = e.admin_catalogo.obtener(4)
    assert e.cliente.patch(f"{API}/productos/4", json=cuerpo, headers=e.admin).status_code == status
    assert e.admin_catalogo.obtener(4) == antes


def test_patch_mismo_nombre_del_producto_si_se_permite(e):
    assert e.cliente.patch(f"{API}/productos/4", json={"nombre": "MARGARITA"}, headers=e.admin).status_code == 200


def test_patch_de_producto_inexistente(e):
    _error(e.cliente.patch(f"{API}/productos/999", json={"activo": False}, headers=e.admin), 404, "NO_ENCONTRADO")


# ---------------------------------------------------------------- eliminar producto
def test_eliminar_producto_sin_pedidos(e):
    r = e.cliente.delete(f"{API}/productos/4", headers=e.admin)
    assert r.status_code == 204 and r.content == b""
    assert 4 not in e.admin_catalogo.productos
    _error(e.cliente.get(f"{API}/productos/4", headers=e.admin), 404, "NO_ENCONTRADO")


def test_no_se_elimina_un_producto_con_pedidos(e):
    err = _error(e.cliente.delete(f"{API}/productos/1", headers=e.admin), 409, "CONFLICTO")
    assert "Desactívalo" in err["mensaje"]
    assert 1 in e.admin_catalogo.productos


# ---------------------------------------------------------------- variantes
def test_agregar_variante(e):
    r = e.cliente.post(f"{API}/productos/4/variantes",
                       json={"nombre": "Gigante", "diametro_cm": 50, "precio_adicional": 30000}, headers=e.admin)
    assert r.status_code == 201
    assert r.json()["variantes"][-1] | {"id": 0} == {
        "id": 0, "nombre": "Gigante", "diametro_cm": 50, "precio_adicional": 30000, "precio_total": 62900,
        "activo": True, "tiene_pedidos": False}


@pytest.mark.parametrize("cuerpo,status", [
    ({"nombre": "MEDIANA"}, 422),                               # repetida en el producto
    ({"nombre": "Mini", "precio_adicional": -32900}, 422),      # quedaría en 0
    ({"nombre": "Mini", "precio_adicional": "abc"}, 422),
    ({}, 422),
])
def test_agregar_variante_invalida(e, cuerpo, status):
    antes = len(e.admin_catalogo.variantes)
    assert e.cliente.post(f"{API}/productos/4/variantes", json=cuerpo, headers=e.admin).status_code == status
    assert len(e.admin_catalogo.variantes) == antes


def test_agregar_variante_a_producto_inexistente(e):
    r = e.cliente.post(f"{API}/productos/999/variantes", json={"nombre": "X"}, headers=e.admin)
    _error(r, 404, "NO_ENCONTRADO")


def test_editar_variante_precio_nombre_y_estado(e):
    url = f"{API}/productos/4/variantes/12"  # Margarita Familiar
    p = e.cliente.patch(url, json={"precio_adicional": 18000, "nombre": "Familiar XL"}, headers=e.admin).json()
    fam = next(v for v in p["variantes"] if v["id"] == 12)
    assert (fam["nombre"], fam["precio_total"], fam["diametro_cm"]) == ("Familiar XL", 50900, 40)

    p = e.cliente.patch(f"{API}/productos/4/variantes/10", json={"activo": False}, headers=e.admin).json()
    assert p["precio_desde"] == 32900  # la Personal desactivada ya no cuenta para el «desde»


def test_desactivar_todas_las_variantes_deja_el_precio_base_como_desde(e):
    for vid in (10, 11, 12):
        e.cliente.patch(f"{API}/productos/4/variantes/{vid}", json={"activo": False}, headers=e.admin)
    assert e.cliente.get(f"{API}/productos/4", headers=e.admin).json()["precio_desde"] == 32900


@pytest.mark.parametrize("variante,cuerpo,status", [
    (12, {"nombre": "mediana"}, 422),            # choca con otra variante del producto
    (10, {"precio_adicional": -40000}, 422),     # total negativo
    (10, {"nombre": None}, 422),
    (10, {}, 422),
    (1, {"activo": False}, 404),                 # la variante 1 es de la Pamplona, no de la Margarita
    (999, {"activo": False}, 404),
])
def test_editar_variante_invalida_no_cambia_nada(e, variante, cuerpo, status):
    antes = e.admin_catalogo.obtener(4)
    assert e.cliente.patch(f"{API}/productos/4/variantes/{variante}", json=cuerpo, headers=e.admin).status_code == status
    assert e.admin_catalogo.obtener(4) == antes


def test_renombrar_variante_a_su_mismo_nombre_en_otra_capitalizacion(e):
    r = e.cliente.patch(f"{API}/productos/4/variantes/11", json={"nombre": "MEDIANA"}, headers=e.admin)
    assert r.status_code == 200


def test_eliminar_variante(e):
    r = e.cliente.delete(f"{API}/productos/4/variantes/12", headers=e.admin)
    assert r.status_code == 200 and [v["nombre"] for v in r.json()["variantes"]] == ["Personal", "Mediana"]


def test_no_se_elimina_una_variante_con_pedidos(e):
    err = _error(e.cliente.delete(f"{API}/productos/1/variantes/2", headers=e.admin), 409, "CONFLICTO")
    assert "Desactívala" in err["mensaje"] and 2 in e.admin_catalogo.variantes


def test_no_se_elimina_la_unica_variante(e):
    e.cliente.delete(f"{API}/productos/4/variantes/10", headers=e.admin)
    e.cliente.delete(f"{API}/productos/4/variantes/11", headers=e.admin)
    err = _error(e.cliente.delete(f"{API}/productos/4/variantes/12", headers=e.admin), 409, "CONFLICTO")
    assert err["mensaje"] == "Un producto debe tener al menos una variante."
    assert 12 in e.admin_catalogo.variantes


def test_precios_viajan_como_numero(e):
    p = e.cliente.get(f"{API}/productos/1", headers=e.admin).json()
    assert isinstance(p["precio_base"], (int, float)) and Decimal(str(p["precio_base"])) == Decimal("38900")
