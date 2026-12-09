"""T3-10 · Guardado transaccional de variantes e ingredientes (HU-06), sin base de datos.

PUT /admin/productos/{id} guarda el formulario del panel completo (producto + variantes +
ingredientes) en UNA transacción: o se guarda todo o no cambia nada. Los ingredientes se envían
por id o como nuevos ({"nombre": ...}); los nuevos se crean en la misma transacción.
La parte con PostgreSQL real (triggers, índices y bloqueos) está en test_admin_guardado_bd.py.

Catálogo falso: 1 Pamplona (base 38900; variantes 1 Personal, 2 Mediana con pedidos, 3 Familiar),
4 Margarita (variantes 10-12) y 7 Hawaiana (inactiva). Ingredientes 1 Chorizo, 2 Mozzarella, 3 Albahaca.
"""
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


def formulario(**cambios):
    """Lo que enviaría «Guardar cambios» para la Pamplona sin tocar nada."""
    cuerpo = {
        "categoria_id": 2,
        "nombre": "Pamplona",
        "descripcion": "Chorizo pamplonica y mozzarella.",
        "ingredientes": [1, 2],
        "variantes": [
            {"id": 1, "nombre": "Personal", "diametro_cm": 25, "precio": 28900},
            {"id": 2, "nombre": "Mediana", "diametro_cm": 33, "precio": 38900},
            {"id": 3, "nombre": "Familiar", "diametro_cm": 40, "precio": 54900},
        ],
    }
    cuerpo.update(cambios)
    return cuerpo


def put(e, cuerpo, pid=1, headers=None):
    return e.cliente.put(f"{API}/productos/{pid}", json=cuerpo, headers=headers or e.admin)


def detalle(e, pid=1):
    return e.cliente.get(f"{API}/productos/{pid}", headers=e.admin).json()


def precios(producto):
    return {v["nombre"]: v["precio_total"] for v in producto["variantes"]}


# ---------------------------------------------------------------------------------- permisos
def test_solo_admin_puede_guardar(e):
    assert e.cliente.put(f"{API}/productos/1", json=formulario()).status_code == 401
    assert put(e, formulario(), headers=e.login(*EMPLEADO)).status_code == 403
    assert put(e, formulario(), headers=e.login()).status_code == 403


def test_producto_inexistente_404(e):
    assert put(e, formulario(), pid=999).status_code == 404


# ---------------------------------------------------------------------------------- guardado completo
def test_guardar_formulario_completo(e):
    cuerpo = formulario(descripcion="Receta nueva.", ingredientes=[2, {"nombre": "Pesto", "es_vegetariano": True}])
    cuerpo["variantes"][2]["precio"] = 56900                                  # Familiar más cara
    cuerpo["variantes"].append({"nombre": "Gigante", "diametro_cm": 50, "precio_adicional": 25000})
    r = put(e, cuerpo)
    assert r.status_code == 200, r.text
    p = r.json()
    assert p["descripcion"] == "Receta nueva."
    assert p["precio_base"] == 38900                                          # no se envió: se conserva
    assert precios(p) == {"Personal": 28900, "Mediana": 38900, "Familiar": 56900, "Gigante": 63900}
    assert sorted(i["nombre"] for i in p["ingredientes"]) == ["Mozzarella", "Pesto"]
    pesto = next(i for i in p["ingredientes"] if i["nombre"] == "Pesto")
    assert pesto["es_vegetariano"] is True
    assert "Pesto" in [i["nombre"] for i in e.cliente.get(f"{API}/ingredientes", headers=e.admin).json()]


def test_precio_final_se_convierte_a_adicional(e):
    p = put(e, formulario()).json()
    assert {v["nombre"]: v["precio_adicional"] for v in p["variantes"]} == \
        {"Personal": -10000, "Mediana": 0, "Familiar": 16000}


