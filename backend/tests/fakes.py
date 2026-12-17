"""Repositorios en memoria para probar la API sin PostgreSQL.

Imitan los métodos de RepositorioUsuarios, RepositorioPedidos y RepositorioAdminCatalogo. Sirven para las pruebas de
API (T2-11, T2-13) y la prueba integrada (T2-14). Las pruebas contra la BD real están en
test_pedidos_bd.py.
"""
import copy
from datetime import datetime
from decimal import Decimal

from fastapi.testclient import TestClient

from app.core.seguridad import hashear_password
from app.main import crear_app
from app.modules.admin_catalogo.repositorio import get_repositorio_admin_catalogo
from app.modules.auth.repositorio import get_repositorio_usuarios
from app.modules.pedidos.repositorio import get_repositorio_pedidos

# Se hashea una sola vez (scrypt es lento a propósito).
_HASH_CLIENTE = hashear_password("Cliente123*")
_HASH_EMPLEADO = hashear_password("Empleado123*")
_HASH_ADMIN = hashear_password("Admin123*")


class RepoUsuariosFalso:
    def __init__(self):
        self.contextos_auditoria = []  # T2-22: (usuario_id, ip, user_agent) de cada fijar_contexto_auditoria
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

    def actualizar_email(self, usuario_id, email):
        for u in self.usuarios:
            if u["id"] == usuario_id:
                u["email"] = email
                return {k: u[k] for k in ("id", "nombre", "email", "rol", "activo")}

    def fijar_contexto_auditoria(self, usuario_id, ip, user_agent):
        self.contextos_auditoria.append((usuario_id, ip, user_agent))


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


