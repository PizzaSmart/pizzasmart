"""T4-28 (ajuste) · solo se entrega en Pamplona: la dirección debe existir, ser concreta y estar en la ciudad.
También la pantalla «Local» del administrador (GET/PUT /admin/envio/local y búsqueda). Sin internet: geocodificador simulado."""
import httpx
import pytest

from app.main import PREFIJO_API
from app.modules.envio import ciudad, estimar as est
from tests.test_envio_estimar_bd import Falso, LOCAL, _cliente, al_norte, con_local, pedir, usar  # noqa: F401
from tests.test_pedidos_bd import _login, api, contar, db, esquema  # noqa: F401  (fixtures)

L = f"{PREFIJO_API}/admin/envio/local"


@pytest.fixture(autouse=True)
def _limpio():
    est.limpiar_cache()
    yield
    est.limpiar_cache()


def punto(dlat=0.01, **extra):
    return est.Punto(latitud=LOCAL[0] + dlat, longitud=LOCAL[1], texto="Calle 6 # 5-23, Pamplona", **extra)


# ------------------------------------------------------------ otra ciudad / dirección vaga
def test_la_busqueda_siempre_incluye_pamplona(api, con_local):
    geo = usar(api, Falso(punto()))
    pedir(api, "Calle 6 # 5-23")
    assert geo.llamadas[0][0] == "Calle 6 # 5-23, Pamplona, Norte de Santander, Colombia"


def test_otra_ciudad_en_el_campo_ciudad_se_rechaza_sin_buscar(api, con_local):
    geo = usar(api, Falso(punto()))
    r = pedir(api, "Carrera 7 # 72-41", ciudad="Bogotá")
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "FUERA_DE_CIUDAD"
    assert geo.llamadas == []


def test_resultado_que_el_buscador_ubica_en_otro_municipio(api, con_local):
    usar(api, Falso(punto(municipio="Cúcuta", departamento="Norte de Santander", tipo="road")))
    r = pedir(api)
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "FUERA_DE_CIUDAD"
    assert "Pamplona" in r.json()["error"]["mensaje"]


def test_resultado_en_otro_departamento(api, con_local):
    usar(api, Falso(punto(municipio="Pamplona", departamento="Cundinamarca", tipo="road")))
    assert pedir(api).json()["error"]["codigo"] == "FUERA_DE_CIUDAD"


def test_resultado_fuera_de_la_caja_de_pamplona(api, con_local):
    usar(api, Falso(est.Punto(latitud=4.711, longitud=-74.072, texto="Bogotá")))  # sin municipio: decide la caja
    assert pedir(api).json()["error"]["codigo"] == "FUERA_DE_CIUDAD"


def test_pamplona_correcta_pasa(api, con_local):
    usar(api, Falso(punto(municipio="Pamplona", departamento="Norte de Santander", tipo="road")))
    r = pedir(api)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["origen"] == "direccion" and d["latitud"] == pytest.approx(LOCAL[0] + 0.01)


@pytest.mark.parametrize("tipo", ["city", "town", "state", "county", "municipality", "village"])
def test_si_solo_encuentra_la_ciudad_entera_es_muy_general(api, con_local, tipo):
    usar(api, Falso(punto(tipo=tipo)))
    r = pedir(api, "Pamplona")
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "DIRECCION_NO_ENCONTRADA"
    assert "general" in r.json()["error"]["mensaje"]


@pytest.mark.parametrize("tipo", ["road", "building", "house", "suburb", "neighbourhood", "residential"])
def test_calle_barrio_o_casa_si_sirven(api, con_local, tipo):
    usar(api, Falso(punto(tipo=tipo)))
    assert pedir(api).status_code == 200


# ------------------------------------------------------------ punto marcado en el mapa
def test_pin_dentro_de_pamplona_no_geocodifica_y_calcula(api, con_local):
    geo = usar(api, Falso(None))
    r = pedir(api, "Mi casa, vereda La Y", latitud=LOCAL[0] + 0.02, longitud=LOCAL[1])
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["origen"] == "mapa" and d["direccion_encontrada"] == "Mi casa, vereda La Y"
    assert float(d["distancia_km"]) == pytest.approx(2.9, abs=0.1) and d["zona"]["nombre"] == "Zona cercana"
    assert geo.llamadas == []


