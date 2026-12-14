SET client_encoding = 'UTF8';
-- T4-10 · Consulta PostgreSQL para productos más vendidos (consulta de REFERENCIA para psql).
-- El endpoint GET /api/v1/admin/estadisticas/productos-mas-vendidos (backend/app/modules/estadisticas) aplica la
-- misma regla: solo pedidos ENTREGADO, ingresos con el precio histórico y desempate por unidades, ingresos y id.
-- Diferencias a propósito: aquí el rango es [inicio, fin) con fecha y hora y el nombre es el histórico más reciente;
-- el endpoint recibe fechas (YYYY-MM-DD, inclusive) y muestra el nombre actual del producto.
-- Devuelve unidades, pedidos e ingresos calculados con el precio histórico.
-- PREPARE usa $1 = inicio (incluido), $2 = fin (excluido), $3 = límite.
-- Se consideran ventas confirmadas como ENTREGADO; ajustar este criterio
-- únicamente si la definición funcional del equipo incluye otros estados.

PREPARE t4_10_productos_mas_vendidos(timestamp, timestamp, integer) AS
WITH lineas_filtradas AS (
    SELECT d.id AS detalle_id,
           d.producto_id,
           d.cantidad,
           d.precio_unitario_historico,
           d.nombre_producto_historico,
           p.id AS pedido_id,
           p.creado_en
    FROM detalle_pedido d
    JOIN pedidos p ON p.id = d.pedido_id
    WHERE p.estado = 'ENTREGADO'
      AND p.creado_en >= $1
      AND p.creado_en < $2
), totales AS (
    SELECT producto_id,
           SUM(cantidad)::integer AS unidades_vendidas,
           COUNT(DISTINCT pedido_id)::integer AS cantidad_pedidos,
           SUM(cantidad * precio_unitario_historico)::numeric(12, 2) AS ingresos_historicos
    FROM lineas_filtradas
    GROUP BY producto_id
), nombres AS (
    SELECT DISTINCT ON (producto_id)
           producto_id,
           nombre_producto_historico AS nombre_producto
    FROM lineas_filtradas
    ORDER BY producto_id, creado_en DESC, detalle_id DESC
)
SELECT t.producto_id,
       n.nombre_producto,
       t.unidades_vendidas,
       t.cantidad_pedidos,
       t.ingresos_historicos
FROM totales t
JOIN nombres n USING (producto_id)
ORDER BY t.unidades_vendidas DESC,
         t.ingresos_historicos DESC,
         t.producto_id
LIMIT $3;

-- Si ya la preparaste en esta sesión, primero:  DEALLOCATE t4_10_productos_mas_vendidos;
-- Ejemplo (rango [2026-01-01, 2026-02-01), máximo 10 productos):
-- EXECUTE t4_10_productos_mas_vendidos('2026-01-01', '2026-02-01', 10);
-- DEALLOCATE t4_10_productos_mas_vendidos;
