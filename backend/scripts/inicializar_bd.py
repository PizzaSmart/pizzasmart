"""Crea el esquema y carga los datos de demostración usando DATABASE_URL (T2-20).

Pensado para el despliegue (Render, Railway, Neon...), donde no siempre hay `psql`.
Orden que exige database/datos_demo.sql: 1) esquema  2) cuentas demo  3) datos demo.

    python -m scripts.inicializar_bd                    # esquema + cuentas demo + datos demo
    python -m scripts.inicializar_bd --solo-esquema     # solo tablas (producción real)
    python -m scripts.inicializar_bd --migrar           # BD del Sprint 1 → Sprint 2 (solo migración)

Los datos demo BORRAN catálogo y pedidos (no usuarios): ejecútalo de nuevo para reiniciar la demo.
Con APP_ENTORNO=produccion exige --forzar-demo (las cuentas demo tienen contraseñas públicas).
"""
import argparse
import sys

import psycopg
from psycopg.rows import dict_row

from app.core.config import get_settings
from app.modules.auth.repositorio import RepositorioUsuarios
from scripts._sql import ejecutar_archivo
from scripts.crear_usuarios import USUARIOS_DEMO, crear_si_no_existe


def main(argv: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--solo-esquema", action="store_true", help="No crea cuentas ni datos de demostración")
    ap.add_argument("--migrar", action="store_true", help="Aplica migracion_sprint2.sql (BD del Sprint 1)")
    ap.add_argument("--forzar-demo", action="store_true", help="Permite cuentas y datos demo con APP_ENTORNO=produccion")
    args = ap.parse_args(argv)

    settings = get_settings()
    if not settings.database_url:
        print("Falta DATABASE_URL (en el entorno o en backend/.env).", file=sys.stderr)
        return 1
    con_demo = not (args.solo_esquema or args.migrar)
    if con_demo and settings.app_entorno == "produccion" and not args.forzar_demo:
        print("Rechazado: los datos demo borran catálogo y pedidos y crean cuentas con claves públicas.\n"
              "Usa --solo-esquema, o --forzar-demo si es una beta con datos de prueba.", file=sys.stderr)
        return 1

    with psycopg.connect(settings.database_url, autocommit=True, row_factory=dict_row) as conn:
        conn.execute("SET client_encoding = 'UTF8'")
        if args.migrar:
            ejecutar_archivo(conn, "migracion_sprint2.sql")
            print("✔ Migración del Sprint 2 aplicada.")
        else:
            ejecutar_archivo(conn, "esquema.sql")
            print("✔ Esquema creado/verificado.")
        # T4-25: zonas de envío sin cruces + ubicación del local (repetible).
        ejecutar_archivo(conn, "migracion_sprint4_envio.sql")
        print("✔ Envío por zonas: restricción sin cruces y ubicación del local.")
        if con_demo:
            repo = RepositorioUsuarios(conn)
            for nombre, email, password, rol in USUARIOS_DEMO:
                crear_si_no_existe(repo, nombre, email, password, rol)
            ejecutar_archivo(conn, "datos_demo.sql")
            print("✔ Datos de demostración cargados (catálogo, zonas, cupones y pedidos del mockup).")
        # T2-22: al final, para que la carga demo no llene la tabla de auditoría.
        ejecutar_archivo(conn, "auditoria_triggers.sql")
        print("✔ Auditoría activa (tabla auditoria + triggers en 6 tablas).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
