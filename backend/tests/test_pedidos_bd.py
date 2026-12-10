"""T2-10 · Pruebas contra PostgreSQL real: sumas, claves foráneas, restricciones y rollback.

Se saltan si no existe TEST_DATABASE_URL (igual que test_detalle_producto_bd.py).
Cada prueba crea un esquema temporal, carga database/esquema.sql, crea las 3 cuentas demo y carga
database/datos_demo.sql (los mismos scripts que se despliegan; el seed exige que cliente@pizzasmart.co
exista) y lo borra al terminar:

    # Windows PowerShell
    $env:TEST_DATABASE_URL="postgresql://usuario:clave@localhost:5432/pizzasmart"
    pytest tests/test_pedidos_bd.py -v

En GitHub Actions corre automáticamente con un PostgreSQL de servicio (ver .github/workflows).
"""
import os
import uuid
from decimal import Decimal
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import errors as pg
from psycopg.rows import dict_row

from app.core.database import get_conexion
from app.core.seguridad import hashear_password
from app.main import PREFIJO_API, crear_app
from app.modules.pedidos.repositorio import RepositorioPedidos
from scripts._sql import leer_sql

URL = os.getenv("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
BD = Path(__file__).resolve().parents[2] / "database"

USUARIOS = [
    ("Camila Rojas", "cliente@pizzasmart.co", "Cliente123*", "CLIENTE"),
    ("Carlos Ibarra", "empleado@pizzasmart.co", "Empleado123*", "EMPLEADO"),
    ("Andrea Mora", "admin@pizzasmart.co", "Admin123*", "ADMIN"),
]


def _conectar(esquema, **kw):
    return psycopg.connect(URL, row_factory=dict_row, options=f"-c search_path={esquema}", **kw)


@pytest.fixture
def esquema():
    nombre = f"prueba_{uuid.uuid4().hex[:8]}"
    with psycopg.connect(URL, autocommit=True) as admin:
        admin.execute(f"CREATE SCHEMA {nombre}")
        try:
            with _conectar(nombre, autocommit=True) as conn:
                conn.execute(leer_sql(BD / "esquema.sql"))
                for n, email, clave, rol in USUARIOS:  # el seed exige que las cuentas demo existan
                    conn.execute(
                        "INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES (%s, %s, %s, %s)",
                        (n, email, hashear_password(clave), rol))
                conn.execute(leer_sql(BD / "datos_demo.sql"))
            yield nombre
        finally:
            admin.execute(f"DROP SCHEMA {nombre} CASCADE")


@pytest.fixture
def db(esquema):
    """Conexión en autocommit sobre el esquema temporal, para consultar y provocar errores."""
    with _conectar(esquema, autocommit=True) as conn:
        yield conn


def contar(db, tabla):
    return db.execute(f"SELECT count(*) AS n FROM {tabla}").fetchone()["n"]


def pedido_base(**cambios):
    p = {
        "usuario_id": None, "nombre_cliente": "Prueba", "email_cliente": "prueba@correo.co",
        "telefono_cliente": "3001234567", "tipo_entrega": "DOMICILIO", "direccion_envio": "Calle 1 # 2-3",
        "zona_envio_id": 1, "metodo_pago": "EFECTIVO", "subtotal": Decimal("38900"),
        "cupon_codigo": None, "cupon_porcentaje": None, "descuento": Decimal("0"),
        "costo_envio": Decimal("5000"), "total": Decimal("43900"),
    }
    p.update(cambios)
    return p


def linea(variante_id=2, producto_id=1, cantidad=1, precio="38900"):
    return {"producto_id": producto_id, "variante_id": variante_id, "cantidad": cantidad,
            "precio_unitario": Decimal(precio), "nombre_producto": "Pamplona", "nombre_variante": "Mediana"}


def insertar_linea(db, pedido_id, producto_id, variante_id, cantidad, precio=1000):
    db.execute(
        "INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico,"
        " nombre_variante_historico, cantidad, precio_unitario_historico) VALUES (%s, %s, %s, 'X', 'Y', %s, %s)",
        (pedido_id, producto_id, variante_id, cantidad, precio))


# ---------------------------------------------------------------- el seed carga y cuadra
def test_esquema_y_seed_cargan_y_se_pueden_repetir(esquema, db):
    assert contar(db, "categorias") == 5 and contar(db, "productos") == 7
    assert contar(db, "variantes_producto") == 21 and contar(db, "zonas_envio") == 4
    assert contar(db, "cupones") == 2 and contar(db, "pedidos") == 6 and contar(db, "usuarios") == 3
    db.execute(leer_sql(BD / "esquema.sql"))   # idempotente
    db.execute(leer_sql(BD / "datos_demo.sql"))  # borra y recarga el catálogo y los pedidos
    assert contar(db, "productos") == 7 and contar(db, "pedidos") == 6 and contar(db, "usuarios") == 3


def test_tildes_y_enie_llegan_bien_a_la_base(db):
    nombres = {f["nombre"] for f in db.execute("SELECT nombre FROM categorias").fetchall()}
    assert "Clásicas" in nombres
    assert db.execute("SELECT 1 FROM ingredientes WHERE nombre = 'Jalapeño'").fetchone()


def test_las_sumas_de_los_pedidos_del_seed_cuadran(db):
    filas = db.execute(
        """
        SELECT p.id, p.subtotal, p.descuento, p.costo_envio, p.total,
               SUM(d.cantidad * d.precio_unitario_historico) AS suma_lineas
        FROM pedidos p JOIN detalle_pedido d ON d.pedido_id = p.id
        GROUP BY p.id ORDER BY p.id
        """
    ).fetchall()
    assert len(filas) == 6
    for f in filas:
        assert f["suma_lineas"] == f["subtotal"]
        assert f["total"] == f["subtotal"] - f["descuento"] + f["costo_envio"]


def test_las_categorias_salen_en_el_orden_del_mockup(esquema):
    from app.modules.catalogo.repositorio import RepositorioCatalogo  # noqa: WPS433
    with _conectar(esquema) as conn:
        nombres = [c["nombre"] for c in RepositorioCatalogo(conn).listar_categorias()]
    assert nombres == ["Clásicas", "Especiales", "Vegetarianas", "Picantes", "Postres"]


# ---------------------------------------------------------------- restricciones (CHECK / UNIQUE)
@pytest.mark.parametrize("cambios", [
    {"total": Decimal("1")},                                            # total incoherente
    {"descuento": Decimal("99999999"), "total": Decimal("0")},          # descuento > subtotal
    {"cupon_codigo": "PIZZA10"},                                        # código sin porcentaje
    {"cupon_porcentaje": 10},                                           # porcentaje sin código
    {"direccion_envio": None},                                          # domicilio sin dirección
    {"metodo_pago": "BITCOIN"},
    {"tipo_entrega": "VOLANDO"},
    {"estado": "CANCELADO"},
])
def test_pedido_invalido_es_rechazado_por_la_base(db, cambios):
    p = pedido_base(**cambios)
    columnas = ", ".join(p)
    marcas = ", ".join(f"%({k})s" for k in p)
    with pytest.raises(pg.CheckViolation):
        db.execute(f"INSERT INTO pedidos ({columnas}) VALUES ({marcas})", p)


@pytest.mark.parametrize("cantidad", [0, 11, -1])
def test_cantidad_fuera_de_1_a_10_es_rechazada(db, cantidad):
    with pytest.raises(pg.CheckViolation):
        insertar_linea(db, 1044, 3, 8, cantidad)


def test_una_misma_variante_no_puede_repetirse_en_un_pedido(db):
    with pytest.raises(pg.UniqueViolation):
        insertar_linea(db, 1044, 6, 17, 1)  # el pedido 1044 ya tiene Cuatro quesos Mediana


def test_rol_de_usuario_se_valida(db):
    ok = "INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ('A', %s, 'x', %s)"
    with pytest.raises(pg.CheckViolation):
        db.execute(ok, ("a@b.co", "SUPERUSUARIO"))
    with pytest.raises(pg.CheckViolation):
        db.execute(ok, ("a@b.co", "ADMINISTRADOR"))  # el valor definitivo es ADMIN
    db.execute(ok, ("a@b.co", "ADMIN"))
    with pytest.raises(pg.UniqueViolation):
        db.execute(ok, ("a@b.co", "CLIENTE"))


# ---------------------------------------------------------------- claves foráneas
def test_detalle_con_variante_inexistente_viola_la_fk(db):
    with pytest.raises(pg.ForeignKeyViolation):
        insertar_linea(db, 1044, 3, 9999, 1)


def test_no_se_borra_un_producto_con_pedidos_pero_si_se_desactiva(db):
    with pytest.raises((pg.ForeignKeyViolation, pg.RestrictViolation)):
        db.execute("DELETE FROM productos WHERE id = 4")  # la Margarita está en pedidos
    db.execute("UPDATE productos SET activo = FALSE WHERE id = 4")


def test_borrar_un_pedido_borra_su_detalle_en_cascada(db):
    db.execute("DELETE FROM pedidos WHERE id = 1044")
    assert db.execute("SELECT count(*) AS n FROM detalle_pedido WHERE pedido_id = 1044").fetchone()["n"] == 0
    assert contar(db, "detalle_pedido") == 10  # el resto sigue intacto


def test_borrar_un_usuario_conserva_sus_pedidos(db):
    uid = db.execute("SELECT id FROM usuarios WHERE email = 'cliente@pizzasmart.co'").fetchone()["id"]
    db.execute("DELETE FROM usuarios WHERE id = %s", (uid,))
    assert db.execute("SELECT usuario_id FROM pedidos WHERE id = 1044").fetchone()["usuario_id"] is None


# ---------------------------------------------------------------- transacción: todo o nada
def test_pedido_correcto_se_guarda_completo(esquema, db):
    with _conectar(esquema) as conn:
        repo = RepositorioPedidos(conn)
        nuevo = repo.crear_pedido(pedido_base(), [linea(2, 1, 1, "38900")])
        assert nuevo["id"] == 1051  # el siguiente después de PS-1050, como en el mockup
        guardado = repo.obtener(nuevo["id"])
        assert guardado["estado"] == "PENDIENTE" and guardado["total"] == Decimal("43900.00")
        assert guardado["zona_envio"] == "Zona cercana" and guardado["email_cliente"] == "prueba@correo.co"
        assert [(l["nombre_producto"], l["cantidad"], l["precio_unitario"]) for l in repo.lineas_de(nuevo["id"])] == [
            ("Pamplona", 1, Decimal("38900.00"))]


def test_si_falla_una_linea_no_queda_ni_el_pedido_ni_las_otras_lineas(esquema, db):
    pedidos_antes, detalles_antes = contar(db, "pedidos"), contar(db, "detalle_pedido")
    lineas = [linea(2, 1, 1, "38900"), linea(9999, 1, 1, "38900")]  # la 2.ª rompe la FK
    with _conectar(esquema) as conn:
        with pytest.raises(pg.ForeignKeyViolation):
            RepositorioPedidos(conn).crear_pedido(pedido_base(), lineas)
    assert contar(db, "pedidos") == pedidos_antes
    assert contar(db, "detalle_pedido") == detalles_antes


def test_si_el_pedido_viola_un_check_tampoco_queda_nada(esquema, db):
    antes = contar(db, "pedidos")
    with _conectar(esquema) as conn:
        with pytest.raises(pg.CheckViolation):
            RepositorioPedidos(conn).crear_pedido(pedido_base(total=Decimal("5")), [linea()])
    assert contar(db, "pedidos") == antes and contar(db, "detalle_pedido") == 11


def test_el_precio_historico_no_cambia_cuando_sube_el_catalogo(esquema, db):
    with _conectar(esquema) as conn:
        nuevo = RepositorioPedidos(conn).crear_pedido(pedido_base(), [linea(2, 1, 1, "38900")])
    db.execute("UPDATE productos SET precio_base = 50000 WHERE id = 1")
    db.execute("UPDATE variantes_producto SET precio_adicional = 5000 WHERE id = 2")
    db.execute("UPDATE productos SET nombre = 'Pamplona Renovada' WHERE id = 1")
    fila = db.execute(
        "SELECT precio_unitario_historico, nombre_producto_historico FROM detalle_pedido WHERE pedido_id = %s",
        (nuevo["id"],)).fetchone()
    assert fila["precio_unitario_historico"] == Decimal("38900.00")
    assert fila["nombre_producto_historico"] == "Pamplona"


def test_variantes_para_pedido_solo_devuelve_combinaciones_reales(esquema):
    with _conectar(esquema) as conn:
        filas = RepositorioPedidos(conn).variantes_para_pedido([(1, 2), (4, 11), (4, 2), (999, 1)])
    assert sorted((f["producto_id"], f["variante_id"]) for f in filas) == [(1, 2), (4, 11)]  # (4, 2) no existe


# ---------------------------------------------------------------- la API completa contra la BD
@pytest.fixture
def api(esquema):
    def conexion():
        with _conectar(esquema) as conn:
            yield conn

    app = crear_app()
    app.dependency_overrides[get_conexion] = conexion
    return TestClient(app, raise_server_exceptions=False)  # las cuentas demo ya las creó la fixture `esquema`


def _login(api, email="cliente@pizzasmart.co", clave="Cliente123*"):
    r = api.post(f"{PREFIJO_API}/auth/login", json={"email": email, "password": clave})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


CUERPO = {
    "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 2, "precio_unitario_esperado": 32900},
              {"producto_id": 1, "variante_id": 3, "cantidad": 1, "precio_unitario_esperado": 54900}],
    "tipo_entrega": "DOMICILIO", "direccion_envio": "Calle 106 # 18A–32", "telefono": "300 555 0198",
    "distancia_km": 8, "metodo_pago": "Nequi", "cupon": "PIZZA10",
}


