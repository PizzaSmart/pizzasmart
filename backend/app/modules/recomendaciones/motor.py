"""Motor de recomendaciones de PizzaSmart (T3-13, T3-14 · HU-09).

Es Python puro: no consulta la base de datos ni ningún servicio de IA externo. Recibe las
preferencias del cliente y las pizzas candidatas (ya filtradas por el repositorio: activas,
disponibles, de categoría activa y con al menos un tamaño activo) y devuelve como máximo tres
sugerencias con precio real y motivo. Así se puede probar sin PostgreSQL y sin red.

Reglas (documentos de diseño T3-01 y T3-02):
  * «Sí quiero» (gustos): la pizza debe llevar al menos uno. Palabras como «queso», «vegetales»,
    «picante» o «carne» agrupan varios ingredientes; cualquier otra palabra se busca en el nombre
    del ingrediente sin importar tildes, mayúsculas ni plural («champiñón» = «Champiñones»).
  * «No quiero»: se descarta toda pizza que lleve alguno.
  * Personas: Personal (25 cm) = 1, Mediana (33 cm) = 2 y Familiar (40 cm) = 4 personas. Para cada
    pizza se elige la combinación de tamaños más barata que alcance para todos (máximo 10 unidades
    por tamaño, el límite del carrito). Más de 50 personas se atiende por teléfono.
  * Presupuesto: total de las pizzas (el domicilio se cobra aparte). Debe ser mayor que cero.
  * Orden: primero las que cumplen más gustos, luego las más entregadas (solo pedidos ENTREGADO)
    y, a igualdad, la de menor precio (regla de desempate del diseño T3-02).
"""
from __future__ import annotations

import itertools
import unicodedata
from dataclasses import dataclass, field
from decimal import Decimal

MAX_RECOMENDACIONES = 3
MAX_PERSONAS = 50
MAX_UNIDADES_POR_TAMANO = 10  # mismo límite que el carrito y detalle_pedido.cantidad
TELEFONO_GRUPOS = "+57 601 555 0198"

# Respuestas rápidas del diseño que significan «sin filtro».
SIN_PREFERENCIA = {"sin preferencia", "ninguno", "ninguna", "nada", "cualquiera", "ningun"}
# Palabras sueltas que no describen un ingrediente.
PALABRAS_VACIAS = {"de", "del", "la", "el", "los", "las", "y", "con", "sin", "al", "a", "en", "un", "una"}

# Palabras que agrupan varios ingredientes (respuestas rápidas del asistente).
GRUPOS = {
    "queso": ["queso", "mozzarella", "parmesano", "gorgonzola", "provolone", "fior di latte"],
    "vegetales": ["champinon", "pimenton", "pimiento", "cebolla", "aceituna", "esparrago",
                  "rucula", "espinaca", "berenjena", "calabacin", "maiz"],
    "picante": ["picante", "jalapeno", "aji", "chile", "pepperoni"],
    "carne": ["chorizo", "jamon", "salami", "pollo", "tocineta", "carne", "pepperoni"],
}
SINONIMOS = {"quesos": "queso", "vegetal": "vegetales", "verduras": "vegetales", "verdura": "vegetales",
             "picantes": "picante", "carnes": "carne"}

# Mensajes del diseño T3-01 / T3-02.
MSG_SIN_COINCIDENCIAS = "No encontré pizzas con esas preferencias. ¿Quieres ajustar tus respuestas?"
MSG_PRESUPUESTO = ("Con esas preferencias, la opción más económica para {n} cuesta {precio}, "
                   "por encima de tu presupuesto de {presupuesto}. ¿Quieres ajustar tus respuestas?")
MSG_GRUPO_GRANDE = ("Para grupos de más de 50 personas escríbenos al " + TELEFONO_GRUPOS
                    + " y armamos tu pedido.")
MSG_SIN_VENTAS = ("Aún no hay pedidos entregados, así que son destacados de la casa; "
                  "no afirmamos cuáles son las más populares.")

ETIQUETA_MAS_ENTREGADA = "Más entregada"
ETIQUETA_DISPONIBLE = "Disponible"
ETIQUETA_DESTACADO = "Destacado de la casa"


