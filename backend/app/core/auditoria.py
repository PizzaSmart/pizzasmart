"""Contexto de auditoría (T2-22): quién, desde dónde y con qué navegador se hace cada cambio.

El backend deja estos datos en la conexión de la petición (`set_config('app.usuario_id' | 'app.ip' |
'app.user_agent', ...)`) y los triggers de `database/auditoria_triggers.sql` los copian a la tabla
`auditoria`. Si el dato falta o no es válido, se guarda NULL: la auditoría nunca debe romper la petición.

La IP sale del primer valor de `X-Forwarded-For` (la API va detrás del proxy del hosting) o, si no
existe, de la conexión directa. Es un dato informativo: un cliente que llame directo a la API
podría falsear esa cabecera, así que no es una prueba forense.
"""
import ipaddress

from fastapi import Request

MAX_USER_AGENT = 500


def _ip_valida(texto: str | None) -> str | None:
    if not texto:
        return None
    try:
        return str(ipaddress.ip_address(texto.strip()))
    except ValueError:
        return None


def ip_del_cliente(request: Request) -> str | None:
    reenviada = request.headers.get("x-forwarded-for")
    if reenviada:
        ip = _ip_valida(reenviada.split(",")[0])
        if ip:
            return ip
    return _ip_valida(request.client.host) if request.client else None


def user_agent_del_cliente(request: Request) -> str | None:
    agente = request.headers.get("user-agent")
    if not agente:
        return None
    agente = agente.replace("\x00", "").strip()[:MAX_USER_AGENT]  # PostgreSQL no admite NUL en texto
    return agente or None
