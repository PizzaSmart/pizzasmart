"""T4-09 · Revisa, SIN base de datos, que las consultas SQL del backend y los scripts de database/ usen
solo tablas y columnas que existen en database/esquema.sql.

Atrapa el error típico de un cambio de esquema: renombrar una columna y que alguna consulta quede apuntando
a la anterior (se descubriría recién en producción). Lee `app/**/*.py` con `ast` (incluye las f-strings;
la parte dinámica se ignora) y `database/*.sql`.

    python -m scripts.verificar_consultas            # imprime el informe y falla (código 1) si hay errores
    python -m scripts.verificar_consultas --detalle  # además lista cada consulta revisada
"""
import ast
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
ESQUEMA = RAIZ / "database" / "esquema.sql"
APP = RAIZ / "backend" / "app"
SQL_DB = [RAIZ / "database" / "datos_demo.sql", RAIZ / "database" / "migracion_sprint2.sql"]

PALABRAS = {
    "SET", "WHERE", "ON", "JOIN", "LEFT", "RIGHT", "INNER", "OUTER", "CROSS", "GROUP", "ORDER", "LIMIT", "OFFSET", "FOR",
    "VALUES", "USING", "RETURNING", "AS", "SELECT", "FROM", "AND", "OR", "NOT", "NULL", "HAVING", "UNION", "WITH", "LATERAL",
    "DEFAULT", "ONLY", "IF", "EXISTS", "ARRAY", "UPDATE", "DELETE", "INSERT", "CASE", "WHEN", "THEN", "ELSE", "END", "IN",
}
SQL_RE = re.compile(r"\b(SELECT\b.+\bFROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b", re.I | re.S)


def leer_esquema(ruta: Path = ESQUEMA) -> dict[str, set[str]]:
    """{tabla: {columnas}} a partir de los CREATE TABLE de esquema.sql."""
    texto = re.sub(r"--[^\n]*", "", ruta.read_text(encoding="utf-8"))
    tablas: dict[str, set[str]] = {}
    for m in re.finditer(r"CREATE TABLE IF NOT EXISTS\s+(\w+)\s*\((.*?)\n\);", texto, re.S):
        columnas = set()
        for linea in m.group(2).split("\n"):
            palabra = linea.strip().split(" ")[0].strip(",")
            if palabra and palabra.lower() not in {"constraint", "check", "unique", "primary", "foreign"} and re.fullmatch(r"[a-z_]\w*", palabra):
                columnas.add(palabra)
        tablas[m.group(1)] = columnas
    return tablas


# Tablas que crean las migraciones del Sprint 4 (no están en esquema.sql): también son válidas para las consultas.
MIGRACIONES_TABLAS = [RAIZ / "database" / "migracion_sprint4_envio.sql"]


def leer_esquema_completo() -> dict[str, set[str]]:
    """Esquema base + las tablas nuevas de las migraciones (si el archivo existe)."""
    tablas = leer_esquema()
    for ruta in MIGRACIONES_TABLAS:
        if ruta.exists():
            tablas.update(leer_esquema(ruta))
    return tablas


def consultas_python(carpeta: Path = APP):
    """(archivo, línea, sql) de cada cadena de .py que parece una consulta."""
    for ruta in sorted(carpeta.rglob("*.py")):
        arbol = ast.parse(ruta.read_text(encoding="utf-8"))
        for nodo in ast.walk(arbol):
            texto = None
            if isinstance(nodo, ast.Constant) and isinstance(nodo.value, str):
                texto = nodo.value
            elif isinstance(nodo, ast.JoinedStr):
                texto = "".join(p.value if isinstance(p, ast.Constant) else " __dinamico__ " for p in nodo.values)
            if texto and SQL_RE.search(texto):
                yield ruta.relative_to(RAIZ).as_posix(), nodo.lineno, texto


