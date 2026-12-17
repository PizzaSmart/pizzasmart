"""Endpoints de autenticación (T2-12 y T2-13).

POST /auth/login     → correo + contraseña → token JWT
POST /auth/registro  → crea una cuenta de CLIENTE y abre sesión
GET  /auth/me        → datos de la sesión actual (requiere token)
PATCH /auth/me/password → cambia la contraseña (pide la actual)
PATCH /auth/me/email    → cambia el correo (pide la contraseña actual)
"""
from fastapi import APIRouter, Depends, Request

from app.core.auditoria import ip_del_cliente, user_agent_del_cliente
from app.core.errores import Conflicto, DatosInvalidos, NoAutenticado, SinPermiso
from app.core.seguridad import (
    PASSWORD_MIN,
    crear_token,
    gastar_tiempo_de_verificacion,
    hashear_password,
    necesita_rehash,
    verificar_password,
)
from app.modules.auth.dependencias import usuario_actual
from app.modules.auth.esquemas import (
    CambioEmailPeticion, CambioPasswordPeticion, LoginPeticion, Mensaje, RegistroPeticion, Sesion, UsuarioPublico,
)
from app.modules.auth.repositorio import RepositorioUsuarios, get_repositorio_usuarios

router = APIRouter(prefix="/auth", tags=["auth"])

# Mismo mensaje del mockup V4. Es igual si el correo no existe o la clave es incorrecta,
# para no revelar qué correos están registrados.
MENSAJE_CREDENCIALES = "El correo o la contraseña no coinciden. Revisa los datos e inténtalo de nuevo."


def _normalizar_email(email: str) -> str:
    return email.strip().lower()


def _publico(usuario: dict) -> dict:
    return {k: usuario[k] for k in ("id", "nombre", "email", "rol")}


def _sesion(usuario: dict) -> dict:
    token, vigencia = crear_token(usuario["id"], usuario["rol"])
    return {"access_token": token, "token_type": "bearer", "expires_in": vigencia, "usuario": _publico(usuario)}


@router.post("/login", response_model=Sesion)
def login(
    datos: LoginPeticion,
    request: Request,
    repo: RepositorioUsuarios = Depends(get_repositorio_usuarios),
):
    """Valida las credenciales y entrega un token JWT de portador (Bearer)."""
    email = _normalizar_email(datos.email)
    usuario = repo.por_email(email)

    if usuario is None:
        gastar_tiempo_de_verificacion(datos.password)  # igualar tiempos de respuesta
        raise NoAutenticado(MENSAJE_CREDENCIALES)
    if not verificar_password(datos.password, usuario["password_hash"]):
        raise NoAutenticado(MENSAJE_CREDENCIALES)
    if not usuario["activo"]:
        # Solo se revela después de acertar la contraseña.
        raise NoAutenticado("Tu cuenta está desactivada. Comunícate con el local.")

    if necesita_rehash(usuario["password_hash"]):
        repo.fijar_contexto_auditoria(usuario["id"], ip_del_cliente(request), user_agent_del_cliente(request))
        repo.actualizar_hash(usuario["id"], hashear_password(datos.password))
    return _sesion(usuario)


@router.post("/registro", response_model=Sesion, status_code=201)
def registro(
    datos: RegistroPeticion,
    request: Request,
    repo: RepositorioUsuarios = Depends(get_repositorio_usuarios),
):
    """Crea una cuenta de CLIENTE (el rol nunca se elige desde el cliente) y abre sesión."""
    nombre = datos.nombre.strip()
    email = _normalizar_email(datos.email)

    errores = []
    if not nombre:
        errores.append({"campo": "nombre", "mensaje": "Escribe tu nombre completo."})
    if "@" not in email or email.startswith("@") or email.endswith("@") or " " in email:
        errores.append({"campo": "email", "mensaje": "Escribe un correo válido."})
    if len(datos.password) < PASSWORD_MIN:
        errores.append({"campo": "password", "mensaje": f"La contraseña debe tener al menos {PASSWORD_MIN} caracteres."})
    elif datos.confirmar_password is not None and datos.password != datos.confirmar_password:
        errores.append({"campo": "confirmar_password", "mensaje": "Las contraseñas no coinciden."})
    if errores:
        raise DatosInvalidos(errores[0]["mensaje"], errores)

    if repo.por_email(email) is not None:
        raise Conflicto("Ya existe una cuenta con este correo. Inicia sesión.")

    repo.fijar_contexto_auditoria(None, ip_del_cliente(request), user_agent_del_cliente(request))  # aún no hay usuario
    usuario = repo.crear(nombre, email, hashear_password(datos.password), "CLIENTE")
    return _sesion(usuario)


