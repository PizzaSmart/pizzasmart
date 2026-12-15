-- PizzaSmart: datos FICTICIOS exclusivamente para demostracion academica.
-- Ejecutar SOLO en una base de datos nueva, luego de esquema_postgresql.sql.
-- No contiene usuarios ni contrasenas; crear ADMIN/EMPLEADO mediante bootstrap.
BEGIN;
INSERT INTO categorias (nombre,tipo) VALUES
 ('Pizzas tradicionales','PIZZA'),
 ('Pizzas especiales','PIZZA'),
 ('Bebidas','BEBIDA');

INSERT INTO productos (categoria_id,nombre,descripcion,destacado) VALUES
 ((SELECT categoria_id FROM categorias WHERE nombre='Pizzas especiales'), 'Pizza Carnívora', 'Mezcla de carnes y queso mozzarella', TRUE),
 ((SELECT categoria_id FROM categorias WHERE nombre='Pizzas tradicionales'), 'Pizza Margarita', 'Salsa de tomate y queso mozzarella', TRUE),
 ((SELECT categoria_id FROM categorias WHERE nombre='Pizzas especiales'), 'Pizza Hawaiana', 'Jamón, piña y queso', FALSE),
 ((SELECT categoria_id FROM categorias WHERE nombre='Bebidas'), 'Gaseosa', 'Bebida fría', FALSE),
 ((SELECT categoria_id FROM categorias WHERE nombre='Pizzas especiales'), 'Pizza BBQ', 'Pollo, carne y salsa BBQ', TRUE);

INSERT INTO variantes_producto (producto_id,nombre,precio,porciones_min,porciones_max) VALUES
 ((SELECT producto_id FROM productos WHERE nombre='Pizza Carnívora'), 'Personal', 28000, 1, 1),
 ((SELECT producto_id FROM productos WHERE nombre='Pizza Carnívora'), 'Mediana', 48000, 2, 3),
 ((SELECT producto_id FROM productos WHERE nombre='Pizza Carnívora'), 'Familiar', 72000, 4, 5),
 ((SELECT producto_id FROM productos WHERE nombre='Pizza Margarita'), 'Personal', 20000, 1, 1),
 ((SELECT producto_id FROM productos WHERE nombre='Pizza Margarita'), 'Mediana', 34000, 2, 3),
 ((SELECT producto_id FROM productos WHERE nombre='Pizza Hawaiana'), 'Mediana', 41000, 2, 3),
 ((SELECT producto_id FROM productos WHERE nombre='Gaseosa'), 'Única', 9000, NULL, NULL),
 ((SELECT producto_id FROM productos WHERE nombre='Pizza BBQ'), 'Mediana', 54000, 2, 3);

INSERT INTO ingredientes (nombre) VALUES
 ('Carne'),('Queso mozzarella'),('Salsa de tomate'),('Jamón'),
 ('Piña'),('Pollo'),('Salsa BBQ'),('Pepperoni');

INSERT INTO productos_ingredientes(producto_id, ingrediente_id)
SELECT p.producto_id, i.ingrediente_id
FROM (VALUES
 ('Pizza Carnívora','Carne'),('Pizza Carnívora','Queso mozzarella'),
 ('Pizza Margarita','Queso mozzarella'),('Pizza Margarita','Salsa de tomate'),
 ('Pizza Hawaiana','Jamón'),('Pizza Hawaiana','Piña'),('Pizza Hawaiana','Queso mozzarella'),
 ('Pizza BBQ','Pollo'),('Pizza BBQ','Carne'),('Pizza BBQ','Salsa BBQ')
) AS x(producto,ingrediente)
JOIN productos p ON p.nombre=x.producto
JOIN ingredientes i ON i.nombre=x.ingrediente;

-- Pedidos de demostracion: 2 ENTREGADOS, 1 PENDIENTE, 1 CANCELADO.
INSERT INTO pedidos(codigo,cliente_nombre,estado,total) VALUES
 ('PS-DEMO0001','Cliente demostración 1','ENTREGADO',66000),
 ('PS-DEMO0002','Cliente demostración 2','ENTREGADO',82000),
 ('PS-DEMO0003','Cliente demostración 3','PENDIENTE',54000),
 ('PS-DEMO0004','Cliente demostración 4','CANCELADO',41000);

INSERT INTO detalles_pedido(pedido_id,variante_id,nombre_producto_snapshot,nombre_variante_snapshot,precio_unitario,cantidad,subtotal)
SELECT p.pedido_id, v.variante_id, pr.nombre,v.nombre,v.precio, x.cantidad,v.precio*x.cantidad
FROM (VALUES
 ('PS-DEMO0001','Pizza Carnívora','Mediana',1),
 ('PS-DEMO0001','Gaseosa','Única',2),
 ('PS-DEMO0002','Pizza Margarita','Mediana',1),
 ('PS-DEMO0002','Pizza Carnívora','Mediana',1),
 ('PS-DEMO0003','Pizza BBQ','Mediana',1),
 ('PS-DEMO0004','Pizza Hawaiana','Mediana',1)
) AS x(codigo, producto, variante, cantidad)
JOIN pedidos p ON p.codigo=x.codigo
JOIN productos pr ON pr.nombre=x.producto
JOIN variantes_producto v ON v.producto_id=pr.producto_id AND v.nombre=x.variante;
COMMIT;

-- Verificacion:
-- SELECT p.codigo, p.total, SUM(d.subtotal) suma
-- FROM pedidos p JOIN detalles_pedido d ON p.pedido_id=d.pedido_id
-- GROUP BY p.codigo,p.total ORDER BY p.codigo;
-- Debe devolver igual suma y total en las 4 filas.