# ----------------------------------------------------------------------------------------
# Utilidades de texto y dinero
# ----------------------------------------------------------------------------------------
def normalizar(texto: str) -> str:
    """Minúsculas, sin tildes ni espacios sobrantes: «Champiñones » → «champinones»."""
    sin_tildes = unicodedata.normalize("NFKD", texto or "").encode("ascii", "ignore").decode()
    return " ".join(sin_tildes.lower().split())


def _singular(palabra: str) -> str:
    if len(palabra) > 4 and palabra.endswith("es"):
        return palabra[:-2]
    if len(palabra) > 3 and palabra.endswith("s"):
        return palabra[:-1]
    return palabra


def pesos(valor: Decimal | int | float) -> str:
    """Formato colombiano: 60000 → «$ 60.000»."""
    return "$ " + f"{int(Decimal(valor).quantize(Decimal('1'))):,}".replace(",", ".")


def limpiar_terminos(terminos: list[str] | None) -> list[str]:
    """Normaliza, quita vacíos, repetidos y respuestas tipo «Ninguno»."""
    vistos: list[str] = []
    for t in terminos or []:
        n = normalizar(t)
        n = SINONIMOS.get(n, n)
        if n and n not in SIN_PREFERENCIA and n not in PALABRAS_VACIAS and n not in vistos:
            vistos.append(n)
    return vistos


def _singular_frase(texto: str) -> str:
    return " ".join(_singular(p) for p in texto.split())


def ingrediente_coincide(termino: str, ingrediente: str) -> bool:
    """¿El término del cliente (ya normalizado) describe este ingrediente?

    Se compara sin tildes ni plural. Términos de menos de 3 letras solo valen como palabra completa,
    para que «a» o «de» no coincidan con todo.
    """
    nombre = normalizar(ingrediente)
    nombre_s = _singular_frase(nombre)
    for clave in GRUPOS.get(termino, [termino]):
        clave_s = _singular_frase(clave)
        if len(clave) < 3:
            if clave in nombre.split() or clave_s in nombre_s.split():
                return True
        elif clave in nombre or clave_s in nombre_s:
            return True
    return False


def coincidencias(terminos: list[str], ingredientes: list[str]) -> list[str]:
    """Términos del cliente que la pizza cumple (en el orden en que los dijo)."""
    return [t for t in terminos if any(ingrediente_coincide(t, i) for i in ingredientes)]


def terminos_desconocidos(terminos: list[str], candidatos: list[dict]) -> list[str]:
    """Términos que no describen ningún ingrediente de la carta (para «No entendí tu respuesta»)."""
    todos = {i for c in candidatos for i in c["ingredientes"]}
    return [t for t in terminos if not any(ingrediente_coincide(t, i) for i in todos)]


# ----------------------------------------------------------------------------------------
# Tamaños según personas
# ----------------------------------------------------------------------------------------
def porciones(variante: dict) -> int:
    """Personas que come cada tamaño: hasta 28 cm = 1, hasta 36 cm = 2, más = 4."""
    diametro = variante.get("diametro_cm")
    if diametro:
        return 1 if diametro <= 28 else 2 if diametro <= 36 else 4
    nombre = normalizar(variante.get("nombre", ""))
    if "personal" in nombre or "pequen" in nombre:
        return 1
    if "familiar" in nombre or "grande" in nombre:
        return 4
    return 2


@dataclass
class Plan:
    """Combinación de tamaños de UNA pizza que alcanza para todas las personas."""

    lineas: list[dict] = field(default_factory=list)  # {variante_id, nombre, cantidad, precio_unitario, subtotal}
    total: Decimal = Decimal("0")
    unidades: int = 0

    @property
    def descripcion(self) -> str:
        """«Mediana» o «2 Familiar + 1 Mediana»."""
        if len(self.lineas) == 1 and self.lineas[0]["cantidad"] == 1:
            return self.lineas[0]["nombre"]
        return " + ".join(f'{l["cantidad"]} {l["nombre"]}' for l in self.lineas)


