"""Consultas SQL de la administración del catálogo (T3-09, T3-10).

Cada escritura es atómica: el producto, sus variantes y sus ingredientes entran (o cambian)
juntos o no cambia nada. Desde T3-10 cada guardado bloquea la fila del producto
(`SELECT ... FOR UPDATE`) y valida las reglas con los datos leídos DESPUÉS del bloqueo, así dos
administradores que editan el mismo producto a la vez no se pisan. Las restricciones de la BD
(índices únicos sin mayúsculas y el trigger de precio final > 0) son la última barrera y sus
errores se traducen a errores de la API.
"""
from fastapi import Depends
from psycopg import errors as pg
from psycopg import sql

from app.core.database import get_conexion
from app.core.errores import Conflicto, DatosInvalidos

COLUMNAS_PRODUCTO = ("categoria_id", "nombre", "descripcion", "precio_base", "imagen_url", "disponible", "activo")
COLUMNAS_VARIANTE = ("nombre_variante", "diametro_cm", "precio_adicional", "activo")

# Mensaje para cada índice/restricción única (T3-10): así un choque en la BD explica qué se repitió.
_MENSAJES_UNICOS = {
    "ux_productos_nombre": "Ya existe un producto con ese nombre.",
    "ux_ingredientes_nombre": "Ya existe un ingrediente con ese nombre.",
    "ingredientes_nombre_key": "Ya existe un ingrediente con ese nombre.",
}
_MENSAJE_VARIANTE_REPETIDA = "Ya existe una variante con ese nombre en este producto."

_SELECT_PRODUCTOS = """
    SELECT p.id, p.nombre, p.descripcion, p.precio_base, p.imagen_url, p.activo, p.disponible,
           c.id AS categoria_id, c.nombre AS categoria_nombre,
           EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.producto_id = p.id) AS tiene_pedidos
    FROM productos p
    JOIN categorias c ON c.id = p.categoria_id
"""