@router.get("/me", response_model=UsuarioPublico)
def perfil(usuario: dict = Depends(usuario_actual)):
    """Devuelve el usuario de la sesión. El frontend lo usa para restaurar la sesión."""
    return _publico(usuario)


# Las tres cuentas de demostración son públicas (están en el README): si cualquiera pudiera cambiarles la
# contraseña o el correo, la demostración dejaría de funcionar para todos.
CUENTAS_DEMO = frozenset({"cliente@pizzasmart.co", "empleado@pizzasmart.co", "admin@pizzasmart.co"})
MENSAJE_CUENTA_DEMO = "Las cuentas de demostración no se pueden modificar. Crea tu propia cuenta para probar esta opción."
MENSAJE_PASSWORD_ACTUAL = "La contraseña actual no es correcta."


def _exigir_cuenta_propia(usuario: dict) -> None:
    if usuario["email"] in CUENTAS_DEMO:
        raise SinPermiso(MENSAJE_CUENTA_DEMO)


def _exigir_password_actual(usuario: dict, password: str) -> None:
    if not verificar_password(password, usuario["password_hash"]):
        raise DatosInvalidos(MENSAJE_PASSWORD_ACTUAL, [{"campo": "password_actual", "mensaje": MENSAJE_PASSWORD_ACTUAL}])


@router.patch("/me/password", response_model=Mensaje)
def cambiar_password(
    datos: CambioPasswordPeticion,
    usuario: dict = Depends(usuario_actual),
    repo: RepositorioUsuarios = Depends(get_repositorio_usuarios),
):
    """Cambia la contraseña de la sesión actual. Pide la contraseña actual para evitar cambios por una sesión abierta."""
    _exigir_cuenta_propia(usuario)
    _exigir_password_actual(usuario, datos.password_actual)
    if len(datos.password_nueva) < PASSWORD_MIN:
        raise DatosInvalidos(f"La contraseña nueva debe tener al menos {PASSWORD_MIN} caracteres.",
                             [{"campo": "password_nueva", "mensaje": f"La contraseña nueva debe tener al menos {PASSWORD_MIN} caracteres."}])
    if datos.confirmar_password is not None and datos.password_nueva != datos.confirmar_password:
        raise DatosInvalidos("Las contraseñas no coinciden.", [{"campo": "confirmar_password", "mensaje": "Las contraseñas no coinciden."}])
    if datos.password_nueva == datos.password_actual:
        raise DatosInvalidos("La contraseña nueva debe ser distinta de la actual.",
                             [{"campo": "password_nueva", "mensaje": "La contraseña nueva debe ser distinta de la actual."}])
    repo.actualizar_hash(usuario["id"], hashear_password(datos.password_nueva))
    return {"mensaje": "Contraseña actualizada."}


@router.patch("/me/email", response_model=UsuarioPublico)
def cambiar_email(
    datos: CambioEmailPeticion,
    usuario: dict = Depends(usuario_actual),
    repo: RepositorioUsuarios = Depends(get_repositorio_usuarios),
):
    """Cambia el correo de la sesión actual. Pide la contraseña actual. Devuelve el usuario ya actualizado."""
    _exigir_cuenta_propia(usuario)
    _exigir_password_actual(usuario, datos.password_actual)
    email = _normalizar_email(datos.email_nuevo)
    if "@" not in email or email.startswith("@") or email.endswith("@") or " " in email:
        raise DatosInvalidos("Escribe un correo válido.", [{"campo": "email_nuevo", "mensaje": "Escribe un correo válido."}])
    if email == usuario["email"]:
        raise DatosInvalidos("Ese ya es tu correo actual.", [{"campo": "email_nuevo", "mensaje": "Ese ya es tu correo actual."}])
    if repo.por_email(email) is not None:
        raise Conflicto("Ya existe una cuenta con este correo.")
    return _publico(repo.actualizar_email(usuario["id"], email))