def test_api_crea_el_pedido_y_la_bd_queda_coherente(api, db):
    r = api.post(f"{PREFIJO_API}/pedidos", json=CUERPO, headers=_login(api))
    assert r.status_code == 201, r.text
    comp = r.json()
    # 2×32.900 + 54.900 = 120.700 · cupón 10 % = 12.070 · envío Zona extendida 11.000
    assert (comp["subtotal"], comp["descuento"], comp["costo_envio"], comp["total"]) == (120700.0, 12070.0, 11000.0, 119630.0)
    assert comp["zona_envio"] == "Zona extendida" and comp["codigo"] == "PS-1051" and comp["metodo_pago"] == "NEQUI"
    fila = db.execute("SELECT * FROM pedidos WHERE id = %s", (comp["id"],)).fetchone()
    assert fila["usuario_id"] is not None and fila["estado"] == "PENDIENTE" and fila["cupon_porcentaje"] == 10
    assert fila["email_cliente"] == "cliente@pizzasmart.co" and fila["zona_envio_id"] == 3
    suma = db.execute("SELECT SUM(cantidad * precio_unitario_historico) AS s FROM detalle_pedido WHERE pedido_id = %s",
                      (comp["id"],)).fetchone()["s"]
    assert suma == fila["subtotal"]


