"""T2-22 · Tabla `auditoria` y triggers contra PostgreSQL real.

Se salta si no existe TEST_DATABASE_URL. Usa el esquema temporal de test_pedidos_bd.py (esquema.sql, cuentas
demo y datos_demo.sql) y le aplica database/auditoria_triggers.sql DESPUÉS de cargar el seed, igual que
scripts/inicializar_bd.py.
"""
import json

import pytest

from app.main import PREFIJO_API
from scripts._sql import leer_sql
from tests.test_pedidos_bd import BD, URL, _login, api, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
A = f"{PREFIJO_API}/admin"
TABLAS = ("pedidos", "detalle_pedido", "productos", "variantes_producto", "categorias", "usuarios")


@pytest.fixture
def aud(db):
    """La BD de pruebas con la auditoría activa y la tabla vacía."""
    db.execute(leer_sql(BD / "auditoria_triggers.sql"))
    return db


def filas(db, **filtros):
    donde = " AND ".join(f"{k} = %s" for k in filtros) or "TRUE"
    return db.execute(f"SELECT * FROM auditoria WHERE {donde} ORDER BY id", tuple(filtros.values())).fetchall()


def test_se_puede_aplicar_varias_veces_y_hay_6_triggers(aud):
    aud.execute(leer_sql(BD / "auditoria_triggers.sql"))
    aud.execute(leer_sql(BD / "auditoria_triggers.sql"))
    nombres = {f["tgname"] for f in aud.execute(
        "SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgname LIKE 'trg_auditoria_%'").fetchall()}
    assert nombres == {f"trg_auditoria_{t}" for t in TABLAS}
    assert aud.execute("SELECT count(*) AS n FROM auditoria").fetchone()["n"] == 0  # la carga demo no se audita


def test_insert_update_delete_guardan_antes_y_despues(aud):
    c = aud.execute("INSERT INTO categorias (nombre, orden) VALUES ('Bebidas frías', 9) RETURNING id").fetchone()["id"]
    aud.execute("UPDATE categorias SET nombre = 'Bebidas' WHERE id = %s", (c,))
    aud.execute("DELETE FROM categorias WHERE id = %s", (c,))
    ins, upd, dele = filas(aud, tabla="categorias", fila=c)
    assert (ins["accion"], upd["accion"], dele["accion"]) == ("INSERT", "UPDATE", "DELETE")
    assert ins["datos_antiguos"] is None and ins["datos_nuevos"]["nombre"] == "Bebidas frías"
    assert upd["datos_antiguos"]["nombre"] == "Bebidas frías" and upd["datos_nuevos"]["nombre"] == "Bebidas"
    assert dele["datos_antiguos"]["nombre"] == "Bebidas" and dele["datos_nuevos"] is None
    assert ins["fecha"] is not None and ins["usuario_id"] is None and ins["ip"] is None  # sin contexto → NULL


def test_las_6_tablas_quedan_auditadas(aud):
    aud.execute("UPDATE pedidos SET estado = 'EN_PREPARACION' WHERE id = 1044")
    aud.execute("UPDATE detalle_pedido SET cantidad = cantidad + 1 WHERE id = (SELECT min(id) FROM detalle_pedido)")
    aud.execute("UPDATE productos SET disponible = NOT disponible WHERE id = 1")
    aud.execute("UPDATE variantes_producto SET activo = NOT activo WHERE id = 1")
    aud.execute("UPDATE categorias SET orden = orden + 1 WHERE id = 1")
    aud.execute("UPDATE usuarios SET nombre = 'Nombre nuevo' WHERE email = 'cliente@pizzasmart.co'")
    assert {f["tabla"] for f in filas(aud)} == set(TABLAS)


def test_password_hash_nunca_se_guarda(aud):
    u = aud.execute("INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES"
                    " ('Nuevo', 'nuevo@correo.co', 'HASH-SECRETO-1', 'CLIENTE') RETURNING id").fetchone()["id"]
    aud.execute("UPDATE usuarios SET password_hash = 'HASH-SECRETO-2' WHERE id = %s", (u,))
    aud.execute("UPDATE usuarios SET nombre = 'Otro' WHERE id = %s", (u,))
    aud.execute("DELETE FROM usuarios WHERE id = %s", (u,))
    registros = filas(aud, tabla="usuarios", fila=u)
    assert [r["accion"] for r in registros] == ["INSERT", "UPDATE", "UPDATE", "DELETE"]
    texto = json.dumps([[r["datos_antiguos"], r["datos_nuevos"], r["detalle"]] for r in registros], default=str)
    assert "password_hash" not in texto.replace("password_hash modificado", "") and "HASH-SECRETO" not in texto
    assert registros[1]["detalle"].startswith("password_hash modificado")  # el cambio de clave sí queda anotado


