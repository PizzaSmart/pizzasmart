"""T2-11: cotización y POST /pedidos con revalidación en el servidor (sin base de datos)."""
import pytest

from tests.fakes import Entorno, pedido_valido

API = "/api/v1"


@pytest.fixture
def e():
    return Entorno()


# ---------------------------------------------------------------- cotización
def test_cotizacion_calcula_en_el_servidor(e):
    r = e.cliente.post(f"{API}/pedidos/cotizacion", json={
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 2}],
        "tipo_entrega": "DOMICILIO", "distancia_km": 2,
    })
    assert r.status_code == 200
    d = r.json()
    assert (d["subtotal"], d["descuento"], d["costo_envio"], d["total"]) == (65800.0, 0.0, 5000.0, 70800.0)
    assert d["zona_envio"] == "Zona cercana"
    assert d["items"][0]["precio_unitario"] == 32900.0
    assert d["items"][0]["subtotal_linea"] == 65800.0


def test_cotizacion_con_cupon(e):
    r = e.cliente.post(f"{API}/pedidos/cotizacion", json={
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 2}],
        "tipo_entrega": "DOMICILIO", "distancia_km": 2, "cupon": " pizza10 ",
    })
    d = r.json()
    assert d["cupon"] == "PIZZA10" and d["cupon_porcentaje"] == 10
    assert (d["descuento"], d["total"]) == (6580.0, 64220.0)  # 65.800 - 6.580 + 5.000


def test_cotizacion_recoger_no_cobra_envio(e):
    r = e.cliente.post(f"{API}/pedidos/cotizacion", json={
        "items": [{"producto_id": 1, "variante_id": 3, "cantidad": 1}], "tipo_entrega": "RECOGER",
    })
    d = r.json()
    assert d["costo_envio"] == 0.0 and d["zona_envio"] is None
    assert d["total"] == 54900.0  # 38.900 + 16.000 (Familiar)


def test_cotizacion_cupon_invalido_da_422_en_el_campo_cupon(e):
    r = e.cliente.post(f"{API}/pedidos/cotizacion", json={
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1}], "distancia_km": 2, "cupon": "NOEXISTE",
    })
    assert r.status_code == 422
    assert r.json()["error"]["detalles"][0]["campo"] == "cupon"


@pytest.mark.parametrize("km", [15.5, 40])
def test_distancia_fuera_de_cobertura_da_422(e, km):
    r = e.cliente.post(f"{API}/pedidos/cotizacion", json={
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1}], "distancia_km": km,
    })
    assert r.status_code == 422
    assert "fuera de la zona de cobertura" in r.json()["error"]["mensaje"]


def test_domicilio_sin_distancia_da_422(e):
    r = e.cliente.post(f"{API}/pedidos/cotizacion", json={
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1}], "tipo_entrega": "DOMICILIO",
    })
    assert r.status_code == 422
    assert r.json()["error"]["detalles"][0]["campo"] == "distancia_km"


# ---------------------------------------------------------------- permisos de POST /pedidos
def test_crear_pedido_sin_sesion_da_401(e):
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido())
    assert r.status_code == 401
    assert r.json()["error"]["codigo"] == "NO_AUTENTICADO"
    assert e.pedidos.pedidos == []


@pytest.mark.parametrize("email,clave", [("empleado@pizzasmart.co", "Empleado123*"), ("admin@pizzasmart.co", "Admin123*")])
def test_crear_pedido_con_rol_interno_da_403(e, email, clave):
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=e.login(email, clave))
    assert r.status_code == 403
    assert r.json()["error"]["codigo"] == "SIN_PERMISO"
    assert e.pedidos.pedidos == []