def test_cambiar_precio_base_y_variantes_a_la_vez(e):
    cuerpo = formulario(precio_base=30000)
    cuerpo["variantes"] = [{"id": 1, "nombre": "Personal", "precio_adicional": -5000},
                           {"id": 2, "nombre": "Mediana", "precio_adicional": 0},
                           {"id": 3, "nombre": "Familiar", "precio": 45000}]
    p = put(e, cuerpo).json()
    assert p["precio_base"] == 30000
    assert precios(p) == {"Personal": 25000, "Mediana": 30000, "Familiar": 45000}


def test_campos_omitidos_se_conservan(e):
    """La Hawaiana está inactiva: guardar el formulario sin `activo` no la reactiva."""
    cuerpo = {"categoria_id": 2, "nombre": "Hawaiana", "ingredientes": [2],
              "variantes": [{"id": 19, "nombre": "Personal", "precio": 25900},
                            {"id": 20, "nombre": "Mediana", "precio": 35900},
                            {"id": 21, "nombre": "Familiar", "precio": 51900}]}
    p = put(e, cuerpo, pid=7).json()
    assert p["activo"] is False and p["imagen_url"] == "/img/pizza-7.jpg" and p["precio_base"] == 35900


def test_quitar_variante_sin_pedidos_la_borra(e):
    cuerpo = formulario()
    cuerpo["variantes"] = cuerpo["variantes"][:2]
    p = put(e, cuerpo).json()
    assert [v["id"] for v in p["variantes"]] == [1, 2]


def test_desactivar_variante_con_pedidos_si_se_puede(e):
    cuerpo = formulario()
    cuerpo["variantes"][1]["activo"] = False
    p = put(e, cuerpo).json()
    assert next(v for v in p["variantes"] if v["id"] == 2)["activo"] is False


def test_intercambiar_nombres_de_variantes(e):
    cuerpo = formulario()
    cuerpo["variantes"][0]["nombre"], cuerpo["variantes"][2]["nombre"] = "Familiar", "Personal"
    r = put(e, cuerpo)
    assert r.status_code == 200, r.text
    assert {v["id"]: v["nombre"] for v in r.json()["variantes"]} == {1: "Familiar", 2: "Mediana", 3: "Personal"}


# ---------------------------------------------------------------------------------- todo o nada
def test_quitar_variante_con_pedidos_409_y_no_cambia_nada(e):
    antes = detalle(e)
    cuerpo = formulario(descripcion="No debe guardarse.", ingredientes=[{"nombre": "Trufa"}])
    cuerpo["variantes"] = [v for v in cuerpo["variantes"] if v["id"] != 2]   # la Mediana tiene pedidos
    r = put(e, cuerpo)
    assert r.status_code == 409
    assert "Mediana" in r.json()["error"]["mensaje"]
    assert detalle(e) == antes
    assert "Trufa" not in [i["nombre"] for i in e.cliente.get(f"{API}/ingredientes", headers=e.admin).json()]


def test_un_precio_en_cero_no_guarda_nada(e):
    antes = detalle(e)
    cuerpo = formulario(descripcion="No debe guardarse.")
    cuerpo["variantes"][0] = {"id": 1, "nombre": "Personal", "precio_adicional": -38900}
    r = put(e, cuerpo)
    assert r.status_code == 422
    assert "Personal" in r.json()["error"]["mensaje"]
    assert detalle(e) == antes


def test_bajar_el_precio_base_valida_las_variantes(e):
    cuerpo = formulario(precio_base=9000)
    cuerpo["variantes"][0] = {"id": 1, "nombre": "Personal", "precio_adicional": -10000}
    assert put(e, cuerpo).status_code == 422


@pytest.mark.parametrize("variante", [
    {"id": 1, "nombre": "Personal", "precio": 0},                                     # precio 0
    {"id": 1, "nombre": "Personal"},                                                  # sin precio
    {"id": 1, "nombre": "Personal", "precio": 28900, "precio_adicional": -10000},     # dos precios
    {"id": 1, "nombre": "", "precio": 28900},                                         # sin nombre
    {"id": 1, "nombre": "Personal", "precio": 28900, "tiene_pedidos": False},         # campo extra
])
def test_variante_invalida_422(e, variante):
    cuerpo = formulario()
    cuerpo["variantes"][0] = variante
    assert put(e, cuerpo).status_code == 422