def test_pin_en_otra_ciudad_se_rechaza(api, con_local):
    r = pedir(api, "Mi casa", latitud=4.711, longitud=-74.072)
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "FUERA_DE_CIUDAD"


def test_pin_lejano_dentro_de_pamplona_pero_sin_cobertura(api, con_local):
    r = pedir(api, "Mi finca", latitud=LOCAL[0] + 0.12, longitud=LOCAL[1])
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "FUERA_DE_COBERTURA"


@pytest.mark.parametrize("extra", [{"latitud": 7.4}, {"longitud": -72.6}, {"latitud": 99, "longitud": -72.6}])
def test_pin_incompleto_o_invalido_es_422(api, con_local, extra):
    assert pedir(api, "Mi casa", **extra).status_code == 422


# ------------------------------------------------------------ pantalla «Local» (ADMIN)
@pytest.fixture
def adm(api):
    return _login(api, "admin@pizzasmart.co", "Admin123*")


def test_el_local_solo_lo_ve_y_cambia_el_admin(api, con_local):
    for metodo, ruta in (("GET", L), ("PUT", L), ("POST", L + "/buscar")):
        assert api.request(metodo, ruta, json={}).status_code == 401
        h = _login(api)  # cliente
        assert api.request(metodo, ruta, json={}, headers=h).status_code == 403


def test_ver_y_guardar_el_local(api, con_local, adm):
    r = api.get(L, headers=adm)
    assert r.status_code == 200 and r.json()["direccion"]
    nuevo = {"nombre": "PizzaSmart Centro", "direccion": "Calle 6 # 5-23", "latitud": 7.3761, "longitud": -72.6483}
    assert api.put(L, json=nuevo, headers=adm).status_code == 200
    assert api.get(L, headers=adm).json() == nuevo


def test_guardar_el_local_fuera_de_pamplona_es_422_y_no_cambia(api, con_local, adm):
    antes = api.get(L, headers=adm).json()
    r = api.put(L, json={"nombre": "X", "direccion": "Carrera 7 # 72-41", "latitud": 4.711, "longitud": -74.072}, headers=adm)
    assert r.status_code == 422 and r.json()["error"]["detalles"][0]["campo"] == "latitud"
    assert api.get(L, headers=adm).json() == antes


@pytest.mark.parametrize("cuerpo", [{"nombre": "", "direccion": "Calle 6 # 5-23", "latitud": 7.37, "longitud": -72.64},
                                    {"nombre": "X", "direccion": "ab", "latitud": 7.37, "longitud": -72.64},
                                    {"nombre": "X", "direccion": "Calle 6 # 5-23", "latitud": 7.37}])
def test_guardar_local_con_datos_invalidos(api, con_local, adm, cuerpo):
    assert api.put(L, json=cuerpo, headers=adm).status_code == 422


def test_el_local_nuevo_es_el_origen_de_las_distancias(api, con_local, adm):
    usar(api, Falso(punto(0.01)))
    d1 = pedir(api).json()["distancia_km"]
    api.put(L, json={"nombre": "Sucursal", "direccion": "Calle 6 # 5-23", "latitud": LOCAL[0] - 0.05, "longitud": LOCAL[1]}, headers=adm)
    est.limpiar_cache()
    assert float(pedir(api).json()["distancia_km"]) > float(d1) + 5


def test_buscar_la_direccion_del_local_devuelve_el_punto(api, con_local, adm):
    geo = usar(api, Falso(punto(0.002, municipio="Pamplona", departamento="Norte de Santander", tipo="building")))
    r = api.post(L + "/buscar", json={"direccion": "Calle 6 # 5-23"}, headers=adm)
    assert r.status_code == 200 and r.json()["latitud"] == pytest.approx(LOCAL[0] + 0.002)
    assert "Pamplona" in geo.llamadas[0][0]


def test_buscar_en_otra_ciudad_se_rechaza(api, con_local, adm):
    usar(api, Falso(punto(municipio="Bogotá", tipo="road")))
    assert api.post(L + "/buscar", json={"direccion": "Carrera 7 # 72-41"}, headers=adm).status_code == 422


def test_buscar_sin_proveedor_es_503(api, con_local, adm):
    usar(api, Falso(error="caído"))
    assert api.post(L + "/buscar", json={"direccion": "Calle 6 # 5-23"}, headers=adm).status_code == 503
