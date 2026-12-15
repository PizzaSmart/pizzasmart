"""T4-09 · Las consultas SQL del backend y los scripts de database/ solo usan tablas y columnas que existen en esquema.sql.

No necesita PostgreSQL: lee el código con `ast` (scripts/verificar_consultas.py). Detecta, antes de ejecutar nada, el error
típico de un cambio de esquema: renombrar una columna y que una consulta quede apuntando a la anterior.
"""
from scripts import verificar_consultas as vc


def _fuentes():
    fuentes = list(vc.consultas_python())
    for ruta in vc.SQL_DB:
        fuentes.extend(vc.sentencias_sql(ruta))
    return fuentes


def test_el_esquema_se_lee_completo():
    tablas = vc.leer_esquema()
    assert len(tablas) == 10
    assert {"pedidos", "detalle_pedido", "variantes_producto", "usuarios"} <= set(tablas)
    assert {"estado", "subtotal", "costo_envio", "total", "creado_en"} <= tablas["pedidos"]


def test_las_consultas_del_backend_y_los_scripts_coinciden_con_el_esquema():
    tablas = vc.leer_esquema_completo()
    fuentes = _fuentes()
    assert len(fuentes) >= 40, "el revisor casi no encontró consultas: ¿cambió la estructura del backend?"
    problemas = [f"{a}:{n}: {e}" for a, n, sql in fuentes for e in vc.revisar(sql, tablas)]
    assert problemas == [], "\n" + "\n".join(problemas)


def test_el_revisor_detecta_errores_reales():
    """Si esto falla, el revisor dejó de servir (daría 'todo bien' aunque hubiera errores)."""
    tablas = vc.leer_esquema_completo()
    assert vc.revisar("SELECT p.nombre_x FROM productos p JOIN categorias c ON c.id = p.categoria_id", tablas)
    assert vc.revisar("INSERT INTO pedidos (usuario_id, zona_envio) VALUES (1, 2)", tablas)
    assert vc.revisar("UPDATE productos SET precio = 1 WHERE id = 1", tablas)
    assert vc.revisar("SELECT * FROM tabla_fantasma f", tablas)
    assert not vc.revisar("SELECT p.nombre, c.nombre FROM productos p JOIN categorias c ON c.id = p.categoria_id", tablas)