class RepoAdminCatalogoFalso:
    """Catálogo para la administración (T3-09): 1 Pamplona (con pedidos), 4 Margarita, 7 Hawaiana (inactiva)."""

    def __init__(self):
        self.categorias = {1: "Clásicas", 2: "Especiales", 3: "Vegetarianas"}
        self.ingredientes = {
            1: {"id": 1, "nombre": "Chorizo pamplonica", "es_vegetariano": False, "calorias_aprox": 230},
            2: {"id": 2, "nombre": "Mozzarella", "es_vegetariano": True, "calorias_aprox": 85},
            3: {"id": 3, "nombre": "Albahaca", "es_vegetariano": True, "calorias_aprox": 2},
        }
        self.productos: dict[int, dict] = {}
        self.variantes: dict[int, dict] = {}
        self.prod_ingredientes: dict[int, list[int]] = {}
        self.variantes_pedidas: set[int] = {2}  # la Pamplona Mediana ya se vendió
        for pid, cat, nombre, base, activo, ings, vid in [
            (1, 2, "Pamplona", "38900", True, [1, 2], 1),
            (4, 1, "Margarita", "32900", True, [2, 3], 10),
            (7, 2, "Hawaiana", "35900", False, [2], 19),
        ]:
            self.productos[pid] = {"id": pid, "categoria_id": cat, "nombre": nombre, "descripcion": None,
                                   "precio_base": Decimal(base), "imagen_url": f"/img/pizza-{pid}.jpg",
                                   "activo": activo, "disponible": True}
            self.prod_ingredientes[pid] = list(ings)
            for i, (nom, cm, adic) in enumerate([("Personal", 25, "-10000"), ("Mediana", 33, "0"), ("Familiar", 40, "16000")]):
                self.variantes[vid + i] = {"id": vid + i, "producto_id": pid, "nombre_variante": nom,
                                           "diametro_cm": cm, "precio_adicional": Decimal(adic), "activo": True}

    def _fila(self, pid):
        p = dict(self.productos[pid])
        vs = sorted((v for v in self.variantes.values() if v["producto_id"] == pid),
                    key=lambda v: (v["precio_adicional"], v["id"]))
        p["variantes"] = [{**v, "tiene_pedidos": v["id"] in self.variantes_pedidas} for v in vs]
        p["tiene_pedidos"] = any(v["tiene_pedidos"] for v in p["variantes"])
        p["categoria_nombre"] = self.categorias[p["categoria_id"]]
        p["ingredientes"] = sorted((self.ingredientes[i] for i in self.prod_ingredientes[pid]), key=lambda i: i["nombre"])
        return p

    def listar(self, categoria_id=None, activo=None):
        return [self._fila(pid) for pid in sorted(self.productos, key=lambda k: self.productos[k]["nombre"])
                if (categoria_id is None or self.productos[pid]["categoria_id"] == categoria_id)
                and (activo is None or self.productos[pid]["activo"] == activo)]

    def obtener(self, producto_id):
        return self._fila(producto_id) if producto_id in self.productos else None

    def categoria_existe(self, categoria_id):
        return categoria_id in self.categorias

    def ingredientes_existentes(self, ids):
        return {i for i in ids if i in self.ingredientes}

    def listar_ingredientes(self):
        return sorted(self.ingredientes.values(), key=lambda i: i["nombre"])

    def nombre_en_uso(self, nombre, excluir_id=None):
        return any(p["nombre"].lower() == nombre.lower() and pid != excluir_id for pid, p in self.productos.items())

    def crear(self, producto, variantes, ingredientes):
        pid = max(self.productos) + 1
        self.productos[pid] = {"id": pid, **producto}
        self.prod_ingredientes[pid] = list(ingredientes)
        for v in variantes:
            self.crear_variante(pid, v)
        return pid

    def actualizar(self, producto_id, cambios, ingredientes):
        if producto_id not in self.productos:
            return False
        self.productos[producto_id].update(cambios)
        if ingredientes is not None:
            self.prod_ingredientes[producto_id] = list(ingredientes)
        return True

    def eliminar(self, producto_id):
        for vid in [v for v, d in self.variantes.items() if d["producto_id"] == producto_id]:
            del self.variantes[vid]
        return self.productos.pop(producto_id, None) is not None

    def crear_variante(self, producto_id, v):
        vid = max(self.variantes, default=0) + 1
        self.variantes[vid] = {"id": vid, "producto_id": producto_id, "nombre_variante": v["nombre_variante"],
                               "diametro_cm": v.get("diametro_cm"), "precio_adicional": Decimal(v["precio_adicional"]),
                               "activo": v["activo"]}
        return vid

    def actualizar_variante(self, producto_id, variante_id, cambios):
        v = self.variantes.get(variante_id)
        if v is None or v["producto_id"] != producto_id:
            return False
        v.update({k: cambios[k] for k in ("nombre_variante", "diametro_cm", "precio_adicional", "activo") if k in cambios})
        return True

    def eliminar_variante(self, producto_id, variante_id):
        v = self.variantes.get(variante_id)
        if v is None or v["producto_id"] != producto_id:
            return False
        del self.variantes[variante_id]
        return True

    # ---- T3-10: transacción simulada (si la operación falla, se restaura todo) -------------
    _ESTADO = ("productos", "variantes", "prod_ingredientes", "ingredientes")

    def transaccion(self, operacion):
        copia = {k: copy.deepcopy(getattr(self, k)) for k in self._ESTADO}
        try:
            return operacion()
        except Exception:
            for k, v in copia.items():
                setattr(self, k, v)
            raise

    def bloquear(self, producto_id):
        return self.obtener(producto_id)

    def obtener_o_crear_ingrediente(self, ing):
        for i in self.ingredientes.values():
            if i["nombre"].lower() == ing["nombre"].lower():
                return i["id"]
        iid = max(self.ingredientes) + 1
        self.ingredientes[iid] = {"id": iid, "nombre": ing["nombre"], "es_vegetariano": ing["es_vegetariano"],
                                  "calorias_aprox": ing["calorias_aprox"]}
        return iid

    def reemplazar_variantes(self, producto_id, variantes, borrar):
        for vid in borrar:
            del self.variantes[vid]
        for v in variantes:
            if v.get("id"):
                self.actualizar_variante(producto_id, v["id"], v)
            else:
                self.crear_variante(producto_id, v)


class Entorno:
    """Una app de prueba con repos en memoria y utilidades de login."""

    def __init__(self):
        self.usuarios = RepoUsuariosFalso()
        self.pedidos = RepoPedidosFalso()
        self.admin_catalogo = RepoAdminCatalogoFalso()
        app = crear_app()
        app.dependency_overrides[get_repositorio_usuarios] = lambda: self.usuarios
        app.dependency_overrides[get_repositorio_pedidos] = lambda: self.pedidos
        app.dependency_overrides[get_repositorio_admin_catalogo] = lambda: self.admin_catalogo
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
