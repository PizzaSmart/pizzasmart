"""T4-28 · POST /envio/estimar con geocodificador simulado y PostgreSQL real (sin llamadas a internet)."""
import httpx
import pytest

from app.main import PREFIJO_API
from app.modules.envio import estimar as est
from scripts._sql import leer_sql
from tests.test_pedidos_bd import BD, URL, _conectar, _login, api, contar, db, esquema  # noqa: F401  (fixtures)

pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL no definida")
E = f"{PREFIJO_API}/envio/estimar"
LOCAL = (7.3756, -72.6479)  # el de ejemplo que siembra migracion_sprint4_envio.sql


class Falso:
    """Geocodificador de mentira: devuelve lo que se le configure y cuenta las llamadas."""

    def __init__(self, punto=None, error=None):
        self.punto, self.error, self.llamadas = punto, error, []

    def buscar(self, direccion, cerca_de):
        self.llamadas.append((direccion, cerca_de))
        if self.error:
            raise est.FalloGeocodificador(self.error)
        return self.punto


def al_norte(grados):
    return est.Punto(latitud=LOCAL[0] + grados, longitud=LOCAL[1], texto="Dirección de prueba, Pamplona")


@pytest.fixture(autouse=True)
def _limpio():
    est.limpiar_cache()
    yield
    est.limpiar_cache()


@pytest.fixture
def con_local(esquema):
    with _conectar(esquema, autocommit=True) as conn:
        conn.execute(leer_sql(BD / "migracion_sprint4_envio.sql"))


def usar(api, geo):
    api.app.dependency_overrides[est.get_geocodificador] = lambda: geo
    return geo


def pedir(api, direccion="Calle 10 # 5-20", **extra):
    return api.post(E, json={"direccion": direccion, **extra})


# ---------------------------------------------------------------- caso feliz
def test_devuelve_distancia_zona_y_costo_sin_sesion(api, con_local):
    usar(api, Falso(al_norte(0.01)))
    r = pedir(api)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["distancia_km"] == "1.4" or float(d["distancia_km"]) == 1.4
    assert d["zona"]["nombre"] == "Zona cercana" and float(d["costo_envio"]) == 5000
    assert d["direccion_encontrada"].startswith("Dirección de prueba")


def test_zona_intermedia_y_el_pedido_cobra_lo_mismo(api, con_local):
    usar(api, Falso(al_norte(0.04)))
    d = pedir(api).json()
    assert d["zona"]["nombre"] == "Zona intermedia" and float(d["costo_envio"]) == 7500
    cuerpo = {"items": [{"producto_id": 1, "variante_id": 3, "cantidad": 1, "precio_unitario_esperado": 54900}],
              "tipo_entrega": "DOMICILIO", "direccion_envio": "Calle 10 # 5-20", "telefono": "300 555 0198",
              "distancia_km": float(d["distancia_km"]), "metodo_pago": "Nequi"}
    p = api.post(f"{PREFIJO_API}/pedidos", json=cuerpo, headers=_login(api))
    assert p.status_code == 201, p.text
    assert float(p.json()["costo_envio"]) == float(d["costo_envio"])


def test_la_ciudad_se_agrega_a_la_consulta(api, con_local):
    geo = usar(api, Falso(al_norte(0.01)))
    pedir(api, ciudad="Pamplona")
    assert geo.llamadas[0][0] == "Calle 10 # 5-20, Pamplona, Norte de Santander, Colombia" and geo.llamadas[0][1] == pytest.approx(LOCAL)


# ---------------------------------------------------------------- errores
def test_fuera_de_cobertura_es_422_con_mensaje_claro(api, con_local):
    usar(api, Falso(al_norte(0.12)))
    r = pedir(api)
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "FUERA_DE_COBERTURA"
    assert "fuera de nuestra zona de cobertura" in r.json()["error"]["mensaje"] and "15" in r.json()["error"]["mensaje"]


def test_direccion_no_encontrada_es_422(api, con_local):
    usar(api, Falso(None))
    r = pedir(api, "Calle inexistente 999")
    assert r.status_code == 422 and r.json()["error"]["codigo"] == "DIRECCION_NO_ENCONTRADA"