def test_api_avisa_cambio_de_precio_y_no_guarda(api, db):
    headers = _login(api)
    db.execute("UPDATE productos SET precio_base = 34900 WHERE id = 4")  # sube la Margarita
    antes = contar(db, "pedidos")
    r = api.post(f"{PREFIJO_API}/pedidos", json=CUERPO, headers=headers)
    assert r.status_code == 409 and r.json()["error"]["codigo"] == "PRECIO_CAMBIADO"
    assert contar(db, "pedidos") == antes


def test_api_rechaza_producto_no_disponible_y_limite(api, db):
    headers = _login(api)
    navarra = {**CUERPO, "items": [{"producto_id": 2, "variante_id": 5, "cantidad": 1}], "cupon": None}
    assert api.post(f"{PREFIJO_API}/pedidos", json=navarra, headers=headers).status_code == 404
    mucho = {**CUERPO, "items": [{"producto_id": 4, "variante_id": 11, "cantidad": 11}], "cupon": None}
    assert api.post(f"{PREFIJO_API}/pedidos", json=mucho, headers=headers).status_code == 422
    assert contar(db, "pedidos") == 6


def test_api_permisos_con_usuarios_reales(api):
    assert api.post(f"{PREFIJO_API}/pedidos", json=CUERPO).status_code == 401
    admin = _login(api, "admin@pizzasmart.co", "Admin123*")
    assert api.post(f"{PREFIJO_API}/pedidos", json=CUERPO, headers=admin).status_code == 403