# ---------------------------------------------------------------- creación correcta
def test_crear_pedido_devuelve_comprobante_con_totales_del_servidor(e):
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=e.login())
    assert r.status_code == 201
    d = r.json()
    assert d["codigo"] == "PS-1" and d["estado"] == "PENDIENTE"
    assert d["cliente"] == "Camila Rojas"
    assert d["tipo_entrega"] == "DOMICILIO" and d["zona_envio"] == "Zona cercana"
    assert d["metodo_pago"] == "TARJETA"
    assert (d["subtotal"], d["costo_envio"], d["total"]) == (65800.0, 5000.0, 70800.0)
    assert d["items"] == [{
        "producto_id": 4, "variante_id": 11, "nombre_producto": "Margarita", "nombre_variante": "Mediana",
        "cantidad": 2, "precio_unitario": 32900.0, "precio_unitario_historico": 32900.0, "subtotal_linea": 65800.0,
    }]
    assert len(e.pedidos.pedidos) == 1 and e.pedidos.pedidos[0]["usuario_id"] == 1


def test_el_total_que_mande_el_cliente_se_ignora(e):
    cuerpo = pedido_valido(total=1, subtotal=1, descuento=999999, costo_envio=0)
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo, headers=e.login())
    assert r.status_code == 201
    assert r.json()["total"] == 70800.0


def test_recoger_en_local_no_guarda_direccion_ni_cobra_envio(e):
    cuerpo = pedido_valido(tipo_entrega="RECOGER", distancia_km=None, direccion_envio="Calle falsa 123")
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo, headers=e.login())
    assert r.status_code == 201
    d = r.json()
    assert d["direccion_envio"] is None and d["costo_envio"] == 0.0 and d["total"] == 65800.0


def test_lineas_repetidas_se_unen_en_una(e):
    items = [{"producto_id": 1, "variante_id": 2, "cantidad": 2}, {"producto_id": 1, "variante_id": 2, "cantidad": 3}]
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login())
    assert r.status_code == 201
    assert len(r.json()["items"]) == 1 and r.json()["items"][0]["cantidad"] == 5


# ---------------------------------------------------------------- límites y validaciones
@pytest.mark.parametrize("items", [
    [{"producto_id": 4, "variante_id": 11, "cantidad": 11}],
    [{"producto_id": 4, "variante_id": 11, "cantidad": 6}, {"producto_id": 4, "variante_id": 11, "cantidad": 5}],
])
def test_mas_de_10_unidades_por_variante_da_422_y_no_guarda(e, items):
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login())
    assert r.status_code == 422
    assert r.json()["error"]["mensaje"].startswith("Límite alcanzado: puedes pedir hasta 10 unidades")
    assert e.pedidos.pedidos == []


def test_exactamente_10_unidades_si_se_puede(e):
    items = [{"producto_id": 4, "variante_id": 11, "cantidad": 10}]
    assert e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login()).status_code == 201


@pytest.mark.parametrize("cuerpo", [
    {"items": []},
    {"items": [{"producto_id": 4, "variante_id": 11, "cantidad": 0}]},
    {"items": [{"producto_id": 0, "variante_id": 11, "cantidad": 1}]},
    {"metodo_pago": "BITCOIN"},
    {"tipo_entrega": "VOLANDO"},
])
def test_cuerpos_invalidos_dan_422_con_formato_comun(e, cuerpo):
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(**cuerpo), headers=e.login())
    assert r.status_code == 422
    assert r.json()["error"]["codigo"] == "DATOS_INVALIDOS"
    assert e.pedidos.pedidos == []


@pytest.mark.parametrize("cambio,campo", [
    ({"telefono": None}, "telefono"),
    ({"telefono": "abc"}, "telefono"),
    ({"direccion_envio": None}, "direccion_envio"),
    ({"direccion_envio": "  x "}, "direccion_envio"),
])
def test_domicilio_exige_telefono_y_direccion_validos(e, cambio, campo):
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(**cambio), headers=e.login())
    assert r.status_code == 422
    assert r.json()["error"]["detalles"][0]["campo"] == campo


def test_producto_o_variante_inexistente_da_404(e):
    for items in ([{"producto_id": 999, "variante_id": 11, "cantidad": 1}],
                  [{"producto_id": 4, "variante_id": 999, "cantidad": 1}],
                  [{"producto_id": 4, "variante_id": 2, "cantidad": 1}]):  # la variante 2 es de otro producto
        r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login())
        assert r.status_code == 404, items