def test_si_el_proveedor_falla_es_503_y_pide_el_mapa(api, con_local):
    usar(api, Falso(error="tiempo agotado"))
    r = pedir(api)
    err = r.json()["error"]
    assert r.status_code == 503 and err["codigo"] == "SERVICIO_NO_DISPONIBLE"
    assert err["detalles"] == [{"campo": "direccion", "mensaje": "usar_mapa"}]
    assert "tiempo agotado" not in r.text  # no se filtra el detalle interno


def test_sin_ubicacion_del_local_es_503(api, esquema):  # sin la migración de T4-25
    usar(api, Falso(al_norte(0.01)))
    assert pedir(api).status_code == 503


@pytest.mark.parametrize("cuerpo", [{}, {"direccion": "abc"}, {"direccion": "x" * 201}, {"direccion": "Calle 1 # 2", "extra": 1}])
def test_peticion_invalida_422(api, con_local, cuerpo):
    assert api.post(E, json=cuerpo).status_code == 422


# ---------------------------------------------------------------- caché
def test_direcciones_repetidas_usan_la_cache_aunque_cambien_tildes_y_mayusculas(api, con_local):
    geo = usar(api, Falso(al_norte(0.01)))
    for texto in ("Calle 10 # 5-20", "calle 10 # 5-20", "  CALLE   10 #5 - 20 "):
        assert pedir(api, texto).status_code == 200
    assert len(geo.llamadas) == 1
    assert pedir(api, "Carrera 3 # 4-5").status_code == 200 and len(geo.llamadas) == 2


def test_una_direccion_no_encontrada_tambien_se_recuerda(api, con_local):
    geo = usar(api, Falso(None))
    pedir(api, "Calle inexistente 999"); pedir(api, "Calle inexistente 999")
    assert len(geo.llamadas) == 1


def test_un_fallo_del_proveedor_no_se_guarda_en_la_cache(api, con_local):
    geo = usar(api, Falso(error="caído"))
    pedir(api); pedir(api)
    assert len(geo.llamadas) == 2


# ---------------------------------------------------------------- el cliente HTTP (transporte simulado)
def _cliente(manejador):
    return est.GeocodificadorNominatim(transporte=httpx.MockTransport(manejador))


def test_nominatim_arma_la_consulta_y_lee_la_respuesta():
    visto = {}

    def manejador(req: httpx.Request):
        visto["url"], visto["agente"] = req.url, req.headers["user-agent"]
        return httpx.Response(200, json=[{"lat": "7.38", "lon": "-72.64", "display_name": "Calle 10, Pamplona"}])

    p = _cliente(manejador).buscar("Calle 10 # 5-20, Pamplona", LOCAL)
    assert p.latitud == 7.38 and p.longitud == -72.64 and p.texto == "Calle 10, Pamplona"
    assert visto["url"].params["q"] == "Calle 10 # 5-20, Pamplona" and visto["url"].params["countrycodes"] == "co"
    assert visto["url"].params["bounded"] == "1" and visto["url"].params["addressdetails"] == "1"
    assert "PizzaSmart" in visto["agente"] and "key" not in str(visto["url"]).lower()


def test_nominatim_sin_resultados_es_none():
    assert _cliente(lambda r: httpx.Response(200, json=[])).buscar("x", LOCAL) is None


@pytest.mark.parametrize("manejador", [
    lambda r: httpx.Response(500),
    lambda r: httpx.Response(429, text="demasiadas"),
    lambda r: httpx.Response(200, text="no es json"),
    lambda r: httpx.Response(200, json=[{"sin": "coordenadas"}]),
    lambda r: (_ for _ in ()).throw(httpx.ConnectTimeout("tiempo agotado")),
])
def test_nominatim_con_fallos_lanza_fallo_geocodificador(manejador):
    with pytest.raises(est.FalloGeocodificador):
        _cliente(manejador).buscar("x", LOCAL)


def test_distancia_haversine():
    assert est.distancia_km(LOCAL, LOCAL) == 0
    assert est.distancia_km((0, 0), (0, 1)) == pytest.approx(111.19, abs=0.1)
    assert est.distancia_km((7.0, -72.0), (8.0, -72.0)) == pytest.approx(111.19, abs=0.1)
