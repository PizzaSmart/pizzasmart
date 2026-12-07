"""Repositorios en memoria para probar la API sin PostgreSQL.

Imitan los métodos de RepositorioUsuarios y RepositorioPedidos. Sirven para las pruebas de
API (T2-11, T2-13) y la prueba integrada (T2-14). Las pruebas contra la BD real están en
test_pedidos_bd.py.
"""
from datetime import datetime
from decimal import Decimal

from fastapi.testclient import TestClient

from app.core.seguridad import hashear_password
from app.main import crear_app
from app.modules.auth.repositorio import get_repositorio_usuarios
from app.modules.pedidos.repositorio import get_repositorio_pedidos

# Se hashea una sola vez (scrypt es lento a propósito).
_HASH_CLIENTE = hashear_password("Cliente123*")
_HASH_EMPLEADO = hashear_password("Empleado123*")
_HASH_ADMIN = hashear_password("Admin123*")


class RepoUsuariosFalso:
    def __init__(self):
        self.usuarios = [
            {"id": 1, "nombre": "Camila Rojas", "email": "cliente@pizzasmart.co",
             "password_hash": _HASH_CLIENTE, "rol": "CLIENTE", "activo": True},
            {"id": 2, "nombre": "Carlos Ibarra", "email": "empleado@pizzasmart.co",
             "password_hash": _HASH_EMPLEADO, "rol": "EMPLEADO", "activo": True},
            {"id": 3, "nombre": "Andrea Mora", "email": "admin@pizzasmart.co",
             "password_hash": _HASH_ADMIN, "rol": "ADMIN", "activo": True},
            {"id": 4, "nombre": "Cuenta Inactiva", "email": "inactivo@pizzasmart.co",
             "password_hash": _HASH_CLIENTE, "rol": "CLIENTE", "activo": False},
        ]

    def por_email(self, email):
        return next((dict(u) for u in self.usuarios if u["email"] == email), None)

    def por_id(self, usuario_id):
        return next((dict(u) for u in self.usuarios if u["id"] == usuario_id), None)

    def crear(self, nombre, email, password_hash, rol):
        u = {"id": max(x["id"] for x in self.usuarios) + 1, "nombre": nombre, "email": email,
             "password_hash": password_hash, "rol": rol, "activo": True}
        self.usuarios.append(u)
        return {k: u[k] for k in ("id", "nombre", "email", "rol", "activo")}

    def actualizar_hash(self, usuario_id, password_hash):
        for u in self.usuarios:
            if u["id"] == usuario_id:
                u["password_hash"] = password_hash


def _variante(producto_id, nombre, base, variante_id_inicial, activo=True, disponible=True):
    """Tres tamaños como en el mockup: Personal -10.000, Mediana 0, Familiar +16.000."""
    return [
        {"producto_id": producto_id, "nombre_producto": nombre, "precio_base": Decimal(base),
         "producto_activo": activo, "disponible": disponible, "categoria_activa": True,
         "variante_id": variante_id_inicial + i, "nombre_variante": nom,
         "precio_adicional": Decimal(adic), "variante_activa": True}
        for i, (nom, adic) in enumerate([("Personal", "-10000"), ("Mediana", "0"), ("Familiar", "16000")])
    ]


