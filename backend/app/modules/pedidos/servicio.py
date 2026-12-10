"""Lógica del pedido: revalida TODO en el servidor y arma totales y comprobante (T2-11).

Orden de las validaciones (la primera que falla responde):
  1. Datos de entrega (dirección, teléfono, distancia).
  2. Líneas del carrito: unidades por variante (máx. 10).
  3. Productos: existen, están activos y disponibles → 409 PRODUCTO_NO_DISPONIBLE.
  4. Precios: si el cliente mandó el precio que vio y ya cambió → 409 PRECIO_CAMBIADO.
  5. Cupón activo → 422.
  6. Zona de envío para la distancia → 422 si queda fuera de cobertura.
"""
from __future__ import annotations

import re
from decimal import Decimal

from app.core.errores import CambioDePrecio, DatosInvalidos, ProductoNoDisponible, TransicionInvalida
from app.modules.pedidos import calculos
from app.modules.pedidos.repositorio import RepositorioPedidos

REGEX_TELEFONO = re.compile(r"^[0-9+()\-\s]{7,20}$")
MENSAJE_PRODUCTOS = "Algunas pizzas ya no están disponibles. Quítalas del carrito para continuar."
MENSAJE_PRECIOS = "El precio de algunas pizzas cambió. Revisa el nuevo total antes de confirmar."
MENSAJE_CUPON = "Cupón no válido. Revisa el código e inténtalo de nuevo."

# T3-12: un pedido solo avanza un paso; ni salta, ni retrocede, ni sale de ENTREGADO.
SIGUIENTE_ESTADO = {"PENDIENTE": "EN_PREPARACION", "EN_PREPARACION": "ENTREGADO"}
NOMBRE_ESTADO = {"PENDIENTE": "pendiente", "EN_PREPARACION": "en preparación", "ENTREGADO": "entregado"}


def codigo_pedido(pedido_id: int) -> str:
    """Código visible del pedido: el id con prefijo (mockup: PS-1050; el siguiente es PS-1051)."""
    return f"PS-{pedido_id}"


def validar_transicion(actual: str, nuevo: str) -> None:
    """409 TRANSICION_INVALIDA si `nuevo` no es el siguiente estado de `actual`."""
    siguiente = SIGUIENTE_ESTADO.get(actual)
    if nuevo == siguiente:
        return
    if siguiente is None:
        mensaje = f"El pedido ya está {NOMBRE_ESTADO[actual]}: no se puede cambiar su estado."
    else:
        mensaje = (f"Un pedido {NOMBRE_ESTADO[actual]} solo puede pasar a {NOMBRE_ESTADO[siguiente]}, "
                   f"no a {NOMBRE_ESTADO.get(nuevo, nuevo)}.")
    raise TransicionInvalida(mensaje, [{"estado_actual": actual, "estado_siguiente": siguiente}])


def _invalido(campo: str, mensaje: str) -> DatosInvalidos:
    return DatosInvalidos(mensaje, [{"campo": campo, "mensaje": mensaje}])


def validar_entrega(datos, exigir_contacto: bool) -> tuple[str | None, str | None]:
    """Valida dirección y teléfono. Devuelve (direccion, telefono) ya limpios."""
    # La cotización no trae dirección ni teléfono: getattr evita fallar con ese esquema.
    direccion = (getattr(datos, "direccion_envio", None) or "").strip() or None
    telefono = (getattr(datos, "telefono", None) or "").strip() or None

    if datos.tipo_entrega == "DOMICILIO":
        if datos.distancia_km is None and getattr(datos, "costo_envio", None) is None:
            raise _invalido("distancia_km", "Indica la distancia estimada para calcular el envío.")
        if exigir_contacto and (direccion is None or len(direccion) < 5):
            raise _invalido("direccion_envio", "Escribe la dirección de entrega.")
    else:
        direccion = None  # al recoger en el local no se guarda dirección

    if exigir_contacto and (telefono is None or not REGEX_TELEFONO.match(telefono)):
        raise _invalido("telefono", "Escribe un teléfono válido (7 a 20 dígitos).")
    return direccion, telefono


