"""Dependencias de FastAPI para proteger rutas (T2-13).

Uso en un endpoint:

    @router.get("/algo")
    def algo(usuario: dict = Depends(requiere_roles("EMPLEADO", "ADMIN"))):
        ...

* Sin token o con token inválido/vencido → 401 NO_AUTENTICADO.
* Con token válido pero rol no permitido → 403 SIN_PERMISO.
El rol se lee SIEMPRE de la base de datos (no del token), así un cambio de rol o una cuenta
desactivada surten efecto de inmediato.
"""
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.auditoria import ip_del_cliente, user_agent_del_cliente
from app.core.errores import NoAutenticado, SinPermiso
from app.core.seguridad import decodificar_token
from app.modules.auth.repositorio import RepositorioUsuarios, get_repositorio_usuarios

# auto_error=False: el error 401 lo generamos nosotros con el formato común de la API.
esquema_bearer = HTTPBearer(auto_error=False, description="Token JWT obtenido en POST /auth/login")

NOMBRES_ROL = {"CLIENTE": "cliente", "EMPLEADO": "empleado", "ADMIN": "administrador"}


def usuario_actual(
    request: Request,
    credenciales: HTTPAuthorizationCredentials | None = Depends(esquema_bearer),
    repo: RepositorioUsuarios = Depends(get_repositorio_usuarios),
) -> dict:
    """Devuelve el usuario de la sesión (fila de `usuarios`) o responde 401."""
    if credenciales is None or credenciales.scheme.lower() != "bearer":
        raise NoAutenticado("Inicia sesión para continuar.")
    payload = decodificar_token(credenciales.credentials)
    try:
        usuario_id = int(payload["sub"])
    except (KeyError, ValueError, TypeError) as exc:
        raise NoAutenticado("La sesión no es válida. Inicia sesión de nuevo.") from exc

    usuario = repo.por_id(usuario_id)
    if usuario is None or not usuario["activo"]:
        raise NoAutenticado("La cuenta no existe o está desactivada.")
    # T2-22: los cambios que haga esta petición quedan en `auditoria` a nombre de este usuario.
    repo.fijar_contexto_auditoria(usuario["id"], ip_del_cliente(request), user_agent_del_cliente(request))
    return usuario


def requiere_roles(*roles: str):
    """Fabrica una dependencia que exige uno de los roles indicados."""
    permitidos = set(roles)

    def dependencia(usuario: dict = Depends(usuario_actual)) -> dict:
        if usuario["rol"] not in permitidos:
            nombre = NOMBRES_ROL.get(usuario["rol"], usuario["rol"].lower())
            raise SinPermiso(f"Tu rol de {nombre} no tiene permiso para esta acción.")
        return usuario

    return dependencia
