SET client_encoding = 'UTF8';

-- =====================================================================
-- T2-22 · Auditoría de tablas (solo LEE, no modifica nada)
--   psql -U postgres -h localhost -d pizzasmart -f database/auditoria_tablas.sql
-- Cada bloque imprime una tabla; las columnas «resultado» deben decir OK.
-- Guarda la salida como evidencia:  ... -f database/auditoria_tablas.sql -o auditoria_salida.txt
-- (ábrela con VS Code: en consolas de Windows las tildes pueden verse mal aunque la BD esté bien).
-- =====================================================================
\pset pager off
\echo '== 1. Codificación: debe ser UTF8 =='
SELECT current_setting('server_encoding') AS servidor, current_setting('client_encoding') AS cliente,
       CASE WHEN current_setting('server_encoding') = 'UTF8' THEN 'OK' ELSE 'FALLA' END AS resultado;

\echo '== 2. Tablas esperadas (10) =='
WITH esperadas(t) AS (VALUES ('usuarios'),('categorias'),('ingredientes'),('productos'),('productos_ingredientes'),
  ('variantes_producto'),('zonas_envio'),('cupones'),('pedidos'),('detalle_pedido'))
SELECT e.t AS tabla, CASE WHEN i.table_name IS NULL THEN 'FALTA' ELSE 'OK' END AS resultado
FROM esperadas e LEFT JOIN information_schema.tables i
  ON i.table_name = e.t AND i.table_schema = current_schema() ORDER BY e.t;

\echo '== 3. Filas por tabla =='
SELECT 'usuarios' AS tabla, count(*) AS filas FROM usuarios UNION ALL SELECT 'categorias', count(*) FROM categorias
UNION ALL SELECT 'ingredientes', count(*) FROM ingredientes UNION ALL SELECT 'productos', count(*) FROM productos
UNION ALL SELECT 'productos_ingredientes', count(*) FROM productos_ingredientes
UNION ALL SELECT 'variantes_producto', count(*) FROM variantes_producto UNION ALL SELECT 'zonas_envio', count(*) FROM zonas_envio
UNION ALL SELECT 'cupones', count(*) FROM cupones UNION ALL SELECT 'pedidos', count(*) FROM pedidos
UNION ALL SELECT 'detalle_pedido', count(*) FROM detalle_pedido;

\echo '== 4. Restricciones CHECK / UNIQUE / FK por tabla =='
SELECT conrelid::regclass AS tabla, conname AS restriccion,
       CASE contype WHEN 'c' THEN 'CHECK' WHEN 'u' THEN 'UNIQUE' WHEN 'f' THEN 'FK' WHEN 'p' THEN 'PK' END AS tipo
FROM pg_constraint WHERE connamespace = current_schema()::regnamespace AND contype IN ('c','u','f','p') ORDER BY 1, 3, 2;

\echo '== 5. Índices =='
SELECT tablename AS tabla, indexname AS indice FROM pg_indexes WHERE schemaname = current_schema() ORDER BY 1, 2;

\echo '== 6. Integridad de pedidos (todas deben dar 0 filas malas) =='
SELECT 'total <> subtotal - descuento + envío' AS regla, count(*) AS filas_malas,
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'FALLA' END AS resultado
FROM pedidos WHERE total <> subtotal - descuento + costo_envio
UNION ALL
SELECT 'subtotal <> suma de líneas', count(*), CASE WHEN count(*) = 0 THEN 'OK' ELSE 'FALLA' END
FROM (SELECT p.id FROM pedidos p JOIN detalle_pedido d ON d.pedido_id = p.id
      GROUP BY p.id, p.subtotal HAVING p.subtotal <> SUM(d.cantidad * d.precio_unitario_historico)) x
UNION ALL
SELECT 'pedido sin líneas', count(*), CASE WHEN count(*) = 0 THEN 'OK' ELSE 'FALLA' END
FROM pedidos p WHERE NOT EXISTS (SELECT 1 FROM detalle_pedido d WHERE d.pedido_id = p.id)
UNION ALL
SELECT 'línea huérfana (sin pedido)', count(*), CASE WHEN count(*) = 0 THEN 'OK' ELSE 'FALLA' END
FROM detalle_pedido d LEFT JOIN pedidos p ON p.id = d.pedido_id WHERE p.id IS NULL
UNION ALL
SELECT 'domicilio sin dirección', count(*), CASE WHEN count(*) = 0 THEN 'OK' ELSE 'FALLA' END
FROM pedidos WHERE tipo_entrega = 'DOMICILIO' AND direccion_envio IS NULL
UNION ALL
SELECT 'cupón sin porcentaje (o al revés)', count(*), CASE WHEN count(*) = 0 THEN 'OK' ELSE 'FALLA' END
FROM pedidos WHERE (cupon_codigo IS NULL) <> (cupon_porcentaje IS NULL);

\echo '== 7. Usuarios: roles válidos y contraseñas NO en claro (solo se muestra el inicio del hash) =='
SELECT email, rol, left(password_hash, 7) AS inicio_hash, activo,
       CASE WHEN rol IN ('CLIENTE','EMPLEADO','ADMIN') AND length(password_hash) >= 50 THEN 'OK' ELSE 'REVISAR' END AS resultado
FROM usuarios ORDER BY id;

\echo '== 8. Catálogo = mockup V6 =='
SELECT c.orden, c.nombre AS categoria, count(p.id) FILTER (WHERE p.activo) AS pizzas_activas
FROM categorias c LEFT JOIN productos p ON p.categoria_id = c.id GROUP BY c.id ORDER BY c.orden;
SELECT p.id, p.nombre, p.activo, p.disponible, MIN(p.precio_base + v.precio_adicional) FILTER (WHERE v.activo) AS desde
FROM productos p LEFT JOIN variantes_producto v ON v.producto_id = p.id GROUP BY p.id ORDER BY p.id;

\echo '== 9. Texto con acentos bien guardado (no debe haber Ã, Â ni �) =='
SELECT count(*) AS textos_corruptos, CASE WHEN count(*) = 0 THEN 'OK' ELSE 'FALLA' END AS resultado
FROM (SELECT nombre AS t FROM categorias UNION ALL SELECT nombre FROM ingredientes UNION ALL SELECT nombre FROM productos
      UNION ALL SELECT descripcion FROM productos UNION ALL SELECT nombre_cliente FROM pedidos) x
WHERE t ~ '[ÃÂ]' OR t LIKE '%' || chr(65533) || '%';
