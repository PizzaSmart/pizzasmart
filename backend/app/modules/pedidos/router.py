"""Endpoints de pedidos (HU-04, HU-07).

POST  /pedidos/cotizacion   → calcula el total en el servidor sin guardar (público)
POST  /pedidos              → confirma el pedido (solo CLIENTE)            [T2-11]
GET   /pedidos              → tablero: todos los pedidos con filtros (EMPLEADO/ADMIN) [T3-11]
GET   /pedidos/mis          → pedidos del cliente de la sesión
GET   /pedidos/{id}         → comprobante (el dueño, o EMPLEADO/ADMIN)
PATCH /pedidos/{id}/estado  → avanza el estado (EMPLEADO/ADMIN)  [T3-11, T3-12]
"""
from datetime import date

from fastapi import APIRouter, Depends, Path, Query

from app.core.errores import DatosInvalidos, NoEncontrado, TransicionInvalida
from app.modules.auth.dependencias import requiere_roles, usuario_actual
from app.modules.pedidos import servicio
from app.modules.pedidos.esquemas import (
    CambioEstado,
    Comprobante,
    Cotizacion,
    CotizacionPeticion,
    EstadoPedido,
    PedidoPeticion,
    PedidoResumen,
    PedidoTablero,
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


@router.get("", response_model=list[PedidoTablero])
def tablero(
    estado: EstadoPedido | None = None,
    desde: date | None = Query(None, description="Creados desde este día (inclusive), AAAA-MM-DD"),
    hasta: date | None = Query(None, description="Creados hasta este día (inclusive), AAAA-MM-DD"),
    limite: int = Query(100, ge=1, le=500),
    _: dict = Depends(requiere_roles(*ROLES_INTERNOS)),
    repo: RepositorioPedidos = Depends(get_repositorio_pedidos),
):
    """Tablero de pedidos (T3-11): todos los clientes, del más reciente al más antiguo.

    El detalle de cada uno se pide a GET /pedidos/{id}. Un estado desconocido responde 422.
    """
    if desde and hasta and desde > hasta:
        raise DatosInvalidos("La fecha «desde» no puede ser posterior a «hasta».",
                             [{"campo": "desde", "mensaje": "Debe ser anterior o igual a «hasta»."}])
    return [
        {**fila, "codigo": servicio.codigo_pedido(fila["id"])}
        for fila in repo.listar(estado, desde, hasta, limite)
    ]


@router.patch("/{pedido_id}/estado", response_model=Comprobante)
def cambiar_estado(
    datos: CambioEstado,
    pedido_id: int = Path(gt=0),
    _: dict = Depends(requiere_roles(*ROLES_INTERNOS)),
    repo: RepositorioPedidos = Depends(get_repositorio_pedidos),
):
    """Avanza el pedido un paso: PENDIENTE → EN_PREPARACION → ENTREGADO (T3-11).

    Errores: 401 sin sesión · 403 si es cliente · 404 si no existe · 422 estado desconocido ·
    409 TRANSICION_INVALIDA si salta, retrocede o repite estado, o si otra persona lo cambió
    primero (T3-12). En todos los errores el estado guardado no cambia.
    """
    pedido = repo.obtener(pedido_id)
    if pedido is None:
        raise NoEncontrado("El pedido no existe.")
    servicio.validar_transicion(pedido["estado"], datos.estado)
    if not repo.cambiar_estado(pedido_id, pedido["estado"], datos.estado):
        raise TransicionInvalida("Otra persona cambió el estado de este pedido. Actualiza el tablero.")
    return servicio.armar_comprobante(repo.obtener(pedido_id), repo.lineas_de(pedido_id))
