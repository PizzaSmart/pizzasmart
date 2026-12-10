"""T3-10 · Actualizaciones transaccionales de ingredientes y variantes contra PostgreSQL real.

Se saltan si no existe TEST_DATABASE_URL. Reutilizan las fixtures de test_pedidos_bd.py (esquema
temporal con esquema.sql + cuentas demo + datos_demo.sql). Comprueban:
  * PUT /admin/productos/{id} guarda producto + variantes + ingredientes juntos o nada.
  * La BD respalda las reglas: precio final > 0 (trigger diferido) y nombres únicos sin mayúsculas.
  * Dos guardados simultáneos del mismo producto no se pisan: el segundo espera el bloqueo
    (SELECT ... FOR UPDATE) y valida con lo que dejó el primero.
"""
import threading
import time

import psycopg
import pytest
from psycopg import errors as pg

from app.core.errores import DatosInvalidos
from app.main import PREFIJO_API
from app.modules.admin_catalogo.repositorio import RepositorioAdminCatalogo
from tests.test_pedidos_bd import URL, _conectar, _login, api, contar, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
ADMIN = ("admin@pizzasmart.co", "Admin123*")
A = f"{PREFIJO_API}/admin"
ESPERA = 0.6  # segundos para comprobar que la otra petición quedó esperando el bloqueo


@pytest.fixture
def h(api):
    return _login(api, *ADMIN)


def formulario_pamplona(db, **cambios):
    """El formulario de la Pamplona (id 1) tal como está guardada."""
    variantes = db.execute(
        "SELECT id, nombre_variante, diametro_cm, precio_adicional, activo FROM variantes_producto "
        "WHERE producto_id = 1 ORDER BY precio_adicional").fetchall()
    cuerpo = {
        "categoria_id": 2, "nombre": "Pamplona", "ingredientes": [1, 2],
        "variantes": [{"id": v["id"], "nombre": v["nombre_variante"], "diametro_cm": v["diametro_cm"],
                       "precio_adicional": float(v["precio_adicional"]), "activo": v["activo"]} for v in variantes],
    }
    cuerpo.update(cambios)
    return cuerpo


def foto(db, producto_id=1):
    """Estado completo del producto en la BD, para comprobar que «no cambió nada»."""
    return (
        db.execute("SELECT * FROM productos WHERE id = %s", (producto_id,)).fetchone(),
        db.execute("SELECT * FROM variantes_producto WHERE producto_id = %s ORDER BY id", (producto_id,)).fetchall(),
        db.execute("SELECT ingrediente_id FROM productos_ingredientes WHERE producto_id = %s ORDER BY 1",
                   (producto_id,)).fetchall(),
        contar(db, "ingredientes"),
    )


def en_hilo(funcion):
    """Lanza `funcion` en otro hilo; devuelve (hilo, resultado) para revisar después."""
    resultado = {}
    hilo = threading.Thread(target=lambda: resultado.update(valor=funcion()), daemon=True)
    hilo.start()
    return hilo, resultado


# ---------------------------------------------------------------------------------- guardado completo
def test_put_guarda_todo_y_se_ve_en_la_carta(api, db, h):
    cuerpo = formulario_pamplona(db, descripcion="Receta 2027.",
                                 ingredientes=[2, {"nombre": "Pesto genovés", "es_vegetariano": True}])
    cuerpo["variantes"].append({"nombre": "Gigante", "diametro_cm": 50, "precio": 64900})
    r = api.put(f"{A}/productos/1", json=cuerpo, headers=h)
    assert r.status_code == 200, r.text

    pesto = db.execute("SELECT id, es_vegetariano FROM ingredientes WHERE nombre = 'Pesto genovés'").fetchone()
    assert pesto["es_vegetariano"] is True
    filas = db.execute("SELECT ingrediente_id FROM productos_ingredientes WHERE producto_id = 1 ORDER BY 1").fetchall()
    assert [f["ingrediente_id"] for f in filas] == [2, pesto["id"]]
    assert db.execute("SELECT precio_adicional FROM variantes_producto WHERE producto_id = 1 "
                      "AND nombre_variante = 'Gigante'").fetchone()["precio_adicional"] == 26000

    publico = api.get(f"{PREFIJO_API}/productos/1").json()
    assert publico["descripcion"] == "Receta 2027."
    assert 64900 in [v["precio_total"] for v in publico["variantes"]]
    assert "Pesto genovés" in [i["nombre"] for i in publico["ingredientes"]]


