"""T4-12 · Proceso completo de compra contra PostgreSQL real, de punta a punta por la API.

Cliente nuevo: registro → catálogo → detalle → cotización → pedido → comprobante → «mis pedidos».
Empleado: tablero → EN_PREPARACION → ENTREGADO. El cliente ve el pedido entregado y la BD cuadra.

Se salta si no existe TEST_DATABASE_URL. Usa las fixtures de test_pedidos_bd.py (esquema temporal con
esquema.sql, cuentas demo y datos_demo.sql).
"""
from decimal import Decimal

import pytest

from app.main import PREFIJO_API
from tests.test_pedidos_bd import URL, _login, api, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
API = PREFIJO_API


def _ok(r, status=200):
    assert r.status_code == status, f"{r.request.method} {r.request.url}: {r.status_code} {r.text}"
    return r.json()


def test_compra_completa_de_un_cliente_nuevo_hasta_la_entrega(api, db):
    # 1. Registro: la cuenta nace como CLIENTE y ya trae sesión.
    sesion = _ok(api.post(f"{API}/auth/registro", json={
        "nombre": "Laura Gómez", "email": "laura@correo.co", "password": "Laura123*"}), 201)
    assert sesion["usuario"]["rol"] == "CLIENTE"
    cliente = {"Authorization": f"Bearer {sesion['access_token']}"}

    # 2. Catálogo y detalle: Margarita, tamaño Mediana.
    productos = _ok(api.get(f"{API}/productos"))
    margarita = next(p for p in productos if p["nombre"] == "Margarita")
    detalle = _ok(api.get(f"{API}/productos/{margarita['id']}"))
    mediana = next(v for v in detalle["variantes"] if v["nombre"] == "Mediana")
    assert margarita["precio_desde"] == min(v["precio_total"] for v in detalle["variantes"])
    item = {"producto_id": margarita["id"], "variante_id": mediana["id"], "cantidad": 2,
            "precio_unitario_esperado": mediana["precio_total"]}

    # 3. Cotización: el servidor calcula todo (2 Mediana + Zona cercana).
    cot = _ok(api.post(f"{API}/pedidos/cotizacion", json={
        "items": [item], "tipo_entrega": "DOMICILIO", "distancia_km": 2}))
    assert cot["subtotal"] == 2 * mediana["precio_total"]
    assert cot["costo_envio"] == 5000 and cot["zona_envio"] == "Zona cercana"
    assert cot["total"] == cot["subtotal"] - cot["descuento"] + cot["costo_envio"]

    # 4. Pedido confirmado con el total que vio en pantalla.
    comp = _ok(api.post(f"{API}/pedidos", headers=cliente, json={
        "items": [item], "tipo_entrega": "DOMICILIO", "distancia_km": 2,
        "direccion_envio": "Carrera 15 # 93-40", "telefono": "301 222 3344",
        "metodo_pago": "NEQUI", "total_esperado": cot["total"]}), 201)
    pedido_id = comp["id"]
    assert comp["codigo"] == f"PS-{pedido_id}" and pedido_id > 1050  # sigue la numeración del seed
    assert (comp["estado"], comp["total"], comp["nombre_cliente"]) == ("PENDIENTE", cot["total"], "Laura Gómez")

    # 5. El cliente lo ve en su historial.
    mis = _ok(api.get(f"{API}/pedidos/mis", headers=cliente))
    assert [(p["id"], p["estado"], p["unidades"]) for p in mis] == [(pedido_id, "PENDIENTE", 2)]

    # 6. El empleado lo encuentra en el tablero y lo avanza paso a paso.
    empleado = _login(api, "empleado@pizzasmart.co", "Empleado123*")
    pendientes = _ok(api.get(f"{API}/pedidos", params={"estado": "PENDIENTE"}, headers=empleado))
    assert pedido_id in [p["id"] for p in pendientes]
    url = f"{API}/pedidos/{pedido_id}/estado"
    assert api.patch(url, json={"estado": "ENTREGADO"}, headers=empleado).status_code == 409  # no salta
    _ok(api.patch(url, json={"estado": "EN_PREPARACION"}, headers=empleado))
    _ok(api.patch(url, json={"estado": "ENTREGADO"}, headers=empleado))

    # 7. El cliente ve su pedido entregado.
    final = _ok(api.get(f"{API}/pedidos/{pedido_id}", headers=cliente))
    assert final["estado"] == "ENTREGADO" and final["actualizado_en"] > final["creado_en"]

    # 8. La BD cuadra: total, líneas con precio histórico y el pedido ligado a la cuenta.
    fila = db.execute(
        "SELECT p.total, p.subtotal, p.descuento, p.costo_envio, p.estado, u.email "
        "FROM pedidos p JOIN usuarios u ON u.id = p.usuario_id WHERE p.id = %s", (pedido_id,)).fetchone()
    assert fila["email"] == "laura@correo.co" and fila["estado"] == "ENTREGADO"
    assert fila["total"] == fila["subtotal"] - fila["descuento"] + fila["costo_envio"] == Decimal(str(cot["total"]))
    lineas = db.execute("SELECT cantidad, precio_unitario_historico FROM detalle_pedido WHERE pedido_id = %s",
                        (pedido_id,)).fetchall()
    assert [(l["cantidad"], float(l["precio_unitario_historico"])) for l in lineas] == [(2, mediana["precio_total"])]


def test_compra_para_recoger_con_cupon(api, db):
    cliente = _login(api)
    item = {"producto_id": 4, "variante_id": 11, "cantidad": 1}
    comp = _ok(api.post(f"{API}/pedidos", headers=cliente, json={
        "items": [item], "tipo_entrega": "RECOGER", "telefono": "300 555 0198",
        "metodo_pago": "EFECTIVO", "cupon": "pizza10"}), 201)
    assert comp["costo_envio"] == 0 and comp["direccion_envio"] is None
    assert comp["cupon"] == "PIZZA10" and comp["descuento"] == round(comp["subtotal"] * 0.10)
    assert comp["total"] == comp["subtotal"] - comp["descuento"]
