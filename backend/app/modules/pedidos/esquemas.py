"""Forma de las peticiones y respuestas de pedidos."""
from datetime import datetime
from typing import Literal

from pydantic import AliasChoices, BaseModel, Field, field_validator

TipoEntrega = Literal["DOMICILIO", "RECOGER"]
MetodoPago = Literal["TARJETA", "PSE", "NEQUI", "DAVIPLATA", "EFECTIVO"]
EstadoPedido = Literal["PENDIENTE", "EN_PREPARACION", "ENTREGADO"]


def _mayusculas(valor):
    """El frontend manda «Tarjeta», «Nequi», «Domicilio»...: se normaliza a MAYÚSCULAS."""
    return valor.strip().upper() if isinstance(valor, str) else valor


class ItemPeticion(BaseModel):
    producto_id: int = Field(gt=0)
    variante_id: int = Field(gt=0)
    cantidad: int = Field(ge=1, le=1000, description="Máximo 10 por variante en cada pedido (lo valida el servidor)")
    # Precio unitario que el cliente vio en su carrito. Solo sirve para avisar si cambió;
    # el cobro siempre usa el precio actual de la base de datos.
    # Acepta `precio_unitario_esperado` o `precio_unitario` (nombre que usa el frontend).
    precio_unitario_esperado: float | None = Field(
        default=None, ge=0, validation_alias=AliasChoices("precio_unitario_esperado", "precio_unitario")
    )


class PedidoPeticion(BaseModel):
    items: list[ItemPeticion] = Field(min_length=1, max_length=50)
    tipo_entrega: TipoEntrega = "DOMICILIO"
    nombre_cliente: str | None = Field(default=None, max_length=100)  # si falta, se usa el de la cuenta
    direccion_envio: str | None = Field(default=None, max_length=200)
    # Acepta `telefono` o `telefono_cliente` (nombre que usa el frontend).
    telefono: str | None = Field(default=None, max_length=30, validation_alias=AliasChoices("telefono", "telefono_cliente"))
    distancia_km: float | None = Field(default=None, gt=0, le=100)
    # Tarifa que vio el cliente. Se VALIDA contra las zonas de envío; nunca se cobra a ciegas.
    costo_envio: float | None = Field(default=None, ge=0)
    total_esperado: float | None = Field(default=None, ge=0)  # si no coincide con el del servidor → 409
    metodo_pago: MetodoPago = "EFECTIVO"
    cupon: str | None = Field(default=None, max_length=30)

    @field_validator("tipo_entrega", "metodo_pago", mode="before")
    @classmethod
    def _normalizar(cls, valor):
        return _mayusculas(valor)


class CotizacionPeticion(BaseModel):
    """Para calcular el total sin guardar: no exige teléfono, dirección ni método de pago."""

    items: list[ItemPeticion] = Field(min_length=1, max_length=50)
    tipo_entrega: TipoEntrega = "DOMICILIO"
    distancia_km: float | None = Field(default=None, gt=0, le=100)
    costo_envio: float | None = Field(default=None, ge=0)
    cupon: str | None = Field(default=None, max_length=30)

    @field_validator("tipo_entrega", mode="before")
    @classmethod
    def _normalizar(cls, valor):
        return _mayusculas(valor)


class LineaPedido(BaseModel):
    producto_id: int
    variante_id: int
    nombre_producto: str | None
    nombre_variante: str | None
    cantidad: int
    precio_unitario: float
    precio_unitario_historico: float  # mismo valor; nombre que espera el frontend
    subtotal_linea: float


class Totales(BaseModel):
    subtotal: float
    descuento: float
    costo_envio: float
    total: float


class Cotizacion(Totales):
    items: list[LineaPedido]
    cupon: str | None
    cupon_porcentaje: int | None
    zona_envio: str | None
    tipo_entrega: TipoEntrega


class Comprobante(Totales):
    """Comprobante del pedido (T2-08): todo sale de lo guardado, no del catálogo actual."""

    id: int
    codigo: str
    estado: EstadoPedido
    creado_en: datetime
    cliente: str
    nombre_cliente: str  # mismo valor que `cliente`; nombre que espera el frontend
    telefono: str | None
    tipo_entrega: TipoEntrega
    direccion_envio: str | None
    zona_envio: str | None
    metodo_pago: MetodoPago
    cupon: str | None
    cupon_porcentaje: int | None
    items: list[LineaPedido]
    actualizado_en: datetime | None = None  # fecha del último cambio de estado (T3-11)


class PedidoResumen(BaseModel):
    id: int
    codigo: str
    estado: EstadoPedido
    creado_en: datetime
    tipo_entrega: TipoEntrega
    total: float
    unidades: int


class PedidoTablero(PedidoResumen):
    """Fila del tablero de pedidos del personal (T3-11)."""

    nombre_cliente: str
    actualizado_en: datetime


class CambioEstado(BaseModel):
    """Cuerpo de PATCH /pedidos/{id}/estado. Un estado que no existe responde 422."""

    estado: EstadoPedido
