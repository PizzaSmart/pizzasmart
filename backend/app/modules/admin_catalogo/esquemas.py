"""Forma de las peticiones y respuestas de la administración del catálogo (T3-09, T3-10, HU-06).

Precios en COP con 2 decimales, igual que la BD (NUMERIC(10, 2)). Cada variante guarda un
`precio_adicional` sobre el `precio_base` del producto (Mediana = 0, Personal negativo...);
la API devuelve además `precio_total` (= base + adicional), que es lo que paga el cliente.
"""
from decimal import Decimal
from typing import Annotated, ClassVar

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.modules.catalogo.esquemas import CategoriaResumen, Ingrediente

Precio = Annotated[Decimal, Field(max_digits=10, decimal_places=2)]
NombreProducto = Annotated[str, Field(min_length=1, max_length=100)]
NombreVariante = Annotated[str, Field(min_length=1, max_length=50)]
Diametro = Annotated[int, Field(gt=0, le=200)]

MAX_VARIANTES = 10
MAX_DESCRIPCION = 2000
MAX_IMAGEN = 700_000  # admite la foto reducida (data:image/jpeg;base64,...) que sube el panel
ESQUEMAS_IMAGEN = ("/", "https://", "http://", "data:image/")


def _texto_opcional(valor):
    """'' o solo espacios se guardan como NULL."""
    if isinstance(valor, str):
        valor = valor.strip()
        return valor or None
    return valor


def _validar_imagen(valor: str | None) -> str | None:
    """Solo rutas del sitio, URLs http(s) o imágenes embebidas: nunca `javascript:` u otros."""
    if valor is not None and not valor.lower().startswith(ESQUEMAS_IMAGEN):
        raise ValueError("La imagen debe ser una ruta (/img/...), una URL http(s) o una imagen subida.")
    return valor


class _Entrada(BaseModel):
    # extra="forbid": un campo desconocido (p. ej. `id` o `tiene_pedidos`) se rechaza con 422.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    # Campos que pueden omitirse en un PATCH pero no enviarse como null.
    NO_NULOS: ClassVar[tuple[str, ...]] = ()

    @model_validator(mode="before")
    @classmethod
    def _sin_nulos(cls, datos):
        if isinstance(datos, dict):
            nulos = [c for c in cls.NO_NULOS if c in datos and datos[c] is None]
            if nulos:
                raise ValueError(f"No se puede dejar vacío: {', '.join(nulos)}.")
        return datos


# ---------------------------------------------------------------------------------- ingredientes
class IngredienteNuevo(_Entrada):
    """Ingrediente que se crea en la misma transacción del producto si aún no existe (T3-10).

    Si ya hay uno con ese nombre (sin distinguir mayúsculas) se reutiliza tal cual.
    """

    nombre: Annotated[str, Field(min_length=1, max_length=100)]
    es_vegetariano: bool = Field(False, description="Por defecto no: mejor no prometer «vegetariana» sin saberlo")
    calorias_aprox: Annotated[int, Field(ge=0, le=5000)] | None = None


# Cada elemento: el id de un ingrediente existente (2) o uno nuevo ({"nombre": "Pesto", ...}).
RefIngrediente = Annotated[int, Field(gt=0)] | IngredienteNuevo
ListaIngredientes = Annotated[list[RefIngrediente], Field(max_length=30)]


def clave_ingrediente(ref) -> tuple:
    return ("id", ref) if isinstance(ref, int) else ("nombre", ref.nombre.lower())


# ---------------------------------------------------------------------------------- variantes
class VarianteNueva(_Entrada):
    nombre: NombreVariante = Field(description="Tamaño, p. ej. «Familiar»")
    diametro_cm: Diametro | None = None
    precio_adicional: Precio = Field(Decimal("0"), description="Se suma al precio base (puede ser negativo)")
    activo: bool = True


class VarianteCambios(_Entrada):
    """PATCH: solo se cambian los campos enviados."""

    NO_NULOS: ClassVar[tuple[str, ...]] = ("nombre", "precio_adicional", "activo")

    nombre: NombreVariante | None = None
    diametro_cm: Diametro | None = None
    precio_adicional: Precio | None = None
    activo: bool | None = None


# ---------------------------------------------------------------------------------- productos
class _CamposProducto(_Entrada):
    @field_validator("descripcion", "imagen_url", mode="before", check_fields=False)
    @classmethod
    def _vacio_es_nulo(cls, v):
        return _texto_opcional(v)

    @field_validator("imagen_url", check_fields=False)
    @classmethod
    def _imagen_segura(cls, v):
        return _validar_imagen(v)

    @field_validator("ingredientes", check_fields=False)
    @classmethod
    def _sin_repetidos(cls, v):
        if v is not None and len({clave_ingrediente(i) for i in v}) != len(v):
            raise ValueError("Hay ingredientes repetidos.")
        return v