# ---------------------------------------------------------------- disponibilidad y precios
@pytest.mark.parametrize("variante_id,producto_id", [(5, 2), (20, 7)])  # Navarra (agotada) y Hawaiana (inactiva)
def test_producto_no_disponible_da_404_y_no_guarda(e, producto_id, variante_id):
    items = [{"producto_id": producto_id, "variante_id": variante_id, "cantidad": 1}]
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login())
    assert r.status_code == 404
    assert r.json()["error"]["codigo"] == "PRODUCTO_NO_DISPONIBLE"
    assert r.json()["error"]["detalles"][0]["producto_id"] == producto_id
    assert e.pedidos.pedidos == []


def test_precio_cambiado_da_409_con_precio_anterior_y_actual(e):
    items = [{"producto_id": 4, "variante_id": 11, "cantidad": 2, "precio_unitario_esperado": 30000}]
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login())
    assert r.status_code == 409
    err = r.json()["error"]
    assert err["codigo"] == "PRECIO_CAMBIADO"
    assert err["detalles"] == [{
        "producto_id": 4, "variante_id": 11, "nombre": "Margarita Mediana",
        "precio_anterior": 30000.0, "precio_actual": 32900.0,
    }]
    assert e.pedidos.pedidos == []


def test_precio_esperado_correcto_si_pasa(e):
    items = [{"producto_id": 4, "variante_id": 11, "cantidad": 2, "precio_unitario_esperado": 32900}]
    assert e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login()).status_code == 201


def test_cotizacion_tambien_avisa_del_cambio_de_precio(e):
    r = e.cliente.post(f"{API}/pedidos/cotizacion", json={
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 1, "precio_unitario_esperado": 1}],
        "distancia_km": 2,
    })
    assert r.status_code == 409 and r.json()["error"]["codigo"] == "PRECIO_CAMBIADO"


# ---------------------------------------------------------------- lectura de pedidos
def test_mis_pedidos_y_comprobante_del_dueno(e):
    h = e.login()
    e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=h)
    mis = e.cliente.get(f"{API}/pedidos/mis", headers=h)
    assert mis.status_code == 200
    assert mis.json()[0]["codigo"] == "PS-1" and mis.json()[0]["unidades"] == 2 and mis.json()[0]["total"] == 70800.0
    assert e.cliente.get(f"{API}/pedidos/1", headers=h).json()["total"] == 70800.0


def test_un_cliente_no_ve_el_pedido_de_otro_pero_el_personal_si(e):
    e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=e.login())
    otra = e.cliente.post(f"{API}/auth/registro", json={
        "nombre": "Otra Persona", "email": "otra@correo.com", "password": "Clave12345", "confirmar_password": "Clave12345",
    }).json()["access_token"]
    assert e.cliente.get(f"{API}/pedidos/1", headers={"Authorization": f"Bearer {otra}"}).status_code == 404
    assert e.cliente.get(f"{API}/pedidos/1", headers=e.login("empleado@pizzasmart.co", "Empleado123*")).status_code == 200
    assert e.cliente.get(f"{API}/pedidos/1", headers=e.login("admin@pizzasmart.co", "Admin123*")).status_code == 200


def test_pedido_inexistente_da_404_y_sin_sesion_401(e):
    assert e.cliente.get(f"{API}/pedidos/99", headers=e.login()).status_code == 404
    assert e.cliente.get(f"{API}/pedidos/1").status_code == 401
    assert e.cliente.get(f"{API}/pedidos/0", headers=e.login()).status_code == 422


# ---------------------------------------------------------------- contrato exacto del frontend (docs/sprint2)
def cuerpo_front(**cambios):
    """Cuerpo tal como lo manda el frontend: sin tipo_entrega, distancia ni cupón."""
    c = {
        "nombre_cliente": "Camila Rojas", "telefono_cliente": "300 555 0198",
        "direccion_envio": "Calle 106 # 18A-32", "metodo_pago": "TARJETA",
        "costo_envio": 5000, "total_esperado": 70800,
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 2, "precio_unitario": 32900}],
    }
    c.update(cambios)
    return c