def preparar(datos, repo: RepositorioPedidos, exigir_contacto: bool) -> dict:
    """Valida el carrito contra la base de datos y calcula los totales.

    Devuelve un dict con: lineas, totales, cupon_codigo, cupon_porcentaje, zona_envio,
    direccion, telefono. Lanza ErrorApp (con el formato común de la API) si algo no cuadra.
    """
    direccion, telefono = validar_entrega(datos, exigir_contacto)
    nombre = getattr(datos, "nombre_cliente", None)
    if exigir_contacto and nombre is not None and not nombre.strip():
        raise _invalido("nombre_cliente", "Escribe tu nombre completo.")

    # 2. unidades por variante
    consolidadas = calculos.consolidar_lineas(
        (i.producto_id, i.variante_id, i.cantidad) for i in datos.items
    )

    # 3. productos y variantes
    filas = repo.variantes_para_pedido(list(consolidadas))
    por_clave = {(f["producto_id"], f["variante_id"]): f for f in filas}

    faltantes = [c for c in consolidadas if c not in por_clave]
    if faltantes:
        raise ProductoNoDisponible(
            MENSAJE_PRODUCTOS,
            [
                {"producto_id": p, "variante_id": v, "nombre": f"Producto {p}", "mensaje": "Esta pizza no existe."}
                for p, v in faltantes
            ],
        )

    no_disponibles = []
    for clave in consolidadas:
        f = por_clave[clave]
        if not (f["producto_activo"] and f["categoria_activa"] and f["disponible"] and f["variante_activa"]):
            no_disponibles.append(
                {
                    "producto_id": f["producto_id"],
                    "variante_id": f["variante_id"],
                    "nombre": f"{f['nombre_producto']} {f['nombre_variante']}",
                    "mensaje": "Esta pizza no se puede pedir por ahora.",
                }
            )
    if no_disponibles:
        raise ProductoNoDisponible(MENSAJE_PRODUCTOS, no_disponibles)

    # 4. precios: el servidor manda; si el cliente vio otro precio, se avisa y NO se guarda
    cambios = []
    for item in datos.items:
        if item.precio_unitario_esperado is None:
            continue
        f = por_clave[(item.producto_id, item.variante_id)]
        actual = calculos.precio_unitario(f["precio_base"], f["precio_adicional"])
        if calculos.a_decimal(item.precio_unitario_esperado) != actual:
            cambios.append(
                {
                    "producto_id": f["producto_id"],
                    "variante_id": f["variante_id"],
                    "nombre": f"{f['nombre_producto']} {f['nombre_variante']}",
                    "precio_anterior": float(calculos.a_decimal(item.precio_unitario_esperado)),
                    "precio_actual": float(actual),
                }
            )
    if cambios:
        raise CambioDePrecio(MENSAJE_PRECIOS, cambios)

    lineas = []
    for (producto_id, variante_id), cantidad in consolidadas.items():
        f = por_clave[(producto_id, variante_id)]
        lineas.append(
            {
                "producto_id": producto_id,
                "variante_id": variante_id,
                "cantidad": cantidad,
                "precio_unitario": calculos.precio_unitario(f["precio_base"], f["precio_adicional"]),
                "nombre_producto": f["nombre_producto"],
                "nombre_variante": f["nombre_variante"],
            }
        )

    # 5. cupón
    cupon_codigo = cupon_porcentaje = None
    codigo = (datos.cupon or "").strip().upper()
    if codigo:
        cupon = repo.cupon_activo(codigo)
        if cupon is None:
            raise _invalido("cupon", MENSAJE_CUPON)
        cupon_codigo, cupon_porcentaje = cupon["codigo"], int(cupon["porcentaje"])

    # 6. envío
    zona_envio = zona_envio_id = None
    costo_envio = calculos.CERO
    if datos.tipo_entrega == "DOMICILIO":
        zonas = repo.zonas_activas()
        if datos.distancia_km is not None:
            zona = calculos.zona_para(datos.distancia_km, zonas)
        else:
            # Sin distancia: el costo de envío que mandó el cliente debe ser una tarifa real.
            enviado = calculos.a_decimal(datos.costo_envio)
            zona = next((z for z in zonas if calculos.a_decimal(z["precio"]) == enviado), None)
            if zona is None:
                raise _invalido("costo_envio", "La tarifa de envío no es válida. Actualiza la distancia.")
        if zona is None:
            maximo = max((calculos.a_decimal(z["km_max"]) for z in zonas), default=Decimal(0))
            raise _invalido(
                "distancia_km",
                f"La dirección está fuera de la zona de cobertura (máximo {maximo.normalize():f} km).",
            )
        zona_envio, zona_envio_id = zona["nombre"], zona["id"]
        costo_envio = calculos.a_decimal(zona["precio"])

    totales = calculos.calcular_totales(lineas, cupon_porcentaje, costo_envio)

    # Total que vio el cliente: si ya no coincide, no se guarda y se avisa (PRECIO_CAMBIADO)
    esperado = getattr(datos, "total_esperado", None)
    if esperado is not None and calculos.a_decimal(esperado) != totales["total"]:
        raise CambioDePrecio(
            MENSAJE_PRECIOS,
            [{"nombre": "Total del pedido", "precio_anterior": float(calculos.a_decimal(esperado)),
              "precio_actual": float(totales["total"])}],
        )
    return {
        "nombre_cliente": nombre.strip() if nombre else None,
        "lineas": lineas,
        "totales": totales,
        "cupon_codigo": cupon_codigo,
        "cupon_porcentaje": cupon_porcentaje,
        "zona_envio": zona_envio,
        "zona_envio_id": zona_envio_id,
        "direccion": direccion,
        "telefono": telefono,
    }