def test_api_precio_desde_y_disponibilidad_del_catalogo(api):
    productos = {p["nombre"]: p for p in api.get(f"{PREFIJO_API}/productos").json()}
    assert productos["Pamplona"]["precio_desde"] == 28900.0   # Personal = 38.900 - 10.000
    assert productos["Margarita"]["precio_desde"] == 22900.0
    assert productos["Navarra"]["disponible"] is False
    assert "Hawaiana" not in productos                         # inactiva: no se lista
    detalle = api.get(f"{PREFIJO_API}/productos/1").json()
    assert [(v["nombre"], v["detalle"], v["precio_total"]) for v in detalle["variantes"]] == [
        ("Personal", "25 cm", 28900.0), ("Mediana", "33 cm", 38900.0), ("Familiar", "40 cm", 54900.0)]


# ---------------------------------------------------------------- migración Sprint 1 → Sprint 2
ESQUEMA_SPRINT1 = """
CREATE TABLE usuarios (id SERIAL PRIMARY KEY, nombre VARCHAR(100) NOT NULL, email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL, rol VARCHAR(30) NOT NULL, activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT now());
CREATE TABLE categorias (id SERIAL PRIMARY KEY, nombre VARCHAR(100) NOT NULL UNIQUE, descripcion TEXT, activo BOOLEAN NOT NULL DEFAULT TRUE);
CREATE TABLE ingredientes (id SERIAL PRIMARY KEY, nombre VARCHAR(100) NOT NULL UNIQUE, es_vegetariano BOOLEAN NOT NULL DEFAULT FALSE, calorias_aprox INTEGER);
CREATE TABLE productos (id SERIAL PRIMARY KEY, categoria_id INTEGER NOT NULL REFERENCES categorias (id) ON DELETE RESTRICT,
    nombre VARCHAR(100) NOT NULL, descripcion TEXT, precio_base NUMERIC(10, 2) NOT NULL CHECK (precio_base >= 0),
    imagen_url TEXT, activo BOOLEAN NOT NULL DEFAULT TRUE);
CREATE TABLE productos_ingredientes (producto_id INTEGER NOT NULL REFERENCES productos (id) ON DELETE CASCADE,
    ingrediente_id INTEGER NOT NULL REFERENCES ingredientes (id) ON DELETE RESTRICT, PRIMARY KEY (producto_id, ingrediente_id));
CREATE TABLE variantes_producto (id SERIAL PRIMARY KEY, producto_id INTEGER NOT NULL REFERENCES productos (id) ON DELETE CASCADE,
    nombre_variante VARCHAR(50) NOT NULL, precio_adicional NUMERIC(10, 2) NOT NULL DEFAULT 0, UNIQUE (producto_id, nombre_variante));
CREATE TABLE pedidos (id SERIAL PRIMARY KEY, usuario_id INTEGER REFERENCES usuarios (id) ON DELETE SET NULL,
    nombre_cliente VARCHAR(100) NOT NULL, telefono_cliente VARCHAR(30), direccion_envio TEXT,
    estado VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'EN_PREPARACION', 'ENTREGADO')),
    total NUMERIC(10, 2) NOT NULL CHECK (total >= 0), creado_en TIMESTAMP NOT NULL DEFAULT now());
CREATE TABLE detalle_pedido (id SERIAL PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
    producto_id INTEGER NOT NULL REFERENCES productos (id) ON DELETE RESTRICT,
    variante_id INTEGER NOT NULL REFERENCES variantes_producto (id) ON DELETE RESTRICT,
    cantidad INTEGER NOT NULL CHECK (cantidad BETWEEN 1 AND 10),
    precio_unitario_historico NUMERIC(10, 2) NOT NULL CHECK (precio_unitario_historico >= 0));
INSERT INTO categorias (id, nombre) VALUES (1, 'Clásicas');
INSERT INTO productos (id, categoria_id, nombre, precio_base) VALUES (1, 1, 'Margarita', 32900);
INSERT INTO variantes_producto (id, producto_id, nombre_variante, precio_adicional) VALUES (1, 1, 'Mediana', 0);
INSERT INTO pedidos (id, nombre_cliente, direccion_envio, estado, total) VALUES (1, 'Laura', 'Cra 27', 'ENTREGADO', 65800);
INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, cantidad, precio_unitario_historico) VALUES (1, 1, 1, 2, 32900);
"""