class RepositorioAdminCatalogo:
    def __init__(self, conn):
        self.conn = conn
        self._en_transaccion = False

    # ---- lectura ------------------------------------------------------------------------
    def listar(self, categoria_id: int | None = None, activo: bool | None = None) -> list[dict]:
        """Todos los productos (también inactivos) con variantes e ingredientes."""
        condiciones, params = [], []
        if categoria_id is not None:
            condiciones.append("p.categoria_id = %s")
            params.append(categoria_id)
        if activo is not None:
            condiciones.append("p.activo = %s")
            params.append(activo)
        consulta = _SELECT_PRODUCTOS
        if condiciones:
            consulta += " WHERE " + " AND ".join(condiciones)
        consulta += " ORDER BY c.orden, c.nombre, p.nombre, p.id"
        return self._completar(self.conn.execute(consulta, params).fetchall())

    def obtener(self, producto_id: int) -> dict | None:
        fila = self.conn.execute(_SELECT_PRODUCTOS + " WHERE p.id = %s", (producto_id,)).fetchone()
        return self._completar([fila])[0] if fila else None

    def _completar(self, productos: list[dict]) -> list[dict]:
        ids = [p["id"] for p in productos]
        if not ids:
            return productos
        variantes = self.conn.execute(
            """
            SELECT v.id, v.producto_id, v.nombre_variante, v.diametro_cm, v.precio_adicional, v.activo,
                   EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.variante_id = v.id) AS tiene_pedidos
            FROM variantes_producto v
            WHERE v.producto_id = ANY(%s)
            ORDER BY v.precio_adicional, v.id
            """,
            (ids,),
        ).fetchall()
        ingredientes = self.conn.execute(
            """
            SELECT pi.producto_id, i.id, i.nombre, i.es_vegetariano, i.calorias_aprox
            FROM productos_ingredientes pi
            JOIN ingredientes i ON i.id = pi.ingrediente_id
            WHERE pi.producto_id = ANY(%s)
            ORDER BY i.nombre
            """,
            (ids,),
        ).fetchall()
        for p in productos:
            p["variantes"] = [v for v in variantes if v["producto_id"] == p["id"]]
            p["ingredientes"] = [i for i in ingredientes if i["producto_id"] == p["id"]]
        return productos

    def categoria_existe(self, categoria_id: int) -> bool:
        return self.conn.execute("SELECT 1 FROM categorias WHERE id = %s", (categoria_id,)).fetchone() is not None

    def ingredientes_existentes(self, ids: list[int]) -> set[int]:
        filas = self.conn.execute("SELECT id FROM ingredientes WHERE id = ANY(%s)", (list(ids),)).fetchall()
        return {f["id"] for f in filas}

    def listar_ingredientes(self) -> list[dict]:
        return self.conn.execute(
            "SELECT id, nombre, es_vegetariano, calorias_aprox FROM ingredientes ORDER BY nombre"
        ).fetchall()

    def bloquear(self, producto_id: int) -> dict | None:
        """Bloquea el producto hasta el final de la transacción y lo devuelve leído DESPUÉS del bloqueo.

        Otro guardado del mismo producto espera en este punto; cuando avanza ya ve lo que se
        confirmó, por eso las validaciones que siguen trabajan con datos frescos (T3-10).
        """
        fila = self.conn.execute("SELECT id FROM productos WHERE id = %s FOR UPDATE", (producto_id,)).fetchone()
        return self.obtener(producto_id) if fila else None

    def obtener_o_crear_ingrediente(self, ingrediente: dict) -> int:
        """Id del ingrediente con ese nombre (sin distinguir mayúsculas); si no existe lo crea.

        ON CONFLICT DO NOTHING: si otro administrador lo crea al mismo tiempo, se reutiliza el suyo
        en vez de fallar.
        """
        fila = self.conn.execute(
            """
            INSERT INTO ingredientes (nombre, es_vegetariano, calorias_aprox)
            VALUES (%(nombre)s, %(es_vegetariano)s, %(calorias_aprox)s)
            ON CONFLICT DO NOTHING
            RETURNING id
            """,
            ingrediente,
        ).fetchone()
        if fila is None:
            fila = self.conn.execute(
                "SELECT id FROM ingredientes WHERE lower(nombre) = lower(%s)", (ingrediente["nombre"],)
            ).fetchone()
        return fila["id"]

    def nombre_en_uso(self, nombre: str, excluir_id: int | None = None) -> bool:
        """¿Hay OTRO producto con el mismo nombre (sin distinguir mayúsculas)?"""
        fila = self.conn.execute(
            "SELECT 1 FROM productos WHERE lower(nombre) = lower(%s) AND id <> %s",
            (nombre, excluir_id or 0),
        ).fetchone()
        return fila is not None

    # ---- escritura ----------------------------------------------------------------------
    def crear(self, producto: dict, variantes: list[dict], ingredientes: list[int]) -> int:
        """Inserta producto + variantes + ingredientes en UNA transacción y devuelve el id."""
        def operacion():
            producto_id = self.conn.execute(
                """
                INSERT INTO productos (categoria_id, nombre, descripcion, precio_base, imagen_url, disponible, activo)
                VALUES (%(categoria_id)s, %(nombre)s, %(descripcion)s, %(precio_base)s, %(imagen_url)s,
                        %(disponible)s, %(activo)s)
                RETURNING id
                """,
                producto,
            ).fetchone()["id"]
            for v in variantes:
                self._insertar_variante(producto_id, v)
            self._reemplazar_ingredientes(producto_id, ingredientes)
            return producto_id

        return self._transaccion(operacion)

    def actualizar(self, producto_id: int, cambios: dict, ingredientes: list[int] | None) -> bool:
        """Cambia solo las columnas recibidas; `ingredientes` (si no es None) reemplaza la lista."""
        def operacion():
            existe = self.conn.execute(
                "SELECT 1 FROM productos WHERE id = %s FOR UPDATE", (producto_id,)
            ).fetchone()
            if existe is None:
                return False
            if cambios:
                self._update("productos", COLUMNAS_PRODUCTO, cambios, sql.SQL("id = %s"), (producto_id,))
            if ingredientes is not None:
                self.conn.execute("DELETE FROM productos_ingredientes WHERE producto_id = %s", (producto_id,))
                self._reemplazar_ingredientes(producto_id, ingredientes)
            return True

        return self._transaccion(operacion)

    def eliminar(self, producto_id: int) -> bool:
        """Borra el producto (sus variantes e ingredientes caen en cascada).

        Si tiene pedidos la BD lo impide (FK RESTRICT en detalle_pedido) → 409.
        """
        return self._transaccion(lambda: self.conn.execute(
            "DELETE FROM productos WHERE id = %s RETURNING id", (producto_id,)
        ).fetchone() is not None)

    def crear_variante(self, producto_id: int, variante: dict) -> int:
        return self._transaccion(lambda: self._insertar_variante(producto_id, variante))

    def actualizar_variante(self, producto_id: int, variante_id: int, cambios: dict) -> bool:
        if not cambios:
            return True
        return self._transaccion(lambda: self._update(
            "variantes_producto", COLUMNAS_VARIANTE, cambios,
            sql.SQL("id = %s AND producto_id = %s"), (variante_id, producto_id),
        ))

    def eliminar_variante(self, producto_id: int, variante_id: int) -> bool:
        return self._transaccion(lambda: self.conn.execute(
            "DELETE FROM variantes_producto WHERE id = %s AND producto_id = %s RETURNING id",
            (variante_id, producto_id),
        ).fetchone() is not None)

    def reemplazar_variantes(self, producto_id: int, variantes: list[dict], borrar: list[int]) -> None:
        """Deja el producto con exactamente `variantes` (T3-10).

        Las que traen `id` se actualizan, las demás se crean y las de `borrar` se eliminan. Primero
        se ponen nombres temporales a las existentes para que un intercambio (Personal ↔ Mediana)
        no choque con el índice único mientras se aplica.
        """
        def operacion():
            if borrar:
                self.conn.execute(
                    "DELETE FROM variantes_producto WHERE producto_id = %s AND id = ANY(%s)",
                    (producto_id, list(borrar)),
                )
            existentes = [v for v in variantes if v.get("id")]
            if existentes:
                self.conn.execute(
                    "UPDATE variantes_producto SET nombre_variante = '~' || id WHERE producto_id = %s AND id = ANY(%s)",
                    (producto_id, [v["id"] for v in existentes]),
                )
            for v in existentes:
                self._update("variantes_producto", COLUMNAS_VARIANTE, {c: v.get(c) for c in COLUMNAS_VARIANTE},
                             sql.SQL("id = %s AND producto_id = %s"), (v["id"], producto_id))
            for v in variantes:
                if not v.get("id"):
                    self._insertar_variante(producto_id, v)

        self._transaccion(operacion)

    def transaccion(self, operacion):
        """Ejecuta `operacion()` en UNA transacción: confirma si termina, deshace todo si falla.

        Las escrituras de este repositorio llamadas dentro se suman a la misma transacción.
        """
        return self._transaccion(operacion)

    # ---- utilidades ---------------------------------------------------------------------
    def _insertar_variante(self, producto_id: int, v: dict) -> int:
        return self.conn.execute(
            """
            INSERT INTO variantes_producto (producto_id, nombre_variante, diametro_cm, precio_adicional, activo)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id
            """,
            (producto_id, v["nombre_variante"], v.get("diametro_cm"), v["precio_adicional"], v["activo"]),
        ).fetchone()["id"]

    def _reemplazar_ingredientes(self, producto_id: int, ingredientes: list[int]) -> None:
        if ingredientes:
            self.conn.execute(
                """
                INSERT INTO productos_ingredientes (producto_id, ingrediente_id)
                SELECT %s, unnest(%s::int[])
                """,
                (producto_id, list(ingredientes)),
            )

    def _update(self, tabla: str, permitidas: tuple, cambios: dict, condicion, params: tuple) -> bool:
        """UPDATE con nombres de columna de una lista blanca (nunca vienen del cliente sin filtrar)."""
        columnas = [c for c in cambios if c in permitidas]
        if not columnas:
            return True
        consulta = sql.SQL("UPDATE {} SET {} WHERE {} RETURNING id").format(
            sql.Identifier(tabla),
            sql.SQL(", ").join(sql.SQL("{} = %s").format(sql.Identifier(c)) for c in columnas),
            condicion,
        )
        return self.conn.execute(consulta, [cambios[c] for c in columnas] + list(params)).fetchone() is not None

    def _transaccion(self, operacion):
        if self._en_transaccion:  # ya dentro de una transacción: se suma a ella, confirma la de fuera
            return operacion()
        self._en_transaccion = True
        try:
            resultado = operacion()
            self.conn.commit()  # aquí se comprueban los triggers diferidos (precio final > 0)
        except pg.UniqueViolation as exc:
            self.conn.rollback()
            raise Conflicto(_MENSAJES_UNICOS.get(exc.diag.constraint_name, _MENSAJE_VARIANTE_REPETIDA)) from exc
        except (pg.ForeignKeyViolation, pg.RestrictViolation) as exc:
            # PostgreSQL <= 17 avisa del ON DELETE RESTRICT con 23503 (ForeignKeyViolation);
            # PostgreSQL 18 usa 23001 (RestrictViolation). Ambos significan «está referenciado».
            self.conn.rollback()
            if "detalle_pedido" in str(exc):
                raise Conflicto("Tiene pedidos registrados: no se puede eliminar, desactívalo.") from exc
            raise DatosInvalidos("La categoría o algún ingrediente ya no existe.") from exc
        except pg.CheckViolation as exc:
            self.conn.rollback()
            if exc.diag.constraint_name == "ck_variantes_precio_final":
                raise DatosInvalidos(exc.diag.message_primary) from exc
            raise DatosInvalidos("Algún valor no cumple las reglas del catálogo.") from exc
        except Exception:
            self.conn.rollback()
            raise
        finally:
            self._en_transaccion = False
        return resultado


def get_repositorio_admin_catalogo(conn=Depends(get_conexion)) -> RepositorioAdminCatalogo:
    return RepositorioAdminCatalogo(conn)
