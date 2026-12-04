"""Utilidades para ejecutar los scripts .sql con psycopg (sin necesitar psql)."""
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
CARPETA_BD = RAIZ / "database"


def leer_sql(ruta: Path) -> str:
    """Lee un .sql en UTF-8 (T2-19) y quita las líneas de psql (\\encoding, \\ir...).

    `utf-8-sig` tolera un BOM por si algún editor de Windows lo agregó.
    """
    texto = ruta.read_text(encoding="utf-8-sig")
    lineas = [l for l in texto.splitlines() if not l.lstrip().startswith("\\")]
    return "\n".join(lineas)


def ejecutar_archivo(conn, nombre: str) -> None:
    conn.execute(leer_sql(CARPETA_BD / nombre))
