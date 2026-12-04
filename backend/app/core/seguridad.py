"""Seguridad: hash de contraseñas (T2-12) y tokens JWT (T2-13).

* Contraseñas: scrypt (módulo estándar `hashlib`, recomendado por OWASP), con sal aleatoria
  por contraseña y comparación en tiempo constante. Formato guardado en `usuarios.password_hash`:

      scrypt$<N>$<r>$<p>$<sal en base64>$<hash en base64>

  Los parámetros viajan dentro del hash, así que se pueden subir más adelante sin romper
  las contraseñas ya guardadas (ver `necesita_rehash`).
* Tokens: JWT firmado con HS256 (PyJWT). Lleva `sub` (id del usuario), `rol`, `iat` y `exp`.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import get_settings
from app.core.errores import NoAutenticado, ServicioNoDisponible

# ---------------------------------------------------------------------------------------
# Contraseñas
# ---------------------------------------------------------------------------------------
_N = 2**15  # costo de CPU/memoria (32 MiB con r=8)
_R = 8
_P = 1
_LONGITUD_HASH = 32
_MAXMEM = 128 * 1024 * 1024  # holgura sobre los 32 MiB que necesita scrypt
PASSWORD_MIN = 8
PASSWORD_MAX = 128  # evita usar contraseñas gigantes para saturar el servidor

# Hash válido de una contraseña aleatoria: se usa para gastar el mismo tiempo cuando el correo
# no existe y así no revelar (por el tiempo de respuesta) qué correos están registrados.
_HASH_SENUELO: str | None = None


def _b64(datos: bytes) -> str:
    return base64.b64encode(datos).decode("ascii")


def _scrypt(password: str, sal: bytes, n: int, r: int, p: int, largo: int) -> bytes:
    return hashlib.scrypt(
        password.encode("utf-8"), salt=sal, n=n, r=r, p=p, dklen=largo, maxmem=_MAXMEM
    )


def hashear_password(password: str) -> str:
    """Devuelve el hash seguro de la contraseña (nunca se guarda la contraseña en claro)."""
    if not (PASSWORD_MIN <= len(password) <= PASSWORD_MAX):
        raise ValueError(f"La contraseña debe tener entre {PASSWORD_MIN} y {PASSWORD_MAX} caracteres.")
    sal = os.urandom(16)
    derivado = _scrypt(password, sal, _N, _R, _P, _LONGITUD_HASH)
    return f"scrypt${_N}${_R}${_P}${_b64(sal)}${_b64(derivado)}"


def verificar_password(password: str, hash_guardado: str) -> bool:
    """True si la contraseña coincide con el hash. Nunca lanza por un hash mal formado."""
    try:
        esquema, n, r, p, sal_b64, hash_b64 = hash_guardado.split("$")
        if esquema != "scrypt" or len(password) > PASSWORD_MAX:
            return False
        sal = base64.b64decode(sal_b64)
        esperado = base64.b64decode(hash_b64)
        calculado = _scrypt(password, sal, int(n), int(r), int(p), len(esperado))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(calculado, esperado)


def necesita_rehash(hash_guardado: str) -> bool:
    """True si el hash se hizo con parámetros más débiles que los actuales."""
    try:
        _, n, r, p, *_ = hash_guardado.split("$")
        return (int(n), int(r), int(p)) != (_N, _R, _P)
    except ValueError:
        return True


def gastar_tiempo_de_verificacion(password: str) -> None:
    """Simula una verificación para igualar tiempos cuando el usuario no existe."""
    global _HASH_SENUELO
    if _HASH_SENUELO is None:
        _HASH_SENUELO = hashear_password(secrets.token_urlsafe(16))
    verificar_password(password, _HASH_SENUELO)


# ---------------------------------------------------------------------------------------
# JWT
# ---------------------------------------------------------------------------------------
_SECRETO_MIN = 32


def _secreto() -> str:
    secreto = get_settings().jwt_secret
    if len(secreto) < _SECRETO_MIN:
        # Falla cerrado: sin una clave larga no se emiten ni se aceptan tokens.
        raise ServicioNoDisponible("La autenticación no está configurada (JWT_SECRET).")
    return secreto


def crear_token(usuario_id: int, rol: str) -> tuple[str, int]:
    """Crea un JWT. Devuelve (token, segundos_de_vigencia)."""
    settings = get_settings()
    ahora = datetime.now(timezone.utc)
    vigencia = timedelta(minutes=settings.jwt_minutos)
    payload = {
        "sub": str(usuario_id),
        "rol": rol,
        "iat": ahora,
        "exp": ahora + vigencia,
    }
    token = jwt.encode(payload, _secreto(), algorithm=settings.jwt_algoritmo)
    return token, int(vigencia.total_seconds())


def decodificar_token(token: str) -> dict:
    """Valida firma y vencimiento. Lanza NoAutenticado si algo falla."""
    settings = get_settings()
    try:
        return jwt.decode(
            token,
            _secreto(),
            algorithms=[settings.jwt_algoritmo],  # lista fija: impide el ataque alg=none
            options={"require": ["exp", "sub"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise NoAutenticado("Tu sesión venció. Inicia sesión de nuevo.") from exc
    except jwt.InvalidTokenError as exc:
        raise NoAutenticado("La sesión no es válida. Inicia sesión de nuevo.") from exc
