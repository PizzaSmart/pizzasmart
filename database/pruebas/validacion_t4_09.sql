SET client_encoding = 'UTF8';
\pset pager off

-- T4-09 · Validación de integridad de pedidos y precios históricos.
-- Solo lectura: los contadores de anomalías deben ser 0.
-- Una diferencia entre precio histórico y precio actual es informativa,
-- no un error: el catálogo puede cambiar después de realizarse un pedido.
-- psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/pruebas/validacion_t4_09.sql

\echo '== 1. Totales y composición de pedidos =='
SELECT 'total distinto de subtotal - descuento + envío' AS regla, count(*) AS anomalias
FROM pedidos
WHERE total <> subtotal - descuento + costo_envio
UNION ALL
SELECT 'pedido sin líneas', count(*)
FROM pedidos p
WHERE NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.pedido_id = p.id)
UNION ALL
SELECT 'subtotal distinto de suma de líneas históricas', count(*)
FROM (
    SELECT p.id
    FROM pedidos p
    LEFT JOIN detalle_pedido d ON d.pedido_id = p.id
    GROUP BY p.id, p.subtotal
    HAVING p.subtotal <> COALESCE(SUM(d.cantidad * d.precio_unitario_historico), 0)
) inconsistencias;

\echo '== 2. Referencias y datos históricos de las líneas =='
SELECT 'producto no coincide con el producto de la variante' AS regla, count(*) AS anomalias
FROM detalle_pedido d
JOIN variantes_producto v ON v.id = d.variante_id
WHERE d.producto_id <> v.producto_id
UNION ALL
SELECT 'línea sin pedido', count(*)
FROM detalle_pedido d
LEFT JOIN pedidos p ON p.id = d.pedido_id
WHERE p.id IS NULL
UNION ALL
SELECT 'precio histórico nulo o negativo', count(*)
FROM detalle_pedido
WHERE precio_unitario_historico IS NULL OR precio_unitario_historico < 0
UNION ALL
SELECT 'nombre histórico vacío', count(*)
FROM detalle_pedido
WHERE btrim(nombre_producto_historico) = ''
   OR btrim(nombre_variante_historico) = '';

\echo '== 3. Diferencias entre precio histórico y precio vigente (informativo) =='
SELECT count(*) AS lineas_con_precio_historico_distinto_del_actual
FROM detalle_pedido d
JOIN productos p ON p.id = d.producto_id
JOIN variantes_producto v ON v.id = d.variante_id
WHERE d.precio_unitario_historico <> p.precio_base + v.precio_adicional;

\echo '== 4. Restricciones e índices relevantes =='
SELECT c.conrelid::regclass AS tabla, c.conname AS restriccion, c.contype AS tipo
FROM pg_constraint c
WHERE c.conrelid IN ('pedidos'::regclass, 'detalle_pedido'::regclass, 'variantes_producto'::regclass)
ORDER BY tabla, restriccion;

SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = current_schema()
  AND tablename IN ('pedidos', 'detalle_pedido', 'productos', 'variantes_producto')
ORDER BY tablename, indexname;

\echo '== Fin T4-09 =='