def test_put_que_falla_no_deja_nada_a_medias(api, db, h):
    """Quitar la Mediana (tiene pedidos) → 409: ni la descripción, ni el ingrediente nuevo, ni las variantes."""
    antes = foto(db)
    cuerpo = formulario_pamplona(db, descripcion="No debe quedar.", ingredientes=[{"nombre": "Trufa negra"}])
    cuerpo["variantes"] = [v for v in cuerpo["variantes"] if v["nombre"] != "Mediana"]
    cuerpo["variantes"].append({"nombre": "Gigante", "precio": 64900})
    r = api.put(f"{A}/productos/1", json=cuerpo, headers=h)
    assert r.status_code == 409, r.text
    assert foto(db) == antes
    assert db.execute("SELECT 1 FROM ingredientes WHERE nombre = 'Trufa negra'").fetchone() is None


def test_put_intercambia_nombres_sin_chocar_con_el_indice_unico(api, db, h):
    cuerpo = formulario_pamplona(db)
    personal, _, familiar = cuerpo["variantes"]
    personal["nombre"], familiar["nombre"] = "Familiar", "Personal"
    r = api.put(f"{A}/productos/1", json=cuerpo, headers=h)
    assert r.status_code == 200, r.text
    nombres = {f["id"]: f["nombre_variante"] for f in
               db.execute("SELECT id, nombre_variante FROM variantes_producto WHERE producto_id = 1").fetchall()}
    assert nombres[personal["id"]] == "Familiar" and nombres[familiar["id"]] == "Personal"


def test_put_reutiliza_ingrediente_existente_sin_duplicarlo(api, db, h):
    total = contar(db, "ingredientes")
    r = api.put(f"{A}/productos/1", json=formulario_pamplona(db, ingredientes=[{"nombre": "MOZZARELLA"}]), headers=h)
    assert r.status_code == 200 and [i["id"] for i in r.json()["ingredientes"]] == [2]
    assert contar(db, "ingredientes") == total


# ---------------------------------------------------------------------------------- reglas en la BD
def test_trigger_rechaza_precio_final_cero(db):
    with pytest.raises(pg.CheckViolation, match="Personal"):
        db.execute("UPDATE variantes_producto SET precio_adicional = -38900 WHERE producto_id = 1 "
                   "AND nombre_variante = 'Personal'")
    with pytest.raises(pg.CheckViolation):
        db.execute("UPDATE productos SET precio_base = 10000 WHERE id = 1")    # Personal quedaría en 0
    assert db.execute("SELECT precio_base FROM productos WHERE id = 1").fetchone()["precio_base"] == 38900


def test_trigger_se_comprueba_al_confirmar(db):
    """Dentro de una transacción se vale un paso intermedio; cuenta el resultado final."""
    with db.transaction():
        db.execute("UPDATE productos SET precio_base = 9000 WHERE id = 1")     # Personal en -1000 un momento
        db.execute("UPDATE variantes_producto SET precio_adicional = 0 WHERE producto_id = 1 "
                   "AND nombre_variante = 'Personal'")
        db.execute("UPDATE variantes_producto SET precio_adicional = precio_adicional + 30000 "
                   "WHERE producto_id = 1 AND nombre_variante <> 'Personal'")
    assert db.execute("SELECT min(p.precio_base + v.precio_adicional) AS m FROM variantes_producto v "
                      "JOIN productos p ON p.id = v.producto_id WHERE p.id = 1").fetchone()["m"] == 9000


def test_trigger_se_traduce_a_422_con_su_mensaje(esquema):
    """Si la validación de la API no lo atrapara, la BD sí: DatosInvalidos (422), no un 500."""
    with _conectar(esquema) as conn:
        repo = RepositorioAdminCatalogo(conn)
        personal = conn.execute("SELECT id FROM variantes_producto WHERE producto_id = 1 "
                                "AND nombre_variante = 'Personal'").fetchone()["id"]
        with pytest.raises(DatosInvalidos, match="Personal"):
            repo.actualizar_variante(1, personal, {"precio_adicional": -38900})


