"""T4-26 · API de zonas de envío contra PostgreSQL real (con la migración de T4-25 aplicada).

Se salta si no existe TEST_DATABASE_URL. Usa las fixtures de test_pedidos_bd.py y, antes de probar,
carga database/migracion_sprint4_envio.sql en el esquema temporal para tener la restricción sin cruces.
"""
import pytest

from app.main import PREFIJO_API
from scripts._sql import leer_sql
from tests.test_pedidos_bd import BD, URL, _conectar, _login, api, contar, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
PUB = f"{PREFIJO_API}/envio/zonas"
ADM = f"{PREFIJO_API}/admin/envio/zonas"


@pytest.fixture(autouse=True)
def _migracion(esquema):
    with _conectar(esquema, autocommit=True) as conn:
        conn.execute(leer_sql(BD / "migracion_sprint4_envio.sql"))


@pytest.fixture
def h(api):
    return _login(api, "admin@pizzasmart.co", "Admin123*")


def zona(**cambios):
    z = {"nombre": "Zona lejana", "km_min": 15, "km_max": 20, "precio": 18000, "activo": True}
    z.update(cambios)
    return z


def _error(r, status, codigo):
    assert r.status_code == status, r.text
    assert r.json()["error"]["codigo"] == codigo
    return r.json()["error"]


# ---------------------------------------------------------------- lectura
def test_publico_lista_solo_zonas_activas_ordenadas_sin_sesion(api, db):
    db.execute("UPDATE zonas_envio SET activo = FALSE WHERE nombre = 'Zona extendida'")
    filas = api.get(PUB).json()
    assert [z["nombre"] for z in filas] == ["Zona cercana", "Zona intermedia", "Perímetro exterior"]
    assert set(filas[0]) == {"id", "nombre", "km_min", "km_max", "precio"}
    assert float(filas[0]["precio"]) == 5000


def test_admin_lista_todas_con_tiene_pedidos(api, db, h):
    db.execute("UPDATE zonas_envio SET activo = FALSE WHERE nombre = 'Zona extendida'")
    filas = api.get(ADM, headers=h).json()
    assert len(filas) == 4 and [z["activo"] for z in filas] == [True, True, False, True]
    assert all(isinstance(z["tiene_pedidos"], bool) for z in filas)
    assert any(z["tiene_pedidos"] for z in filas)


def test_solo_admin_ve_y_edita(api):
    _error(api.get(ADM), 401, "NO_AUTENTICADO")
    _error(api.post(ADM, json=zona()), 401, "NO_AUTENTICADO")
    for correo, clave in (("cliente@pizzasmart.co", "Cliente123*"), ("empleado@pizzasmart.co", "Empleado123*")):
        h = _login(api, correo, clave)
        _error(api.get(ADM, headers=h), 403, "SIN_PERMISO")
        _error(api.put(f"{ADM}/1", json=zona(), headers=h), 403, "SIN_PERMISO")