class ProductoNuevo(_CamposProducto):
    categoria_id: int = Field(gt=0)
    nombre: NombreProducto
    descripcion: str | None = Field(None, max_length=MAX_DESCRIPCION)
    precio_base: Precio = Field(gt=0, description="Precio de la Mediana (variante con adicional 0)")
    imagen_url: str | None = Field(None, max_length=MAX_IMAGEN)
    disponible: bool = True
    activo: bool = True
    ingredientes: ListaIngredientes = Field(default_factory=list)
    variantes: list[VarianteNueva] = Field(min_length=1, max_length=MAX_VARIANTES)


class ProductoCambios(_CamposProducto):
    """PATCH: solo se cambian los campos enviados. `ingredientes` reemplaza la lista completa."""

    NO_NULOS: ClassVar[tuple[str, ...]] = ("categoria_id", "nombre", "precio_base", "disponible", "activo", "ingredientes")

    categoria_id: int | None = Field(None, gt=0)
    nombre: NombreProducto | None = None
    descripcion: str | None = Field(None, max_length=MAX_DESCRIPCION)
    precio_base: Precio | None = Field(None, gt=0)
    imagen_url: str | None = Field(None, max_length=MAX_IMAGEN)
    disponible: bool | None = None
    activo: bool | None = None
    ingredientes: ListaIngredientes | None = None


# ---------------------------------------------------------------------------------- guardado completo (T3-10)
class VarianteGuardada(_Entrada):
    """Una fila de «Variantes y precios» del formulario. Con `id` se actualiza; sin `id` se crea.

    El precio se da de UNA de dos formas: `precio` (lo que paga el cliente, como en el formulario)
    o `precio_adicional` (sobre el precio base).
    """

    id: int | None = Field(None, gt=0)
    nombre: NombreVariante
    diametro_cm: Diametro | None = None
    precio: Precio | None = Field(None, gt=0, description="Precio final de este tamaño")
    precio_adicional: Precio | None = None
    activo: bool = True

    @model_validator(mode="after")
    def _un_precio(self):
        if (self.precio is None) == (self.precio_adicional is None):
            raise ValueError("Indica el precio de la variante con `precio` o con `precio_adicional` (solo uno).")
        return self


class ProductoGuardado(_CamposProducto):
    """PUT: guarda el formulario completo en UNA transacción (T3-10).

    `variantes` e `ingredientes` son la lista FINAL: lo que no venga se quita (una variante con
    pedidos no se puede quitar: se envía con "activo": false). Los campos del producto que no se
    envíen (precio_base, descripcion, imagen_url, disponible, activo) se conservan.
    """

    NO_NULOS: ClassVar[tuple[str, ...]] = ("precio_base", "disponible", "activo")

    categoria_id: int = Field(gt=0)
    nombre: NombreProducto
    descripcion: str | None = Field(None, max_length=MAX_DESCRIPCION)
    precio_base: Precio | None = Field(None, gt=0)
    imagen_url: str | None = Field(None, max_length=MAX_IMAGEN)
    disponible: bool | None = None
    activo: bool | None = None
    ingredientes: ListaIngredientes
    variantes: list[VarianteGuardada] = Field(min_length=1, max_length=MAX_VARIANTES)

    @field_validator("variantes")
    @classmethod
    def _ids_sin_repetir(cls, v):
        ids = [x.id for x in v if x.id is not None]
        if len(set(ids)) != len(ids):
            raise ValueError("Una misma variante (id) aparece dos veces.")
        return v


# ---------------------------------------------------------------------------------- respuestas
class VarianteAdmin(BaseModel):
    id: int
    nombre: str
    diametro_cm: int | None
    precio_adicional: float
    precio_total: float
    activo: bool
    tiene_pedidos: bool  # True: no se puede eliminar, solo desactivar


class ProductoAdmin(BaseModel):
    id: int
    nombre: str
    descripcion: str | None
    precio_base: float
    imagen_url: str | None
    activo: bool  # False: no aparece en la carta
    disponible: bool  # False: aparece en la carta pero no se puede pedir
    precio_desde: float  # variante activa más barata (o el precio base si no hay activas)
    tiene_pedidos: bool  # True: no se puede eliminar, solo desactivar
    categoria: CategoriaResumen
    variantes: list[VarianteAdmin]  # todas, también las inactivas
    ingredientes: list[Ingrediente]