def plan_para_personas(variantes: list[dict], personas: int) -> Plan | None:
    """La combinación más barata de tamaños para `personas` (desempate: menos unidades).

    Se prueban todas las cantidades de 0 a 10 por tamaño (con 3 tamaños son 1.331 combinaciones,
    nada para el servidor). Devuelve None si ni con 10 de cada tamaño alcanza.
    """
    activas = sorted(variantes, key=lambda v: (porciones(v), Decimal(v["precio"]), v["id"]), reverse=True)
    mejor: Plan | None = None
    mejor_clave = None
    for cantidades in itertools.product(range(MAX_UNIDADES_POR_TAMANO + 1), repeat=len(activas)):
        capacidad = sum(c * porciones(v) for c, v in zip(cantidades, activas))
        if capacidad < personas:
            continue
        total = sum((c * Decimal(v["precio"]) for c, v in zip(cantidades, activas)), Decimal("0"))
        unidades = sum(cantidades)
        clave = (total, unidades)
        if mejor_clave is None or clave < mejor_clave:
            mejor_clave = clave
            mejor = Plan(
                lineas=[
                    {"variante_id": v["id"], "nombre": v["nombre"], "cantidad": c,
                     "precio_unitario": Decimal(v["precio"]), "subtotal": c * Decimal(v["precio"])}
                    for c, v in zip(cantidades, activas) if c
                ],
                total=total,
                unidades=unidades,
            )
    return mejor


# ----------------------------------------------------------------------------------------
# Etiquetas por ventas entregadas (T3-14)
# ----------------------------------------------------------------------------------------
def hay_ventas(candidatos: list[dict]) -> bool:
    return any(c.get("unidades_entregadas", 0) > 0 for c in candidatos)


def etiqueta(candidato: dict, con_ventas: bool) -> str:
    if not con_ventas:
        return ETIQUETA_DESTACADO
    return ETIQUETA_MAS_ENTREGADA if candidato.get("unidades_entregadas", 0) > 0 else ETIQUETA_DISPONIBLE


# ----------------------------------------------------------------------------------------
# Recomendación (T3-13) con alternativas cuando no hay coincidencias (T3-14)
# ----------------------------------------------------------------------------------------
def _personas_txt(n: int) -> str:
    return "1 persona" if n == 1 else f"{n} personas"


def _lista(palabras: list[str]) -> str:
    return palabras[0] if len(palabras) == 1 else ", ".join(palabras[:-1]) + " y " + palabras[-1]


def _motivo(c: dict, cumple: list[str], excluye: list[str], plan: Plan, personas: int,
            presupuesto: Decimal, con_ventas: bool) -> str:
    partes = []
    if cumple:
        partes.append(f"Lleva {_lista(cumple)}")
    if excluye:
        partes.append(f"no lleva {_lista(excluye)}")
    verbo = "alcanza" if plan.unidades == 1 else "alcanzan"
    partes.append(f"{plan.descripcion} {verbo} para {_personas_txt(personas)}")
    partes.append(f"cuesta {pesos(plan.total)}, dentro de tu presupuesto de {pesos(presupuesto)}")
    unidades = c.get("unidades_entregadas", 0)
    if con_ventas and unidades:
        partes.append(f"{unidades} {'unidad entregada' if unidades == 1 else 'unidades entregadas'}")
    texto = "; ".join(partes) + "."
    return texto[0].upper() + texto[1:]


def _tarjeta(c: dict, plan: Plan, motivo: str, con_ventas: bool) -> dict:
    return {
        "producto_id": c["producto_id"],
        "nombre": c["nombre"],
        "imagen_url": c.get("imagen_url"),
        "categoria": c.get("categoria"),
        "titulo": f'{c["nombre"]} · {plan.descripcion}',
        "etiqueta": etiqueta(c, con_ventas),
        "unidades_entregadas": c.get("unidades_entregadas", 0),
        "lineas": plan.lineas,
        "total": plan.total,
        "motivo": motivo,
    }


def _orden(item: tuple) -> tuple:
    c, plan, cumple = item
    return (-len(cumple), -c.get("unidades_entregadas", 0), plan.total, normalizar(c["nombre"]), c["producto_id"])


