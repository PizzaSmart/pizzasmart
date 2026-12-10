"""Reglas de negocio de la administración de productos y variantes (T3-09, T3-10, HU-06).

* Todo precio que paga el cliente (precio_base + precio_adicional de cada variante) es > 0.
* Un producto tiene al menos una variante; los nombres de variante no se repiten en un producto
  (sin distinguir mayúsculas) y tampoco los nombres de producto en el catálogo.
* Un producto o variante con pedidos no se elimina (el historial lo referencia): se desactiva.
* T3-10: toda escritura corre en UNA transacción con el producto bloqueado; las reglas se
  comprueban con lo leído después del bloqueo y, si algo falla, no se guarda nada.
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


def bloquear_o_404(repo, producto_id: int) -> dict:
    """Bloquea el producto (FOR UPDATE) y lo devuelve fresco; 404 si no existe."""
    fila = repo.bloquear(producto_id)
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


# ---------------------------------------------------------------------------------- T3-10
def resolver_ingredientes(repo, referencias: list) -> list[int]:
    """Ids finales de los ingredientes: valida los existentes y crea (o reutiliza) los nuevos.

    Se llama DENTRO de la transacción: si después falla algo, los ingredientes creados aquí
    también se deshacen.
    """
    ids = [r for r in referencias if isinstance(r, int)]
    faltan = sorted(set(ids) - repo.ingredientes_existentes(ids)) if ids else []
    if faltan:
        mensaje = f"No existen los ingredientes: {', '.join(map(str, faltan))}."
        raise DatosInvalidos(mensaje, [{"campo": "ingredientes", "mensaje": mensaje}])
    resultado: list[int] = []
    for r in referencias:
        iid = r if isinstance(r, int) else repo.obtener_o_crear_ingrediente(
            {"es_vegetariano": False, "calorias_aprox": None, **r})
        if iid not in resultado:  # «mozzarella» nuevo puede resolver al id 2 ya enviado
            resultado.append(iid)
    return resultado


def plan_variantes(actual: dict, precio_base: Decimal, variantes: list[dict]) -> tuple[list[dict], list[int]]:
    """Compara las variantes enviadas con las guardadas: (variantes finales, ids a borrar).

    422 si una variante no es de este producto, si se repite un nombre o si algún precio final
    queda en 0 o menos; 409 si se quiere quitar una variante que ya tiene pedidos.
    """
    guardadas = {v["id"]: v for v in actual["variantes"]}
    finales, errores = [], []
    for i, v in enumerate(variantes):
        if v.get("id") is not None and v["id"] not in guardadas:
            errores.append({"campo": f"variantes.{i}.id",
                            "mensaje": f"La variante {v['id']} no pertenece a este producto."})
        adicional = (Decimal(v["precio_adicional"]) if v.get("precio_adicional") is not None
                     else Decimal(v["precio"]) - Decimal(precio_base))
        finales.append({"id": v.get("id"), "nombre_variante": v["nombre"], "diametro_cm": v.get("diametro_cm"),
                        "precio_adicional": adicional, "activo": v.get("activo", True), "campo": f"variantes.{i}"})
    if errores:
        raise DatosInvalidos(errores[0]["mensaje"], errores)
    validar_variantes(precio_base, finales)

    quedan = {v["id"] for v in finales if v["id"]}
    borrar = [v for vid, v in guardadas.items() if vid not in quedan]
    con_pedidos = [v["nombre_variante"] for v in borrar if v.get("tiene_pedidos")]
    if con_pedidos:
        raise Conflicto(
            f"La variante «{con_pedidos[0]}» tiene pedidos registrados: no se puede quitar. "
            "Envíala con \"activo\": false para dejar de ofrecerla.",
            [{"campo": "variantes", "mensaje": f"Con pedidos: {', '.join(con_pedidos)}."}],
        )
    return finales, [v["id"] for v in borrar]


def guardar_completo(repo, producto_id: int, datos: dict) -> None:
    """PUT /admin/productos/{id}: producto + variantes + ingredientes, todo o nada (T3-10).

    `datos` viene de ProductoGuardado.model_dump(exclude_unset=True).
    """
    def operacion():
        actual = bloquear_o_404(repo, producto_id)
        validar_referencias(repo, datos["categoria_id"], None)
        validar_nombre_libre(repo, datos["nombre"], excluir_id=producto_id)
        precio_base = Decimal(datos.get("precio_base", actual["precio_base"]))
        finales, borrar = plan_variantes(actual, precio_base, datos["variantes"])
        ingredientes = resolver_ingredientes(repo, datos["ingredientes"])

        cambios = {k: v for k, v in datos.items() if k not in ("variantes", "ingredientes")}
        repo.actualizar(producto_id, cambios, ingredientes)
        repo.reemplazar_variantes(producto_id, finales, borrar)

    repo.transaccion(operacion)