def test_update_sin_cambios_no_genera_registro(aud):
    aud.execute("UPDATE categorias SET nombre = nombre WHERE id = 1")
    assert filas(aud, tabla="categorias") == []


def test_contexto_de_la_sesion_llena_usuario_ip_y_agente(aud):
    aud.execute("SELECT set_config('app.usuario_id', '3', false), set_config('app.ip', '203.0.113.7', false),"
                " set_config('app.user_agent', 'Navegador/1.0', false)")
    aud.execute("UPDATE categorias SET orden = orden + 1 WHERE id = 1")
    f = filas(aud, tabla="categorias")[0]
    assert (f["usuario_id"], str(f["ip"]), f["user_agent"]) == (3, "203.0.113.7", "Navegador/1.0")


def test_contexto_invalido_no_impide_el_cambio(aud):
    aud.execute("SELECT set_config('app.usuario_id', 'abc', false), set_config('app.ip', 'no-es-ip', false)")
    aud.execute("UPDATE categorias SET orden = orden + 1 WHERE id = 1")
    aud.execute("SELECT set_config('app.usuario_id', '99999', false), set_config('app.ip', '', false)")  # no existe
    aud.execute("UPDATE categorias SET orden = orden + 1 WHERE id = 1")
    a, b = filas(aud, tabla="categorias")
    assert a["usuario_id"] is None and a["ip"] is None and b["usuario_id"] is None


def test_un_usuario_que_se_borra_a_si_mismo_no_rompe_el_delete(aud):
    u = aud.execute("INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES"
                    " ('Temporal', 'temp@correo.co', 'x', 'CLIENTE') RETURNING id").fetchone()["id"]
    aud.execute("SELECT set_config('app.usuario_id', %s, false)", (str(u),))
    aud.execute("DELETE FROM usuarios WHERE id = %s", (u,))
    assert filas(aud, tabla="usuarios", fila=u, accion="DELETE")[0]["usuario_id"] is None


def test_la_api_audita_a_nombre_del_usuario_con_ip_y_agente(api, aud):
    admin = _login(api, "admin@pizzasmart.co", "Admin123*")
    admin_id = aud.execute("SELECT id FROM usuarios WHERE email = 'admin@pizzasmart.co'").fetchone()["id"]
    r = api.patch(f"{A}/productos/4", json={"disponible": False}, headers={
        **admin, "X-Forwarded-For": "203.0.113.7", "User-Agent": "Pruebas/2.0"})
    assert r.status_code == 200, r.text
    f = filas(aud, tabla="productos", fila=4)[-1]
    assert f["accion"] == "UPDATE" and f["datos_antiguos"]["disponible"] is True and f["datos_nuevos"]["disponible"] is False
    assert (f["usuario_id"], str(f["ip"]), f["user_agent"]) == (admin_id, "203.0.113.7", "Pruebas/2.0")


def test_la_api_audita_pedido_nuevo_y_cambio_de_estado(api, aud):
    from tests.test_pedidos_bd import CUERPO
    cliente = _login(api)
    emp = _login(api, "empleado@pizzasmart.co", "Empleado123*")
    ids = {r["email"]: r["id"] for r in aud.execute("SELECT id, email FROM usuarios").fetchall()}
    r = api.post(f"{PREFIJO_API}/pedidos", json=CUERPO, headers=cliente)
    assert r.status_code == 201, r.text
    pid = r.json()["id"]
    assert api.patch(f"{PREFIJO_API}/pedidos/{pid}/estado", json={"estado": "EN_PREPARACION"}, headers=emp).status_code == 200
    ped = filas(aud, tabla="pedidos", fila=pid)
    assert [(f["accion"], f["usuario_id"]) for f in ped] == [
        ("INSERT", ids["cliente@pizzasmart.co"]), ("UPDATE", ids["empleado@pizzasmart.co"])]
    assert len(filas(aud, tabla="detalle_pedido")) == 2  # las 2 líneas del pedido


def test_registro_publico_audita_el_alta_sin_hash(api, aud):
    r = api.post(f"{PREFIJO_API}/auth/registro", headers={"X-Forwarded-For": "198.51.100.4"}, json={
        "nombre": "Laura Gómez", "email": "laura@correo.co", "password": "Laura123*"})
    assert r.status_code == 201, r.text
    f = filas(aud, tabla="usuarios", accion="INSERT")[-1]
    assert f["usuario_id"] is None and str(f["ip"]) == "198.51.100.4"
    assert f["datos_nuevos"]["email"] == "laura@correo.co" and "password_hash" not in f["datos_nuevos"]