def recomendar(candidatos: list[dict], gustos: list[str] | None, evitar: list[str] | None,
               presupuesto: Decimal, personas: int) -> dict:
    """Devuelve la respuesta del asistente.

    `tipo` puede ser:
      * RECOMENDACIONES: 1 a 3 tarjetas con precio real y motivo (criterio 1 de la HU-09).
      * SIN_COINCIDENCIAS: ninguna pizza cumple los gustos/exclusiones (criterio 2).
      * PRESUPUESTO_INSUFICIENTE: hay pizzas con esos gustos pero ninguna cabe en el presupuesto;
        el mensaje dice cuánto cuesta la opción más económica.
      * GRUPO_GRANDE: más de 50 personas; se atiende por teléfono.
    En los casos sin coincidencias se agregan `alternativas` (T3-14): opciones reales que sí se
    pueden pedir aflojando un filtro, para que el cliente no quede sin salida.
    """
    presupuesto = Decimal(presupuesto)
    gustos_n = limpiar_terminos(gustos)
    evitar_n = limpiar_terminos(evitar)
    con_ventas = hay_ventas(candidatos)
    base = {
        "gustos": gustos_n,
        "evitar": evitar_n,
        "presupuesto": presupuesto,
        "personas": personas,
        "no_reconocidos": terminos_desconocidos(gustos_n + evitar_n, candidatos),
        "recomendaciones": [],
        "alternativas": [],
        "aviso": None if con_ventas else MSG_SIN_VENTAS,
    }

    if personas > MAX_PERSONAS:
        return {**base, "tipo": "GRUPO_GRANDE", "mensaje": MSG_GRUPO_GRANDE, "aviso": None}

    # 1) Filtro por ingredientes: lo que el cliente NO quiere nunca se ofrece.
    sin_excluidos = [c for c in candidatos if not coincidencias(evitar_n, c["ingredientes"])]
    por_gusto = []
    for c in sin_excluidos:
        cumple = coincidencias(gustos_n, c["ingredientes"])
        if gustos_n and not cumple:
            continue
        plan = plan_para_personas(c["variantes"], personas)
        if plan is not None:
            por_gusto.append((c, plan, cumple))

    def tarjetas(items):
        # Lo evitado se menciona tal cual: por construcción ninguna de estas pizzas lo lleva.
        return [_tarjeta(c, plan, _motivo(c, cumple, evitar_n, plan, personas, presupuesto, con_ventas),
                         con_ventas)
                for c, plan, cumple in items]

    # 2) Presupuesto.
    dentro = sorted([x for x in por_gusto if x[1].total <= presupuesto], key=_orden)
    if dentro:
        elegidas = dentro[:MAX_RECOMENDACIONES]
        return {**base, "tipo": "RECOMENDACIONES", "mensaje": _mensaje_ok(elegidas, gustos_n, evitar_n),
                "recomendaciones": tarjetas(elegidas)}

    if por_gusto:
        # Hay pizzas con esos gustos, pero ninguna cabe: se informa la más económica (diseño T3-01).
        mas_barata = min(por_gusto, key=lambda x: (x[1].total, -len(x[2]), x[0]["producto_id"]))
        mensaje = MSG_PRESUPUESTO.format(n=_personas_txt(personas), precio=pesos(mas_barata[1].total),
                                         presupuesto=pesos(presupuesto))
        alternativa = _tarjeta(mas_barata[0], mas_barata[1],
                               f"Es la opción más económica con tus gustos para {_personas_txt(personas)}: "
                               f"{mas_barata[1].descripcion} por {pesos(mas_barata[1].total)}.", con_ventas)
        return {**base, "tipo": "PRESUPUESTO_INSUFICIENTE", "mensaje": mensaje, "alternativas": [alternativa]}

    # 3) Ninguna pizza con esos gustos: alternativas que respetan lo que NO quiere y el presupuesto,
    #    priorizando las más entregadas (T3-14).
    alternativas = []
    for c in sin_excluidos:
        plan = plan_para_personas(c["variantes"], personas)
        if plan is not None and plan.total <= presupuesto:
            alternativas.append((c, plan, []))
    alternativas.sort(key=_orden)
    tarjetas_alt = [
        _tarjeta(c, plan, _motivo_alternativa(c, plan, personas, evitar_n, con_ventas), con_ventas)
        for c, plan, _ in alternativas[:MAX_RECOMENDACIONES]
    ]
    return {**base, "tipo": "SIN_COINCIDENCIAS", "mensaje": MSG_SIN_COINCIDENCIAS, "alternativas": tarjetas_alt}


