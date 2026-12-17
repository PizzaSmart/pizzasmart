"""Manejo de errores: toda respuesta de error tiene la misma forma.

    {"error": {"codigo": "NO_ENCONTRADO", "mensaje": "...", "detalles": [...]}}

Los módulos lanzan ErrorApp (o sus subclases) y este archivo los convierte en JSON.
"""
import logging

import psycopg
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import get_settings

log = logging.getLogger("pizzasmart")


class ErrorApp(Exception):
    """Error de negocio con código HTTP y código legible para el frontend."""

    status = 400
    codigo = "SOLICITUD_INVALIDA"
    headers: dict[str, str] | None = None

    def __init__(self, mensaje: str, detalles: list | None = None):
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.detalles = detalles or []


class NoEncontrado(ErrorApp):
    status = 404
    codigo = "NO_ENCONTRADO"


class Conflicto(ErrorApp):
    status = 409
    codigo = "CONFLICTO"


class ServicioNoDisponible(ErrorApp):
    status = 503
    codigo = "SERVICIO_NO_DISPONIBLE"


# --- Sprint 2 (HU-04 pedidos, HU-05 autenticación y roles) -------------------------


class NoAutenticado(ErrorApp):
    """401: falta el token, es inválido/venció o las credenciales no coinciden."""

    status = 401
    codigo = "NO_AUTENTICADO"
    headers = {"WWW-Authenticate": "Bearer"}


class SinPermiso(ErrorApp):
    """403: la persona está autenticada pero su rol no puede hacer esto."""

    status = 403
    codigo = "SIN_PERMISO"


class DatosInvalidos(ErrorApp):
    """422 de negocio (el cuerpo es válido por tipos, pero rompe una regla)."""

    status = 422
    codigo = "DATOS_INVALIDOS"


class CambioDePrecio(ErrorApp):
    """409: el precio de algún producto cambió desde que se agregó al carrito."""

    status = 409
    codigo = "PRECIO_CAMBIADO"


class ProductoNoDisponible(ErrorApp):
    """404: un producto del carrito no existe, está inactivo o agotado (contrato con el frontend)."""

    status = 404
    codigo = "PRODUCTO_NO_DISPONIBLE"


# --- Sprint 3 (HU-07 consultar y actualizar pedidos) --------------------------------


class TransicionInvalida(ErrorApp):
    """409: el cambio de estado del pedido no está permitido (T3-12); el estado no se toca."""

    status = 409
    codigo = "TRANSICION_INVALIDA"


def respuesta_error(
    status: int,
    codigo: str,
    mensaje: str,
    detalles: list | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error": {"codigo": codigo, "mensaje": mensaje, "detalles": detalles or []}},
        headers=headers,
    )


CODIGOS_HTTP = {
    400: "SOLICITUD_INVALIDA",
    401: "NO_AUTENTICADO",
    403: "SIN_PERMISO",
    404: "NO_ENCONTRADO",
    405: "METODO_NO_PERMITIDO",
    409: "CONFLICTO",
}

# Mensajes por defecto de Starlette que se traducen.
MENSAJES_EN_ESPANOL = {
    "Not Found": "El recurso solicitado no existe.",
    "Method Not Allowed": "Método no permitido para esta ruta.",
}