def test_la_migracion_actualiza_una_base_del_sprint_1_y_es_repetible():
    nombre = f"prueba_{uuid.uuid4().hex[:8]}"
    with psycopg.connect(URL, autocommit=True) as admin:
        admin.execute(f"CREATE SCHEMA {nombre}")
        try:
            with _conectar(nombre, autocommit=True) as conn:
                conn.execute(ESQUEMA_SPRINT1)
                for _ in range(2):  # dos veces: debe ser idempotente
                    conn.execute(leer_sql(BD / "migracion_sprint2.sql"))
                p = conn.execute("SELECT subtotal, descuento, costo_envio, total, tipo_entrega FROM pedidos").fetchone()
                assert p["subtotal"] == p["total"] == Decimal("65800.00") and p["tipo_entrega"] == "DOMICILIO"
                d = conn.execute("SELECT nombre_producto_historico AS n, nombre_variante_historico AS v FROM detalle_pedido").fetchone()
                assert (d["n"], d["v"]) == ("Margarita", "Mediana")
                with pytest.raises(pg.CheckViolation):  # las restricciones nuevas ya rigen
                    conn.execute("UPDATE pedidos SET total = 1 WHERE id = 1")
                with pytest.raises(pg.CheckViolation):
                    conn.execute("INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ('A','a@b.co','x','ROOT')")
        finally:
            admin.execute(f"DROP SCHEMA {nombre} CASCADE")