class RepoPedidosFalso:
    """Catálogo mínimo: 1 Pamplona (38.900), 2 Navarra (no disponible), 7 Hawaiana (inactiva)."""

    def __init__(self):
        self.catalogo = (
            _variante(1, "Pamplona", "38900", 1)
            + _variante(2, "Navarra", "42900", 4, disponible=False)
            + _variante(4, "Margarita", "32900", 10)
            + _variante(7, "Hawaiana", "35900", 19, activo=False)
        )
        self.cupones = {"PIZZA10": 10, "PRIMERPEDIDO": 10}
        self.zonas = [
            {"id": 1, "nombre": "Zona cercana", "km_min": Decimal("0"), "km_max": Decimal("3"), "precio": Decimal("5000")},
            {"id": 2, "nombre": "Zona intermedia", "km_min": Decimal("3"), "km_max": Decimal("6"), "precio": Decimal("7500")},
            {"id": 3, "nombre": "Zona extendida", "km_min": Decimal("6"), "km_max": Decimal("10"), "precio": Decimal("11000")},
            {"id": 4, "nombre": "Perímetro exterior", "km_min": Decimal("10"), "km_max": Decimal("15"), "precio": Decimal("15000")},
        ]
        self.pedidos: list[dict] = []
        self.detalles: dict[int, list[dict]] = {}

    def variantes_para_pedido(self, pares):
        return [f for f in self.catalogo if (f["producto_id"], f["variante_id"]) in set(pares)]

    def cupon_activo(self, codigo):
        return {"codigo": codigo, "porcentaje": self.cupones[codigo]} if codigo in self.cupones else None

    def zonas_activas(self):
        return self.zonas

    def crear_pedido(self, pedido, lineas):
        pedido_id = len(self.pedidos) + 1
        self.pedidos.append({
            "id": pedido_id, "estado": "PENDIENTE", "creado_en": datetime(2026, 11, 27, 12, 0),
            "actualizado_en": datetime(2026, 11, 27, 12, 0),
            **{k: pedido[k] for k in (
                "usuario_id", "nombre_cliente", "email_cliente", "telefono_cliente", "direccion_envio",
                "tipo_entrega", "zona_envio_id", "metodo_pago", "cupon_codigo", "cupon_porcentaje",
                "subtotal", "descuento", "costo_envio", "total")},
        })
        self.detalles[pedido_id] = [dict(l) for l in lineas]
        return {"id": pedido_id}

    def obtener(self, pedido_id):
        p = next((dict(p) for p in self.pedidos if p["id"] == pedido_id), None)
        if p is not None:  # imita el LEFT JOIN con zonas_envio del repositorio real
            p["zona_envio"] = next((z["nombre"] for z in self.zonas if z["id"] == p["zona_envio_id"]), None)
        return p

    def lineas_de(self, pedido_id):
        return [dict(l) for l in self.detalles.get(pedido_id, [])]

    def listar_de_usuario(self, usuario_id):
        return [
            {"id": p["id"], "estado": p["estado"], "creado_en": p["creado_en"],
             "tipo_entrega": p["tipo_entrega"], "total": p["total"],
             "unidades": sum(l["cantidad"] for l in self.detalles[p["id"]])}
            for p in reversed(self.pedidos) if p["usuario_id"] == usuario_id
        ]

    def listar(self, estado, desde, hasta, limite):
        filas = [
            {"id": p["id"], "estado": p["estado"], "creado_en": p["creado_en"],
             "actualizado_en": p["actualizado_en"], "tipo_entrega": p["tipo_entrega"],
             "total": p["total"], "nombre_cliente": p["nombre_cliente"],
             "unidades": sum(l["cantidad"] for l in self.detalles[p["id"]])}
            for p in sorted(self.pedidos, key=lambda p: (p["creado_en"], p["id"]), reverse=True)
            if (estado is None or p["estado"] == estado)
            and (desde is None or p["creado_en"].date() >= desde)
            and (hasta is None or p["creado_en"].date() <= hasta)
        ]
        return filas[:limite]

    def cambiar_estado(self, pedido_id, actual, nuevo):
        for p in self.pedidos:
            if p["id"] == pedido_id and p["estado"] == actual:
                p["estado"], p["actualizado_en"] = nuevo, datetime(2026, 11, 27, 12, 30)
                return True
        return False


class Entorno:
    """Una app de prueba con repos en memoria y utilidades de login."""

    def __init__(self):
        self.usuarios = RepoUsuariosFalso()
        self.pedidos = RepoPedidosFalso()
        app = crear_app()
        app.dependency_overrides[get_repositorio_usuarios] = lambda: self.usuarios
        app.dependency_overrides[get_repositorio_pedidos] = lambda: self.pedidos
        self.cliente = TestClient(app, raise_server_exceptions=False)

    def login(self, email="cliente@pizzasmart.co", password="Cliente123*") -> dict:
        r = self.cliente.post("/api/v1/auth/login", json={"email": email, "password": password})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}


def pedido_valido(**cambios) -> dict:
    """Cuerpo de POST /pedidos válido: 2 Margaritas Mediana a domicilio a 2 km."""
    cuerpo = {
        "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 2}],
        "tipo_entrega": "DOMICILIO",
        "direccion_envio": "Calle 106 # 18A–32",
        "telefono": "300 555 0198",
        "distancia_km": 2,
        "metodo_pago": "TARJETA",
    }
    cuerpo.update(cambios)
    return cuerpo
