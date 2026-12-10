"""T2-14 · Prueba integrada del Sprint 2: carrito → pedido → login → permisos.

Cubre los casos de aceptación del contrato: CP-04 y CP-05 (HU-04, pedido y carrito) y
CP-06 y CP-07 (HU-05, login y roles). Usa repositorios en memoria; el mismo flujo contra
PostgreSQL real está en test_pedidos_bd.py.
"""
import pytest

from tests.fakes import Entorno, pedido_valido

API = "/api/v1"


# ---------------------------------------------------------------- CP-04 / CP-05: carrito → pedido
def test_flujo_completo_registro_cotizacion_pedido_comprobante():
    e = Entorno()

    # 1) La persona se registra y queda con sesión abierta como CLIENTE
    reg = e.cliente.post(f"{API}/auth/registro", json={
        "nombre": "Nuevo Cliente", "email": "nuevo@correo.com", "password": "Clave12345", "confirmar_password": "Clave12345",
    })
    assert reg.status_code == 201
    h = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # 2) El carrito se valida en el servidor (sin sesión también se puede cotizar)
    items = [
        {"producto_id": 1, "variante_id": 2, "cantidad": 1, "precio_unitario_esperado": 38900},
        {"producto_id": 4, "variante_id": 12, "cantidad": 2, "precio_unitario_esperado": 48900},
    ]
    cot = e.cliente.post(f"{API}/pedidos/cotizacion", json={"items": items, "distancia_km": 5, "cupon": "PRIMERPEDIDO"})
    assert cot.status_code == 200
    c = cot.json()
    assert c["subtotal"] == 38900 + 2 * 48900 == 136700
    assert c["descuento"] == 13670 and c["costo_envio"] == 7500 and c["zona_envio"] == "Zona intermedia"
    assert c["total"] == 136700 - 13670 + 7500 == 130530

    # 3) Se confirma el pedido con los mismos datos
    ped = e.cliente.post(f"{API}/pedidos", headers=h, json=pedido_valido(
        items=items, distancia_km=5, cupon="PRIMERPEDIDO", metodo_pago="NEQUI"))
    assert ped.status_code == 201
    comp = ped.json()
    assert comp["total"] == c["total"], "el total confirmado debe coincidir con la cotización"
    assert comp["cupon"] == "PRIMERPEDIDO" and comp["metodo_pago"] == "NEQUI"
    assert sum(i["subtotal_linea"] for i in comp["items"]) == comp["subtotal"]
    assert comp["total"] == comp["subtotal"] - comp["descuento"] + comp["costo_envio"]

    # 4) Comprobante y listado «mis pedidos»
    assert e.cliente.get(f"{API}/pedidos/{comp['id']}", headers=h).json() == comp
    mis = e.cliente.get(f"{API}/pedidos/mis", headers=h).json()
    assert [m["id"] for m in mis] == [comp["id"]] and mis[0]["unidades"] == 3


def test_el_precio_historico_se_conserva_cuando_el_catalogo_cambia():
    e = Entorno()
    h = e.login()
    comp = e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=h).json()
    assert comp["items"][0]["precio_unitario"] == 32900.0

    # El administrador sube el precio de la Margarita de 32.900 a 36.000
    for fila in e.pedidos.catalogo:
        if fila["producto_id"] == 4:
            fila["precio_base"] = fila["precio_base"].__class__("36000")

    # El comprobante viejo NO cambia (usa el precio guardado, no el actual)
    despues = e.cliente.get(f"{API}/pedidos/{comp['id']}", headers=h).json()
    assert despues["items"][0]["precio_unitario"] == 32900.0
    assert despues["total"] == comp["total"]