@pytest.mark.parametrize("sentencia", [
    "INSERT INTO productos (categoria_id, nombre, precio_base) VALUES (1, 'PAMPLONA', 30000)",
    "INSERT INTO ingredientes (nombre) VALUES ('mozzarella')",
    "INSERT INTO variantes_producto (producto_id, nombre_variante) VALUES (1, 'MEDIANA')",
])
def test_nombres_unicos_sin_distinguir_mayusculas(db, sentencia):
    with pytest.raises(pg.UniqueViolation):
        db.execute(sentencia)


# ---------------------------------------------------------------------------------- concurrencia
def test_dos_borrados_a_la_vez_no_dejan_el_producto_sin_variantes(api, db, esquema, h):
    pid = api.post(f"{A}/productos", headers=h, json={
        "categoria_id": 3, "nombre": "Dos tamaños", "precio_base": 30000, "ingredientes": [],
        "variantes": [{"nombre": "Mediana"}, {"nombre": "Familiar", "precio_adicional": 15000}]}).json()["id"]
    mediana, familiar = [f["id"] for f in db.execute(
        "SELECT id FROM variantes_producto WHERE producto_id = %s ORDER BY precio_adicional", (pid,)).fetchall()]

    with _conectar(esquema) as otro:                      # «otro administrador» borra la Mediana...
        otro.execute("SELECT id FROM productos WHERE id = %s FOR UPDATE", (pid,))
        otro.execute("DELETE FROM variantes_producto WHERE id = %s", (mediana,))
        hilo, res = en_hilo(lambda: api.delete(f"{A}/productos/{pid}/variantes/{familiar}", headers=h))
        time.sleep(ESPERA)
        assert hilo.is_alive(), "la segunda petición debía esperar el bloqueo del producto"
        otro.commit()                                     # ...y confirma
    hilo.join(10)
    assert res["valor"].status_code == 409
    assert "al menos una variante" in res["valor"].json()["error"]["mensaje"]
    assert contar(db, f"variantes_producto WHERE producto_id = {pid}") == 1


def test_precio_base_y_variante_a_la_vez_no_dejan_precio_cero(api, db, esquema, h):
    personal = db.execute("SELECT id FROM variantes_producto WHERE producto_id = 1 "
                          "AND nombre_variante = 'Personal'").fetchone()["id"]
    with _conectar(esquema) as otro:                      # otro admin baja el precio base a 20000
        otro.execute("SELECT id FROM productos WHERE id = %s FOR UPDATE", (1,))
        otro.execute("UPDATE productos SET precio_base = 20000 WHERE id = 1")
        # con la base vieja (38900) este adicional era válido; con la nueva deja la Personal en 0
        hilo, res = en_hilo(lambda: api.patch(f"{A}/productos/1/variantes/{personal}",
                                              json={"precio_adicional": -20000}, headers=h))
        time.sleep(ESPERA)
        assert hilo.is_alive()
        otro.commit()
    hilo.join(10)
    assert res["valor"].status_code == 422
    fila = db.execute("SELECT p.precio_base + v.precio_adicional AS precio FROM variantes_producto v "
                      "JOIN productos p ON p.id = v.producto_id WHERE v.id = %s", (personal,)).fetchone()
    assert fila["precio"] == 10000                       # 20000 - 10000: el cambio del otro, intacto


def test_dos_admins_crean_el_mismo_ingrediente_y_se_reutiliza(esquema):
    with _conectar(esquema) as a, _conectar(esquema) as b:
        id_a = RepositorioAdminCatalogo(a).obtener_o_crear_ingrediente(
            {"nombre": "Burrata", "es_vegetariano": True, "calorias_aprox": None})
        hilo, res = en_hilo(lambda: RepositorioAdminCatalogo(b).obtener_o_crear_ingrediente(
            {"nombre": "burrata", "es_vegetariano": True, "calorias_aprox": None}))
        time.sleep(ESPERA)
        assert hilo.is_alive()                            # espera a saber si el de A se confirma
        a.commit()
        hilo.join(10)
        assert res["valor"] == id_a
        b.commit()
    with psycopg.connect(URL, options=f"-c search_path={esquema}") as c:
        assert c.execute("SELECT count(*) FROM ingredientes WHERE lower(nombre) = 'burrata'").fetchone()[0] == 1