def _motivo_alternativa(c: dict, plan: Plan, personas: int, evitar: list[str], con_ventas: bool) -> str:
    partes = ["No lleva lo que pediste, pero cabe en tu presupuesto"]
    if evitar:
        partes.append(f"no lleva {_lista(evitar)}")
    partes.append(f"{plan.descripcion} para {_personas_txt(personas)} por {pesos(plan.total)}")
    unidades = c.get("unidades_entregadas", 0)
    if con_ventas and unidades:
        partes.append(f"{unidades} {'unidad entregada' if unidades == 1 else 'unidades entregadas'}")
    return "; ".join(partes) + "."


def _mensaje_ok(elegidas: list[tuple], gustos: list[str], evitar: list[str]) -> str:
    una = len(elegidas) == 1
    filtros = []
    if gustos:
        filtros.append(f"{'lleva' if una else 'llevan'} {_lista(gustos)}")
    if evitar:
        filtros.append(f"no {'lleva' if una else 'llevan'} {_lista(evitar)}")
    if filtros:
        inicio = f"{'Esta opción' if una else 'Estas opciones'} {' y '.join(filtros)}"
    else:
        inicio = f"Te sugiero {'esta opción' if una else 'estas opciones'}"
    detalle = [f'{c["nombre"]} ({pesos(plan.total)}, {plan.descripcion.lower()})' for c, plan, _ in elegidas]
    return f"{inicio}: {_lista(detalle)}."


# ----------------------------------------------------------------------------------------
# Más vendidas / destacados (T3-14)
# ----------------------------------------------------------------------------------------
def mas_vendidas(candidatos: list[dict], limite: int = MAX_RECOMENDACIONES) -> dict:
    """Ranking por unidades de pedidos ENTREGADO; empate → menor precio (diseño T3-02).

    `unidades_entregadas` ya viene contada por el repositorio solo con pedidos ENTREGADO, así que
    los PENDIENTE y EN_PREPARACION no suman. Si no hay ninguna venta entregada se devuelven
    destacados de la casa (orden de la carta y precio) sin afirmar popularidad.
    """
    def precio_desde(c):
        return min((Decimal(v["precio"]) for v in c["variantes"]), default=Decimal("0"))

    con_ventas = hay_ventas(candidatos)
    if con_ventas:
        vendidas = [c for c in candidatos if c.get("unidades_entregadas", 0) > 0]
        vendidas.sort(key=lambda c: (-c["unidades_entregadas"], precio_desde(c), normalizar(c["nombre"])))
        tipo, aviso = "MAS_VENDIDAS", None
        mensaje = "Estas son las pizzas con más unidades entregadas."
        lista = vendidas[:limite]
    else:
        ordenadas = sorted(candidatos, key=lambda c: (c.get("orden_categoria", 0), precio_desde(c),
                                                      normalizar(c["nombre"])))
        tipo, aviso = "DESTACADAS", MSG_SIN_VENTAS
        mensaje = "Te muestro destacados de la casa."
        lista = ordenadas[:limite]

    items = []
    for puesto, c in enumerate(lista, start=1):
        variante = min(c["variantes"], key=lambda v: (Decimal(v["precio"]), v["id"]))
        items.append({
            "puesto": puesto if con_ventas else None,
            "producto_id": c["producto_id"],
            "nombre": c["nombre"],
            "imagen_url": c.get("imagen_url"),
            "categoria": c.get("categoria"),
            "etiqueta": etiqueta(c, con_ventas),
            "unidades_entregadas": c.get("unidades_entregadas", 0) if con_ventas else None,
            "precio_desde": Decimal(variante["precio"]),
            "variante_id": variante["id"],
            "variante": variante["nombre"],
        })
    return {"tipo": tipo, "mensaje": mensaje, "aviso": aviso, "items": items}


__all__ = ["recomendar", "mas_vendidas", "plan_para_personas", "porciones", "normalizar",
           "ingrediente_coincide", "pesos", "MAX_PERSONAS", "MAX_RECOMENDACIONES"]