def test_aviso_de_cambio_de_precio_y_reconfirmacion():
    e = Entorno()
    h = e.login()
    for fila in e.pedidos.catalogo:  # el precio sube mientras la persona tenía el carrito abierto
        if fila["producto_id"] == 4:
            fila["precio_base"] = fila["precio_base"].__class__("34900")

    viejo = [{"producto_id": 4, "variante_id": 11, "cantidad": 1, "precio_unitario_esperado": 32900}]
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=viejo), headers=h)
    assert r.status_code == 409 and r.json()["error"]["codigo"] == "PRECIO_CAMBIADO"
    assert e.pedidos.pedidos == [], "un pedido con precio desactualizado no se guarda"
    cambio = r.json()["error"]["detalles"][0]
    assert (cambio["precio_anterior"], cambio["precio_actual"]) == (32900.0, 34900.0)

    # La persona acepta el nuevo precio y vuelve a confirmar
    nuevo = [{"producto_id": 4, "variante_id": 11, "cantidad": 1, "precio_unitario_esperado": cambio["precio_actual"]}]
    ok = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=nuevo), headers=h)
    assert ok.status_code == 201
    assert ok.json()["items"][0]["precio_unitario"] == 34900.0


def test_un_carrito_con_un_producto_agotado_no_crea_pedido_parcial():
    e = Entorno()
    items = [{"producto_id": 4, "variante_id": 11, "cantidad": 1}, {"producto_id": 2, "variante_id": 5, "cantidad": 1}]
    r = e.cliente.post(f"{API}/pedidos", json=pedido_valido(items=items), headers=e.login())
    assert r.status_code == 404
    assert e.pedidos.pedidos == [] and e.pedidos.detalles == {}


# ---------------------------------------------------------------- CP-06 / CP-07: login y roles
# (método, ruta, cuerpo) → código esperado por perfil: anónimo, cliente, empleado, administrador
MATRIZ = [
    ("POST", "/pedidos", "pedido", (401, 201, 403, 403)),
    ("GET", "/pedidos/mis", None, (401, 200, 403, 403)),
    ("GET", "/auth/me", None, (401, 200, 200, 200)),
    ("GET", "/pedidos/1", None, (401, 200, 200, 200)),  # el pedido 1 es del cliente
    ("GET", "/productos", None, (200, 200, 200, 200)),  # el catálogo sigue siendo público
]
PERFILES = [
    (None, None),
    ("cliente@pizzasmart.co", "Cliente123*"),
    ("empleado@pizzasmart.co", "Empleado123*"),
    ("admin@pizzasmart.co", "Admin123*"),
]


@pytest.mark.parametrize("metodo,ruta,cuerpo,esperados", MATRIZ)
def test_matriz_de_permisos_por_rol(metodo, ruta, cuerpo, esperados):
    for (email, clave), esperado in zip(PERFILES, esperados):
        e = Entorno()
        # el pedido 1 debe existir y ser del cliente para poder consultarlo
        e.cliente.post(f"{API}/pedidos", json=pedido_valido(), headers=e.login())
        headers = e.login(email, clave) if email else {}
        kwargs = {"headers": headers}
        if cuerpo == "pedido":
            kwargs["json"] = pedido_valido()
        r = e.cliente.request(metodo, f"{API}{ruta}", **kwargs)
        # /productos usa el repositorio real de catálogo: sin BD responde 503, no 401/403
        if ruta == "/productos":
            assert r.status_code not in (401, 403), (email, r.status_code)
            continue
        assert r.status_code == esperado, f"{metodo} {ruta} como {email or 'anónimo'}: {r.status_code} {r.text}"


def test_los_errores_de_acceso_usan_el_formato_comun():
    e = Entorno()
    r401 = e.cliente.get(f"{API}/pedidos/mis")
    r403 = e.cliente.get(f"{API}/pedidos/mis", headers=e.login("admin@pizzasmart.co", "Admin123*"))
    assert r401.json()["error"]["codigo"] == "NO_AUTENTICADO"
    assert r403.json()["error"]["codigo"] == "SIN_PERMISO"
    assert r403.json()["error"]["mensaje"] == "Tu rol de administrador no tiene permiso para esta acción."
    for r in (r401, r403):
        assert set(r.json()["error"]) == {"codigo", "mensaje", "detalles"}