def test_variante_de_otro_producto_422(e):
    cuerpo = formulario()
    cuerpo["variantes"][0]["id"] = 10                                                 # es de la Margarita
    r = put(e, cuerpo)
    assert r.status_code == 422 and "no pertenece" in r.json()["error"]["mensaje"]


def test_variante_repetida_422(e):
    cuerpo = formulario()
    cuerpo["variantes"][2]["id"] = 1
    assert put(e, cuerpo).status_code == 422
    cuerpo = formulario()
    cuerpo["variantes"][2]["nombre"] = "PERSONAL"
    assert put(e, cuerpo).status_code == 422


def test_sin_variantes_422(e):
    assert put(e, formulario(variantes=[])).status_code == 422


def test_faltan_campos_obligatorios_422(e):
    for campo in ("categoria_id", "nombre", "ingredientes", "variantes"):
        cuerpo = formulario()
        del cuerpo[campo]
        assert put(e, cuerpo).status_code == 422, campo


def test_nombre_de_otro_producto_409(e):
    assert put(e, formulario(nombre="margarita")).status_code == 409


def test_categoria_inexistente_422(e):
    assert put(e, formulario(categoria_id=99)).status_code == 422


# ---------------------------------------------------------------------------------- ingredientes
def test_ingrediente_nuevo_con_nombre_existente_se_reutiliza(e):
    total = len(e.cliente.get(f"{API}/ingredientes", headers=e.admin).json())
    p = put(e, formulario(ingredientes=[1, {"nombre": "MOZZARELLA"}])).json()
    assert [i["id"] for i in p["ingredientes"]] == [1, 2]
    assert len(e.cliente.get(f"{API}/ingredientes", headers=e.admin).json()) == total


def test_ingrediente_inexistente_422(e):
    r = put(e, formulario(ingredientes=[1, 999]))
    assert r.status_code == 422 and "999" in r.json()["error"]["mensaje"]


def test_ingredientes_repetidos_422(e):
    assert put(e, formulario(ingredientes=[{"nombre": "Pesto"}, {"nombre": "pesto"}])).status_code == 422


def test_lista_vacia_quita_todos_los_ingredientes(e):
    assert put(e, formulario(ingredientes=[])).json()["ingredientes"] == []


def test_crear_producto_con_ingrediente_nuevo(e):
    cuerpo = {"categoria_id": 3, "nombre": "Pesto Verde", "precio_base": 37900,
              "ingredientes": [2, {"nombre": "Pesto", "es_vegetariano": True, "calorias_aprox": 80}],
              "variantes": [{"nombre": "Mediana"}]}
    r = e.cliente.post(f"{API}/productos", json=cuerpo, headers=e.admin)
    assert r.status_code == 201, r.text
    assert sorted(i["nombre"] for i in r.json()["ingredientes"]) == ["Mozzarella", "Pesto"]


def test_crear_producto_que_falla_no_deja_el_ingrediente(e):
    cuerpo = {"categoria_id": 3, "nombre": "Margarita", "precio_base": 37900,       # nombre repetido → 409
              "ingredientes": [{"nombre": "Trufa"}], "variantes": [{"nombre": "Mediana"}]}
    assert e.cliente.post(f"{API}/productos", json=cuerpo, headers=e.admin).status_code == 409
    assert "Trufa" not in [i["nombre"] for i in e.cliente.get(f"{API}/ingredientes", headers=e.admin).json()]


def test_patch_acepta_ingrediente_nuevo(e):
    r = e.cliente.patch(f"{API}/productos/4", json={"ingredientes": [3, {"nombre": "Tomate cherry",
                                                                           "es_vegetariano": True}]},
                        headers=e.admin)
    assert r.status_code == 200
    assert sorted(i["nombre"] for i in r.json()["ingredientes"]) == ["Albahaca", "Tomate cherry"]