def _linea_salida(l: dict) -> dict:
    precio = calculos.a_decimal(l["precio_unitario"])
    return {
        "producto_id": l["producto_id"],
        "variante_id": l["variante_id"],
        "nombre_producto": l["nombre_producto"],
        "nombre_variante": l["nombre_variante"],
        "cantidad": l["cantidad"],
        "precio_unitario": precio,
        "precio_unitario_historico": precio,
        "subtotal_linea": precio * l["cantidad"],
    }


def armar_cotizacion(preparado: dict, tipo_entrega: str) -> dict:
    return {
        **preparado["totales"],
        "items": [_linea_salida(l) for l in preparado["lineas"]],
        "cupon": preparado["cupon_codigo"],
        "cupon_porcentaje": preparado["cupon_porcentaje"],
        "zona_envio": preparado["zona_envio"],
        "tipo_entrega": tipo_entrega,
    }


def armar_comprobante(pedido: dict, lineas: list[dict]) -> dict:
    """Comprobante a partir de lo GUARDADO (precios y nombres históricos)."""
    return {
        "id": pedido["id"],
        "codigo": codigo_pedido(pedido["id"]),
        "estado": pedido["estado"],
        "creado_en": pedido["creado_en"],
        "cliente": pedido["nombre_cliente"],
        "nombre_cliente": pedido["nombre_cliente"],
        "telefono": pedido["telefono_cliente"],
        "tipo_entrega": pedido["tipo_entrega"],
        "direccion_envio": pedido["direccion_envio"],
        "zona_envio": pedido["zona_envio"],
        "metodo_pago": pedido["metodo_pago"],
        "cupon": pedido["cupon_codigo"],
        "cupon_porcentaje": pedido["cupon_porcentaje"],
        "subtotal": pedido["subtotal"],
        "descuento": pedido["descuento"],
        "costo_envio": pedido["costo_envio"],
        "total": pedido["total"],
        "items": [_linea_salida(l) for l in lineas],
        "actualizado_en": pedido.get("actualizado_en"),
    }