def mensaje_en_espanol(e: dict) -> str:
    """Traduce el mensaje de validación de Pydantic (en inglés) a un texto claro para el cliente.
    Los validadores propios del proyecto ya escriben su mensaje en español: se dejan tal cual."""
    tipo, ctx = e.get("type", ""), e.get("ctx") or {}
    if tipo == "value_error" or tipo == "assertion_error":
        return str(e.get("msg", "")).removeprefix("Value error, ").removeprefix("Assertion failed, ") or "Valor no válido."
    if tipo == "missing":
        return "Este campo es obligatorio."
    if tipo == "string_too_long":
        return f"Es demasiado largo: máximo {ctx.get('max_length')} caracteres."
    if tipo == "string_too_short":
        return "Este campo es obligatorio." if ctx.get("min_length") == 1 else f"Es demasiado corto: mínimo {ctx.get('min_length')} caracteres."
    if tipo in ("too_long", "too_short"):
        return "La lista tiene una cantidad de elementos no permitida."
    if tipo in ("greater_than", "greater_than_equal"):
        return f"Debe ser mayor o igual a {ctx.get('ge', ctx.get('gt'))}."
    if tipo in ("less_than", "less_than_equal"):
        return f"Debe ser menor o igual a {ctx.get('le', ctx.get('lt'))}."
    if tipo in ("int_parsing", "int_type", "int_from_float"):
        return "Debe ser un número entero."
    if tipo in ("float_parsing", "float_type", "decimal_parsing", "decimal_type"):
        return "Debe ser un número."
    if tipo in ("string_type", "bool_type", "bool_parsing"):
        return "El valor no tiene el formato correcto."
    if tipo in ("literal_error", "enum"):
        return "El valor no es una de las opciones permitidas."
    if tipo == "json_invalid":
        return "El cuerpo de la petición no es un JSON válido."
    if tipo == "extra_forbidden":
        return "Este campo no está permitido."
    return "Valor no válido."


def _cabeceras_cors(request: Request) -> dict[str, str]:
    """El 500 lo arma el middleware más externo de Starlette, por fuera de CORS: sin estas cabeceras el
    navegador descarta la respuesta y el frontend ve «sin conexión» en vez del mensaje de error."""
    origen = request.headers.get("origin")
    if origen and origen in get_settings().lista_cors:
        return {"access-control-allow-origin": origen, "vary": "Origin"}
    return {}


def registrar_manejadores(app: FastAPI) -> None:
    @app.exception_handler(ErrorApp)
    async def _error_app(request: Request, exc: ErrorApp):
        if exc.status >= 500:
            log.warning("%s %s -> %s %s: %s", request.method, request.url.path, exc.status, exc.codigo, exc.mensaje)
        return respuesta_error(exc.status, exc.codigo, exc.mensaje, exc.detalles, exc.headers)

    @app.exception_handler(RequestValidationError)
    async def _validacion(_: Request, exc: RequestValidationError):
        detalles = [
            {"campo": ".".join(str(p) for p in e["loc"]), "mensaje": mensaje_en_espanol(e)}
            for e in exc.errors()
        ]
        return respuesta_error(422, "DATOS_INVALIDOS", "Los datos enviados no son válidos.", detalles)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException):
        mensaje = exc.detail if isinstance(exc.detail, str) else "Error en la solicitud."
        mensaje = MENSAJES_EN_ESPANOL.get(mensaje, mensaje)
        if exc.status_code >= 500:
            log.error("%s %s -> %s: %s", request.method, request.url.path, exc.status_code, mensaje)
        return respuesta_error(exc.status_code, CODIGOS_HTTP.get(exc.status_code, "ERROR_HTTP"), mensaje)

    @app.exception_handler(psycopg.OperationalError)
    @app.exception_handler(psycopg.InterfaceError)
    async def _base_no_disponible(request: Request, exc: Exception):
        # La base se cayó, se cortó la conexión o venció el tiempo a mitad de la petición.
        log.error("Base de datos no disponible en %s %s: %s", request.method, request.url.path, exc)
        return respuesta_error(503, "SERVICIO_NO_DISPONIBLE", "No se pudo conectar con la base de datos. Intenta de nuevo en un momento.")

    @app.exception_handler(Exception)
    async def _inesperado(request: Request, exc: Exception):
        log.exception("Error no controlado en %s %s", request.method, request.url.path, exc_info=exc)
        # No se expone el detalle interno al cliente.
        r = respuesta_error(500, "ERROR_INTERNO", "Ocurrió un error inesperado. Intenta de nuevo.")
        r.headers.update(_cabeceras_cors(request))
        return r
