"""Endpoints de pedidos (HU-04).

POST /pedidos/cotizacion  → calcula el total en el servidor sin guardar (público)
POST /pedidos             → confirma el pedido (solo CLIENTE)            [T2-11]
GET  /pedidos/mis         → pedidos del cliente de la sesión
GET  /pedidos/{id}        → comprobante (el dueño, o EMPLEADO/ADMIN)
"""
from fastapi import APIRouter, Depends, Path

from app.core.errores import NoEncontrado
from app.modules.auth.dependencias import requiere_roles, usuario_actual
from app.modules.pedidos import servicio
from app.modules.pedidos.esquemas import (
    Comprobante,
    Cotizacion,
    CotizacionPeticion,
    PedidoPeticion,
    PedidoResumen,
)
from app.modules.pedidos.repositorio import RepositorioPedidos, get_repositorio_pedidos

router = APIRouter(prefix="/pedidos", tags=["pedidos"])

ROLES_INTERNOS = ("EMPLEADO", "ADMIN")


@router.post("/cotizacion", response_model=Cotizacion)
def cotizar(datos: CotizacionPeticion, repo: RepositorioPedidos = Depends(get_repositorio_pedidos)):
    """Revalida el carrito y devuelve subtotal, descuento, envío y total calculados por el servidor.

    Si algún `precio_unitario_esperado` ya no coincide responde 409 PRECIO_CAMBIADO con los
    precios anterior y actual de cada pizza, para mostrar el aviso de cambio de precio.
    """
    preparado = servicio.preparar(datos, repo, exigir_contacto=False)
    return servicio.armar_cotizacion(preparado, datos.tipo_entrega)


@router.post("", response_model=Comprobante, status_code=201)
def crear_pedido(
    datos: PedidoPeticion,
    usuario: dict = Depends(requiere_roles("CLIENTE")),
    repo: RepositorioPedidos = Depends(get_repositorio_pedidos),
):
    """Confirma el pedido. El servidor recalcula todo y guarda pedido y detalle de forma atómica.

    Errores: 401 sin sesión · 403 si no es cliente · 409 PRODUCTO_NO_DISPONIBLE / PRECIO_CAMBIADO ·
    422 datos inválidos (límite de 10 unidades, cupón, cobertura, teléfono, dirección).
    """
    preparado = servicio.preparar(datos, repo, exigir_contacto=True)
    totales = preparado["totales"]
    pedido = {
        "usuario_id": usuario["id"],
        "nombre_cliente": preparado["nombre_cliente"] or usuario["nombre"],
        "email_cliente": usuario["email"],
        "telefono_cliente": preparado["telefono"],
        "direccion_envio": preparado["direccion"],
        "tipo_entrega": datos.tipo_entrega,
        "zona_envio_id": preparado["zona_envio_id"],
        "metodo_pago": datos.metodo_pago,
        "cupon_codigo": preparado["cupon_codigo"],
        "cupon_porcentaje": preparado["cupon_porcentaje"],
        **totales,
    }
    creado = repo.crear_pedido(pedido, preparado["lineas"])
    guardado = repo.obtener(creado["id"])
    return servicio.armar_comprobante(guardado, repo.lineas_de(creado["id"]))


@router.get("/mis", response_model=list[PedidoResumen])
def mis_pedidos(
    usuario: dict = Depends(requiere_roles("CLIENTE")),
    repo: RepositorioPedidos = Depends(get_repositorio_pedidos),
):
    """Pedidos del cliente de la sesión, del más reciente al más antiguo."""
    return [
        {**fila, "codigo": servicio.codigo_pedido(fila["id"])}
        for fila in repo.listar_de_usuario(usuario["id"])
    ]


@router.get("/{pedido_id}", response_model=Comprobante)
def comprobante(
    pedido_id: int = Path(gt=0),
    usuario: dict = Depends(usuario_actual),
    repo: RepositorioPedidos = Depends(get_repositorio_pedidos),
):
    """Comprobante de un pedido. Un cliente solo ve los suyos (los ajenos responden 404)."""
    pedido = repo.obtener(pedido_id)
    es_dueno = pedido is not None and pedido["usuario_id"] == usuario["id"]
    if pedido is None or not (es_dueno or usuario["rol"] in ROLES_INTERNOS):
        raise NoEncontrado("El pedido no existe.")
    return servicio.armar_comprobante(pedido, repo.lineas_de(pedido_id))
