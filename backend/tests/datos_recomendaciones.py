"""Catálogo de prueba del asistente (HU-09): las 5 pizzas que se pueden pedir en datos_demo.sql.

Mismos precios, tamaños e ingredientes que el seed. `unidades_entregadas` es lo que suman los
pedidos ENTREGADO del seed (PS-1044, 1046, 1047 y 1048): los PENDIENTE y EN_PREPARACION no cuentan.
Navarra (no disponible) y Hawaiana (inactiva) no aparecen: el repositorio ya las filtra.
"""
import copy


def _tamanos(primer_id: int, base: int) -> list[dict]:
    return [
        {"id": primer_id, "nombre": "Personal", "diametro_cm": 25, "precio": f"{base - 10000}.00"},
        {"id": primer_id + 1, "nombre": "Mediana", "diametro_cm": 33, "precio": f"{base}.00"},
        {"id": primer_id + 2, "nombre": "Familiar", "diametro_cm": 40, "precio": f"{base + 16000}.00"},
    ]


CANDIDATOS = [
    {"producto_id": 6, "nombre": "Cuatro quesos", "imagen_url": "/img/pizza-6.jpg", "categoria": "Clásicas",
     "orden_categoria": 1, "unidades_entregadas": 2, "variantes": _tamanos(16, 41900),
     "ingredientes": ["Gorgonzola", "Mozzarella", "Parmesano", "Provolone"]},
    {"producto_id": 4, "nombre": "Margarita", "imagen_url": "/img/pizza-4.jpg", "categoria": "Clásicas",
     "orden_categoria": 1, "unidades_entregadas": 3, "variantes": _tamanos(10, 32900),
     "ingredientes": ["Albahaca", "Fior di latte", "Tomate San Marzano"]},
    {"producto_id": 1, "nombre": "Pamplona", "imagen_url": "/img/pizza-1.jpg", "categoria": "Especiales",
     "orden_categoria": 2, "unidades_entregadas": 3, "variantes": _tamanos(1, 38900),
     "ingredientes": ["Chorizo pamplonica", "Mozzarella", "Pimiento del piquillo", "Salsa de tomate"]},
    {"producto_id": 3, "nombre": "Vegetariana", "imagen_url": "/img/pizza-3.jpg", "categoria": "Vegetarianas",
     "orden_categoria": 3, "unidades_entregadas": 2, "variantes": _tamanos(7, 36900),
     "ingredientes": ["Aceitunas", "Cebolla morada", "Champiñones", "Mozzarella", "Pimentón"]},
    {"producto_id": 5, "nombre": "Diablo", "imagen_url": "/img/pizza-5.jpg", "categoria": "Picantes",
     "orden_categoria": 4, "unidades_entregadas": 1, "variantes": _tamanos(13, 40900),
     "ingredientes": ["Jalapeño", "Miel picante", "Mozzarella", "Salami picante"]},
]


def candidatos(sin_ventas: bool = False) -> list[dict]:
    """Copia nueva en cada prueba; con `sin_ventas` simula una tienda sin pedidos entregados."""
    datos = copy.deepcopy(CANDIDATOS)
    if sin_ventas:
        for c in datos:
            c["unidades_entregadas"] = 0
    return datos
