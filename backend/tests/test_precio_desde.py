"""T2-18: el listado de productos trae el precio «desde» y la disponibilidad."""
from decimal import Decimal

from fastapi.testclient import TestClient

from app.main import PREFIJO_API, crear_app
from app.modules.catalogo.repositorio import get_repositorio

PRODUCTOS = [
    # el repositorio real calcula precio_desde = precio base + la variante activa más barata
    {"id": 1, "nombre": "Pamplona", "descripcion": "x", "precio_base": Decimal("38900"), "imagen_url": None,
     "categoria_id": 2, "categoria_nombre": "Especiales", "disponible": True, "precio_desde": Decimal("28900")},
    {"id": 2, "nombre": "Navarra", "descripcion": "x", "precio_base": Decimal("42900"), "imagen_url": None,
     "categoria_id": 2, "categoria_nombre": "Especiales", "disponible": False, "precio_desde": Decimal("32900")},
    # sin variantes activas el SQL devuelve el precio base; y si ni siquiera viene, el router lo completa
    {"id": 3, "nombre": "Sin variantes", "descripcion": None, "precio_base": Decimal("30000"), "imagen_url": None,
     "categoria_id": 1},
]


class Repo:
    def listar_productos(self, categoria_id=None):
        return PRODUCTOS

    def categoria_activa(self, categoria_id):
        return True


def cliente():
    app = crear_app()
    app.dependency_overrides[get_repositorio] = lambda: Repo()
    return TestClient(app)


def test_listado_trae_precio_desde_y_disponibilidad():
    datos = cliente().get(f"{PREFIJO_API}/productos").json()
    assert datos[0]["precio_desde"] == 28900.0 and datos[0]["precio_base"] == 38900.0
    assert datos[0]["categoria_nombre"] == "Especiales"
    assert datos[1]["disponible"] is False


def test_si_no_hay_precio_desde_se_usa_el_precio_base():
    datos = cliente().get(f"{PREFIJO_API}/productos").json()
    assert datos[2]["precio_desde"] == 30000.0
    assert datos[2]["disponible"] is True


def test_listado_por_categoria_tambien_trae_precio_desde():
    datos = cliente().get(f"{PREFIJO_API}/categorias/2/productos").json()
    assert all("precio_desde" in p for p in datos)
