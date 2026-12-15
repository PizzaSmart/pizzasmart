-- PizzaSmart: consultas de prueba y ranking (ejecutar tras esquema + seed)

-- Q01: Cuatro ordenes sin diferencia entre cabecera y detalles.
SELECT p.codigo, p.estado, p.total, COALESCE(SUM(d.subtotal),0) AS suma_detalles,
       p.total - COALESCE(SUM(d.subtotal),0) AS diferencia
FROM pedidos p LEFT JOIN detalles_pedido d ON d.pedido_id = p.pedido_id
GROUP BY p.pedido_id, p.codigo, p.estado, p.total ORDER BY p.codigo;
-- Esperado seed: PS-DEMO0001 66000, 0002 82000, 0003 54000, 0004 41000; diferencia 0.

-- Q02: Reporte historico por pizza: incluye productos inactivos vendidos antes de su baja.
SELECT pr.nombre, SUM(d.cantidad) AS unidades_entregadas
FROM pedidos p
JOIN detalles_pedido d ON d.pedido_id = p.pedido_id
JOIN variantes_producto v ON v.variante_id = d.variante_id
JOIN productos pr ON pr.producto_id = v.producto_id
JOIN categorias c ON c.categoria_id = pr.categoria_id
WHERE p.estado = 'ENTREGADO' AND c.tipo = 'PIZZA'
GROUP BY pr.producto_id, pr.nombre ORDER BY unidades_entregadas DESC, pr.nombre LIMIT 5;
-- Esperado seed: Pizza Carnivora 2 unidades, Pizza Margarita 1 unidad.

-- Q03: Ranking de candidatos para chat, solo productos y variantes activos.
SELECT pr.producto_id, pr.nombre, v.variante_id, v.nombre AS tamano, v.precio,
       COALESCE(ventas.unidades_entregadas,0) AS unidades_entregadas
FROM variantes_producto v
JOIN productos pr ON pr.producto_id = v.producto_id
JOIN categorias c ON c.categoria_id = pr.categoria_id
LEFT JOIN (
  SELECT d.variante_id, SUM(d.cantidad) unidades_entregadas
  FROM detalles_pedido d JOIN pedidos p ON p.pedido_id = d.pedido_id
  WHERE p.estado='ENTREGADO'
  GROUP BY d.variante_id
) ventas ON ventas.variante_id = v.variante_id
WHERE c.tipo='PIZZA' AND pr.activo AND v.activo AND v.precio <= 60000
ORDER BY unidades_entregadas DESC, v.precio ASC, pr.nombre;

-- Q04: Auditoria de integridad de cantidad, subtotales y total. Debe devolver 0 filas.
SELECT d.detalle_id, d.subtotal, d.cantidad * d.precio_unitario AS correcto
FROM detalles_pedido d WHERE d.subtotal <> d.cantidad * d.precio_unitario;

-- Q05: El usuario puede ver catalogo publico sin credenciales: filtrar solo variantes activas.
SELECT pr.nombre, v.nombre AS tamano, v.precio FROM productos pr
JOIN variantes_producto v ON v.producto_id=pr.producto_id
JOIN categorias c ON c.categoria_id=pr.categoria_id
WHERE pr.activo AND v.activo AND c.activo ORDER BY pr.nombre, v.precio;

-- Q06: Pedido por estado para el tablero.
SELECT p.codigo, p.cliente_nombre, p.estado, p.total, p.creado_en
FROM pedidos p WHERE p.estado = 'PENDIENTE' ORDER BY p.creado_en DESC LIMIT 20;