def test_contrato_front_cuerpo_y_respuesta(e):
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo_front(), headers=e.login())
    assert r.status_code == 201, r.text
    d = r.json()
    assert d["estado"] == "PENDIENTE" and d["total"] == 70800.0 and d["costo_envio"] == 5000.0
    assert d["nombre_cliente"] == "Camila Rojas" and "creado_en" in d and d["id"] == 1
    assert d["items"][0]["precio_unitario_historico"] == 32900.0
    assert d["items"][0]["producto_id"] == 4 and d["items"][0]["variante_id"] == 11
    assert e.pedidos.pedidos[0]["telefono_cliente"] == "300 555 0198"


def test_contrato_front_total_esperado_distinto_da_409_precio_cambiado(e):
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo_front(total_esperado=60000), headers=e.login())
    assert r.status_code == 409 and r.json()["error"]["codigo"] == "PRECIO_CAMBIADO"
    assert r.json()["error"]["detalles"][0]["precio_actual"] == 70800.0
    assert e.pedidos.pedidos == []


def test_contrato_front_costo_de_envio_inventado_da_422(e):
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo_front(costo_envio=1, total_esperado=None), headers=e.login())
    assert r.status_code == 422 and r.json()["error"]["detalles"][0]["campo"] == "costo_envio"


def test_contrato_front_el_servidor_manda_sobre_el_total_y_el_envio_del_cliente(e):
    # el cliente manda un precio de línea menor: el servidor detecta el cambio y no cobra eso
    items = [{"producto_id": 4, "variante_id": 11, "cantidad": 2, "precio_unitario": 100}]
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo_front(items=items), headers=e.login())
    assert r.status_code == 409 and r.json()["error"]["codigo"] == "PRECIO_CAMBIADO"


def test_contrato_front_nombre_vacio_da_422_y_ausente_usa_la_cuenta(e):
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo_front(nombre_cliente="  "), headers=e.login())
    assert r.status_code == 422 and r.json()["error"]["detalles"][0]["campo"] == "nombre_cliente"
    sin = cuerpo_front()
    del sin["nombre_cliente"]
    ok = e.cliente.post(f"{API}/pedidos", json=sin, headers=e.login())
    assert ok.status_code == 201 and ok.json()["nombre_cliente"] == "Camila Rojas"


@pytest.mark.parametrize("cantidad", [0, 11])
def test_contrato_front_cantidad_fuera_de_rango_da_422(e, cantidad):
    items = [{"producto_id": 4, "variante_id": 11, "cantidad": cantidad, "precio_unitario": 32900}]
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo_front(items=items), headers=e.login())
    assert r.status_code == 422


def test_contrato_front_sin_token_401_y_no_cliente_403(e):
    assert e.cliente.post(f"{API}/pedidos", json=cuerpo_front()).status_code == 401
    assert e.cliente.post(f"{API}/pedidos", json=cuerpo_front(), headers=e.login("admin@pizzasmart.co", "Admin123*")).status_code == 403


@pytest.mark.parametrize("metodo", ["Tarjeta", "PSE", "Nequi", "Daviplata", "Efectivo"])
def test_contrato_front_metodo_de_pago_con_mayuscula_inicial(e, metodo):
    """El frontend manda el método tal como lo muestra el botón («Tarjeta», «Nequi»...)."""
    r = e.cliente.post(f"{API}/pedidos", json=cuerpo_front(metodo_pago=metodo), headers=e.login())
    assert r.status_code == 201, r.text
    assert r.json()["metodo_pago"] == metodo.upper()


def test_contrato_front_recoger_en_local_con_tipo_en_minusculas(e):
    c = cuerpo_front(tipo_entrega="Recoger", direccion_envio="Recoger en local", costo_envio=0, total_esperado=65800)
    r = e.cliente.post(f"{API}/pedidos", json=c, headers=e.login())
    assert r.status_code == 201, r.text
    assert r.json()["tipo_entrega"] == "RECOGER" and r.json()["direccion_envio"] is None and r.json()["total"] == 65800.0