def sentencias_sql(ruta: Path):
    texto = re.sub(r"--[^\n]*", "", ruta.read_text(encoding="utf-8"))
    for s in texto.split(";"):
        if SQL_RE.search(s):
            yield ruta.relative_to(RAIZ).as_posix(), 0, s


def revisar(sql: str, tablas: dict[str, set[str]]) -> list[str]:
    """Errores de una consulta: tablas o columnas que no existen en el esquema."""
    sql = re.sub(r"'[^']*'", "''", sql)            # textos literales
    errores: list[str] = []
    alias: dict[str, str] = {}
    ctes = {n.lower() for n in re.findall(r"\b([a-z_]\w*)\s+AS\s*\(", sql, re.I)}  # WITH nombre AS (...): no son tablas
    # FROM/JOIN no pueden ser funciones (unnest(...)); INTO/UPDATE sí van seguidos de «(» o de SET
    patron = (r"\b(?:FROM|JOIN)\s+([a-z_]\w*)\b(?!\s*\()(?:\s+(?:AS\s+)?([a-z_]\w*)\b)?"
              r"|\b(?:INTO|UPDATE)\s+([a-z_]\w*)\b(?:\s+(?:AS\s+)?([a-z_]\w*)\b)?")
    for m in re.finditer(patron, sql, re.I):
        tabla, ap = (m.group(1) or m.group(3)), (m.group(2) or m.group(4))
        if tabla.upper() in PALABRAS or tabla == "__dinamico__" or tabla.lower() in ctes:
            continue
        if tabla.lower() not in tablas:
            if tabla.lower() not in {"unnest", "generate_series", "excluded"}:
                errores.append(f"tabla inexistente «{tabla}»")
            continue
        alias[tabla.lower()] = tabla.lower()
        if ap and ap.upper() not in PALABRAS:
            alias[ap.lower()] = tabla.lower()
    for m in re.finditer(r"\b([a-z_]\w*)\.([a-z_]\w*)\b", sql, re.I):
        a, c = m.group(1).lower(), m.group(2).lower()
        if a in alias and c not in tablas[alias[a]]:
            errores.append(f"columna inexistente «{a}.{c}» (tabla {alias[a]})")
    for m in re.finditer(r"INSERT\s+INTO\s+([a-z_]\w*)\s*\(([^)]*)\)", sql, re.I):
        tabla = m.group(1).lower()
        if tabla in tablas:
            for col in (c.strip().lower() for c in m.group(2).split(",")):
                if col and re.fullmatch(r"[a-z_]\w*", col) and col not in tablas[tabla]:
                    errores.append(f"INSERT en «{tabla}» usa la columna inexistente «{col}»")
    for m in re.finditer(r"UPDATE\s+([a-z_]\w*)\s+SET\s+(.*?)(?:\bWHERE\b|\bRETURNING\b|$)", sql, re.I | re.S):
        tabla = m.group(1).lower()
        if tabla in tablas:
            for col in re.findall(r"(?:^|,)\s*([a-z_]\w*)\s*=", m.group(2)):
                if col.lower() not in tablas[tabla]:
                    errores.append(f"UPDATE de «{tabla}» usa la columna inexistente «{col}»")
    return errores


def main(argv=None) -> int:
    detalle = "--detalle" in (argv or sys.argv[1:])
    tablas = leer_esquema_completo()
    total, malas = 0, []
    fuentes = list(consultas_python())
    for ruta in SQL_DB:
        fuentes.extend(sentencias_sql(ruta))
    for archivo, linea, sql in fuentes:
        total += 1
        errores = revisar(sql, tablas)
        if detalle:
            print(f"  {'FALLA' if errores else 'ok   '} {archivo}:{linea}  {' '.join(sql.split())[:90]}")
        for e in errores:
            malas.append(f"{archivo}:{linea}: {e}")
    print(f"Esquema: {len(tablas)} tablas · consultas revisadas: {total} · problemas: {len(malas)}")
    for m in malas:
        print("  ✗", m)
    return 1 if malas else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
