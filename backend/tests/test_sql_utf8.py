"""T2-19: los scripts SQL están en UTF-8 válido, sin BOM y sin texto dañado («Ã±», «Ã¡»...).

Si un editor de Windows guarda un .sql en ANSI/Latin-1, esta prueba falla antes de que
las tildes lleguen mal a la base de datos.
"""
from pathlib import Path

import pytest

BD = Path(__file__).resolve().parents[2] / "database"
SCRIPTS = (sorted(BD.glob("*.sql")) + sorted((BD / "pruebas").glob("*.sql"))
           + sorted((BD / "migraciones").glob("*.sql")) + sorted((BD / "consultas").glob("*.sql")))  # T4-09: también las carpetas nuevas
# Fragmentos típicos de texto UTF-8 leído como Latin-1 (mojibake)
MOJIBAKE = ("Ã¡", "Ã©", "Ã­", "Ã³", "Ãº", "Ã±", "Ã\x81", "Â¿", "Â¡", "â€")


def test_hay_scripts_sql_que_revisar():
    assert len(SCRIPTS) >= 4


@pytest.mark.parametrize("ruta", SCRIPTS, ids=lambda p: p.name)
def test_script_es_utf8_sin_bom_y_sin_mojibake(ruta):
    crudo = ruta.read_bytes()
    assert not crudo.startswith(b"\xef\xbb\xbf"), f"{ruta.name} tiene BOM"
    texto = crudo.decode("utf-8")  # lanza si no es UTF-8 válido
    for malo in MOJIBAKE:
        assert malo not in texto, f"{ruta.name} contiene texto dañado: {malo!r}"


@pytest.mark.parametrize("ruta", SCRIPTS, ids=lambda p: p.name)
def test_script_fuerza_utf8_para_que_no_dependa_de_la_consola(ruta):
    """T2-19: sin esto, psql en Windows usa la página de códigos de la consola y daña las tildes."""
    texto = ruta.read_text(encoding="utf-8")
    assert "SET client_encoding = 'UTF8'" in texto, f"{ruta.name} debe hacer SET client_encoding = 'UTF8'"


@pytest.mark.parametrize("ruta", SCRIPTS, ids=lambda p: p.name)
def test_script_sin_retornos_de_carro_sueltos(ruta):
    assert b"\r" not in ruta.read_bytes(), f"{ruta.name} tiene CR (usar saltos de línea LF)"


def test_el_seed_conserva_tildes_y_enie():
    texto = (BD / "datos_demo.sql").read_text(encoding="utf-8")
    for palabra in ("Clásicas", "Espárragos", "Jalapeño", "Rúcula", "Piña", "Sofía", "Perímetro"):
        assert palabra in texto
