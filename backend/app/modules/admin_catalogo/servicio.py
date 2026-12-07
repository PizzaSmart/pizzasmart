"""Reglas de negocio de la administración de productos y variantes (T3-09, HU-06).

* Todo precio que paga el cliente (precio_base + precio_adicional de cada variante) es > 0.
* Un producto tiene al menos una variante; los nombres de variante no se repiten en un producto
  (sin distinguir mayúsculas) y tampoco los nombres de producto en el catálogo.
* Un producto o variante con pedidos no se elimina (el historial lo referencia): se desactiva.
"""
from decimal import Decimal

from app.core.errores import Conflicto, DatosInvalidos, NoEncontrado


def armar_producto(fila: dict) -> dict:
    """Fila del repositorio → ProductoAdmin (calcula precio_total y precio_desde)."""
    base = Decimal(fila["precio_base"])
    variantes = [
        {
            "id": v["id"],
            "nombre": v["nombre_variante"],
            "diametro_cm": v.get("diametro_cm"),
            "precio_adicional": Decimal(v["precio_adicional"]),
            "precio_total": base + Decimal(v["precio_adicional"]),
            "activo": v["activo"],
            "tiene_pedidos": bool(v.get("tiene_pedidos")),
        }
        for v in fila["variantes"]
    ]
    return {
        "id": fila["id"],
        "nombre": fila["nombre"],
        "descripcion": fila["descripcion"],
        "precio_base": base,
        "imagen_url": fila["imagen_url"],
        "activo": fila["activo"],
        "disponible": fila["disponible"],
        "precio_desde": min((v["precio_total"] for v in variantes if v["activo"]), default=base),
        "tiene_pedidos": bool(fila.get("tiene_pedidos")),
        "categoria": {"id": fila["categoria_id"], "nombre": fila["categoria_nombre"]},
        "variantes": variantes,
        "ingredientes": [
            {k: i[k] for k in ("id", "nombre", "es_vegetariano", "calorias_aprox")} for i in fila["ingredientes"]
        ],
    }


def obtener_o_404(repo, producto_id: int) -> dict:
    fila = repo.obtener(producto_id)
    if fila is None:
        raise NoEncontrado("El producto no existe.")
    return fila


def variante_o_404(producto: dict, variante_id: int) -> dict:
    variante = next((v for v in producto["variantes"] if v["id"] == variante_id), None)
    if variante is None:
        raise NoEncontrado("La variante no existe en este producto.")
    return variante


# ---------------------------------------------------------------------------------- validaciones
def validar_referencias(repo, categoria_id: int | None, ingredientes: list[int] | None) -> None:
    errores = []
    if categoria_id is not None and not repo.categoria_existe(categoria_id):
        errores.append({"campo": "categoria_id", "mensaje": "La categoría no existe."})
    if ingredientes:
        faltan = sorted(set(ingredientes) - repo.ingredientes_existentes(ingredientes))
        if faltan:
            errores.append({"campo": "ingredientes",
                            "mensaje": f"No existen los ingredientes: {', '.join(map(str, faltan))}."})
    if errores:
        raise DatosInvalidos(errores[0]["mensaje"], errores)


def validar_nombre_libre(repo, nombre: str, excluir_id: int | None = None) -> None:
    if repo.nombre_en_uso(nombre, excluir_id):
        raise Conflicto(f"Ya existe un producto llamado «{nombre}».")


def validar_variantes(precio_base: Decimal, variantes: list[dict]) -> None:
    """Nombres únicos (sin mayúsculas) y precio final > 0 en todas las variantes.

    Cada variante es {"nombre_variante", "precio_adicional", ...}; `campo` indica dónde marcar el error.
    """
    errores, vistos = [], set()
    for i, v in enumerate(variantes):
        campo = v.get("campo", f"variantes.{i}")
        clave = v["nombre_variante"].lower()
        if clave in vistos:
            errores.append({"campo": f"{campo}.nombre", "mensaje": f"La variante «{v['nombre_variante']}» está repetida."})
        vistos.add(clave)
        total = Decimal(precio_base) + Decimal(v["precio_adicional"])
        if total <= 0:
            errores.append({
                "campo": f"{campo}.precio_adicional",
                "mensaje": f"El precio de la variante «{v['nombre_variante']}» debe ser mayor que cero "
                           f"(precio base {Decimal(precio_base):.0f} + adicional {Decimal(v['precio_adicional']):.0f}).",
            })
    if errores:
        raise DatosInvalidos(errores[0]["mensaje"], errores)


def variantes_actuales(producto: dict) -> list[dict]:
    return [
        {"nombre_variante": v["nombre_variante"], "precio_adicional": v["precio_adicional"], "id": v["id"],
         "campo": f"variantes[{v['id']}]"}
        for v in producto["variantes"]
    ]


def variante_a_columnas(datos: dict) -> dict:
    """Nombres de la API → columnas de variantes_producto."""
    columnas = dict(datos)
    if "nombre" in columnas:
        columnas["nombre_variante"] = columnas.pop("nombre")
    return columnas