# ---------------------------------------------------------------- escritura
def test_crear_zona_contigua_queda_en_la_bd_y_en_la_lista_publica(api, db, h):
    r = api.post(ADM, json=zona(), headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["tiene_pedidos"] is False and float(r.json()["precio"]) == 18000
    assert contar(db, "zonas_envio") == 5
    assert "Zona lejana" in [z["nombre"] for z in api.get(PUB).json()]


def test_put_cambia_la_tarifa_y_no_toca_pedidos_hechos(api, db, h):
    antes = db.execute("SELECT id, costo_envio, total FROM pedidos ORDER BY id").fetchall()
    z = api.get(ADM, headers=h).json()[0]
    r = api.put(f"{ADM}/{z['id']}", json=zona(nombre=z["nombre"], km_min=0, km_max=3, precio=6000), headers=h)
    assert r.status_code == 200 and float(r.json()["precio"]) == 6000
    assert float(api.get(PUB).json()[0]["precio"]) == 6000
    assert db.execute("SELECT id, costo_envio, total FROM pedidos ORDER BY id").fetchall() == antes


def test_put_puede_desactivar_una_zona(api, h):
    z = api.get(ADM, headers=h).json()[1]
    r = api.put(f"{ADM}/{z['id']}", json=zona(nombre=z["nombre"], km_min=3, km_max=6, precio=7500, activo=False), headers=h)
    assert r.status_code == 200 and r.json()["activo"] is False
    assert z["nombre"] not in [x["nombre"] for x in api.get(PUB).json()]


@pytest.mark.parametrize("cambios", [
    {"km_min": -1}, {"precio": -5}, {"km_max": 15}, {"km_max": 10, "km_min": 15}, {"nombre": ""},
    {"km_min": "abc"}, {"precio": 2.555}, {"id": 99},
])
def test_valores_invalidos_son_422_y_no_cambian_nada(api, db, h, cambios):
    r = api.post(ADM, json=zona(**cambios), headers=h)
    _error(r, 422, "DATOS_INVALIDOS")
    assert contar(db, "zonas_envio") == 4


def test_zona_que_se_cruza_es_422_con_el_nombre_de_la_otra(api, db, h):
    err = _error(api.post(ADM, json=zona(km_min=12, km_max=18), headers=h), 422, "DATOS_INVALIDOS")
    assert "Perímetro exterior" in err["mensaje"]
    assert contar(db, "zonas_envio") == 4


def test_put_que_cruza_otra_zona_es_422_y_la_conserva(api, db, h):
    z = api.get(ADM, headers=h).json()[0]  # 0–3
    _error(api.put(f"{ADM}/{z['id']}", json=zona(nombre=z["nombre"], km_min=0, km_max=4, precio=5000), headers=h),
           422, "DATOS_INVALIDOS")
    assert float(db.execute("SELECT km_max FROM zonas_envio WHERE id = %s", (z["id"],)).fetchone()["km_max"]) == 3


def test_reactivar_una_zona_que_se_cruza_es_422(api, db, h):
    db.execute("INSERT INTO zonas_envio (nombre, km_min, km_max, precio, activo) VALUES ('Vieja', 1, 4, 1000, FALSE)")
    vieja = next(z for z in api.get(ADM, headers=h).json() if z["nombre"] == "Vieja")
    _error(api.put(f"{ADM}/{vieja['id']}", json=zona(nombre="Vieja", km_min=1, km_max=4, precio=1000), headers=h),
           422, "DATOS_INVALIDOS")


def test_zona_inactiva_si_puede_cruzarse(api, h):
    r = api.post(ADM, json=zona(km_min=1, km_max=4, activo=False), headers=h)
    assert r.status_code == 201, r.text


def test_nombre_repetido_es_409(api, h):
    _error(api.post(ADM, json=zona(nombre="zona cercana"), headers=h), 409, "CONFLICTO")


def test_put_de_zona_inexistente_es_404(api, h):
    _error(api.put(f"{ADM}/9999", json=zona(), headers=h), 404, "NO_ENCONTRADO")


def test_la_base_tambien_rechaza_el_cruce_si_se_salta_la_validacion(db):
    import psycopg
    with pytest.raises(psycopg.errors.ExclusionViolation):
        db.execute("INSERT INTO zonas_envio (nombre, km_min, km_max, precio) VALUES ('X', 5, 8, 1)")


def test_el_pedido_usa_la_tarifa_nueva(api, h):
    z = api.get(ADM, headers=h).json()[2]  # 6–10 → 8 km
    api.put(f"{ADM}/{z['id']}", json=zona(nombre=z["nombre"], km_min=6, km_max=10, precio=12000), headers=h)
    c = _login(api)
    cuerpo = {"items": [{"producto_id": 1, "variante_id": 3, "cantidad": 1, "precio_unitario_esperado": 54900}],
              "tipo_entrega": "DOMICILIO", "direccion_envio": "Calle 106 # 18A–32", "telefono": "300 555 0198",
              "distancia_km": 8, "metodo_pago": "Nequi"}
    r = api.post(f"{PREFIJO_API}/pedidos", json=cuerpo, headers=c)
    assert r.status_code == 201, r.text
    assert float(r.json()["costo_envio"]) == 12000
