"""Bootstrap de usuarios (HU-05): crea el primer ADMIN y, si se pide, las cuentas demo.

El primer administrador NO se puede crear desde la API (el registro solo crea clientes), así
que se hace con este script, una sola vez, con acceso a la base de datos.

    # Administrador real (pide la contraseña sin mostrarla):
    python -m scripts.crear_usuarios --admin-email admin@pizzasmart.co --admin-nombre "Andrea Mora"

    # Mismo script con contraseña por variable de entorno (útil en despliegues):
    ADMIN_PASSWORD='una-clave-larga' python -m scripts.crear_usuarios --admin-email ...

    # Las 3 cuentas del mockup V3 (cliente/empleado/administrador) para demo y QA:
    python -m scripts.crear_usuarios --demo

--demo usa contraseñas conocidas (están en el mockup). Se niega a correr si APP_ENTORNO=produccion
salvo que agregues --forzar; no las uses con datos reales.
Es idempotente: si el correo ya existe no lo duplica ni cambia su contraseña.
"""
import argparse
import getpass
import os
import sys

import psycopg
from psycopg.rows import dict_row

from app.core.config import get_settings
from app.core.seguridad import PASSWORD_MIN, hashear_password
from app.modules.auth.repositorio import RepositorioUsuarios

# Cuentas del mockup V3
USUARIOS_DEMO = [
    ("Camila Rojas", "cliente@pizzasmart.co", "Cliente123*", "CLIENTE"),
    ("Carlos Ibarra", "empleado@pizzasmart.co", "Empleado123*", "EMPLEADO"),
    ("Andrea Mora", "admin@pizzasmart.co", "Admin123*", "ADMIN"),
]


def crear_si_no_existe(repo: RepositorioUsuarios, nombre: str, email: str, password: str, rol: str) -> bool:
    email = email.strip().lower()
    if repo.por_email(email) is not None:
        print(f"• {email} ya existe (se deja igual).")
        return False
    repo.crear(nombre.strip(), email, hashear_password(password), rol)
    print(f"✔ Creado {rol}: {email}")
    return True


def main(argv: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")  # Windows redirigido usa cp1252 y no puede imprimir «✔»
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--admin-email")
    ap.add_argument("--admin-nombre", default="Administrador")
    ap.add_argument("--demo", action="store_true", help="Crea las 3 cuentas del mockup V3")
    ap.add_argument("--forzar", action="store_true", help="Permite --demo con APP_ENTORNO=produccion")
    args = ap.parse_args(argv)

    if not args.admin_email and not args.demo:
        ap.error("Indica --admin-email y/o --demo.")

    settings = get_settings()
    if not settings.database_url:
        print("Falta DATABASE_URL (en el entorno o en backend/.env).", file=sys.stderr)
        return 1
    if args.demo and settings.app_entorno == "produccion" and not args.forzar:
        print("Rechazado: --demo usa contraseñas públicas y APP_ENTORNO=produccion.", file=sys.stderr)
        return 1

    password_admin = None
    if args.admin_email:
        password_admin = os.getenv("ADMIN_PASSWORD") or getpass.getpass("Contraseña del administrador: ")
        if len(password_admin) < PASSWORD_MIN:
            print(f"La contraseña debe tener al menos {PASSWORD_MIN} caracteres.", file=sys.stderr)
            return 1

    with psycopg.connect(settings.database_url, row_factory=dict_row) as conn:
        repo = RepositorioUsuarios(conn)
        if args.admin_email:
            crear_si_no_existe(repo, args.admin_nombre, args.admin_email, password_admin, "ADMIN")
        if args.demo:
            for nombre, email, password, rol in USUARIOS_DEMO:
                crear_si_no_existe(repo, nombre, email, password, rol)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
